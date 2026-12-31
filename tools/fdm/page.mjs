const find = selector => document.querySelector(selector);
const labels = {
  'simulation/sim-time-sec': 'Süre (s)',
  'position/lat-geod-deg': 'Enlem (°)', 'position/long-gc-deg': 'Boylam (°)',
  'position/h-sl-ft': 'İrtifa ASL (ft)',
  'attitude/phi-rad': 'Yatış (rad)', 'attitude/theta-rad': 'Yunuslama (rad)',
  'attitude/psi-rad': 'Baş açısı (rad)',
  'velocities/vt-fps': 'Gerçek hava hızı (ft/s)',
  'velocities/u-fps': 'İleri hız (ft/s)', 'velocities/v-fps': 'Sağa hız (ft/s)',
  'velocities/w-fps': 'Aşağı hız (ft/s)', 'velocities/h-dot-fps': 'Tırmanma (ft/s)',
  'velocities/p-rad_sec': 'p (rad/s)', 'velocities/q-rad_sec': 'q (rad/s)',
  'velocities/r-rad_sec': 'r (rad/s)', 'aero/alpha-rad': 'Hücum açısı (rad)',
  'aero/beta-rad': 'Kayma açısı (rad)', 'propulsion/engine/set-running': 'Motor açık (1/0)',
  'propulsion/engine/engine-rpm': 'Motor (dev/dk)', 'propulsion/engine/thrust-lbs': 'İtki (lbf)'
};
const fields = {};
for (const [key, label] of Object.entries(labels)) {
  const cell = document.createElement('div');
  const name = document.createElement('dt');
  name.textContent = label;
  const value = document.createElement('dd');
  value.dataset.property = key;
  value.textContent = '—';
  cell.append(name, value);
  find('dl').append(cell);
  fields[key] = value;
}

const worker = new Worker('./worker.mjs', { type: 'module' });
const send = (action, values) => worker.postMessage({ action, values });
const axes = [...document.querySelectorAll('input')];
function showInputs(reset) {
  for (const axis of axes) {
    if (reset) axis.value = axis.defaultValue;
    axis.previousElementSibling.value = axis.valueAsNumber.toFixed(2);
  }
}
function fail(message) {
  find('fieldset').disabled = true;
  find('#status').textContent = 'Deney durdu';
  find('#error').textContent = message || 'Worker yüklenemedi. npm run fdm:build komutunu dene.';
  worker.terminate();
}
worker.onerror = event => fail(event.message);
worker.onmessage = ({ data }) => {
  if (data.error) return fail(data.error);
  const running = data.status === 'running';
  find('fieldset').disabled = false;
  find('#start').disabled = running;
  find('#stop').disabled = !running;
  find('#status').textContent = { ready: 'Hazır', running: 'Çalışıyor', paused: 'Durdu' }[data.status];
  find('#timing').textContent = ' · Yükleme ' + data.loadMs.toFixed(2) + ' ms' +
    (data.stepMs === null ? '' : ' · Adım ' + data.stepMs.toFixed(4) + ' ms');
  for (const [key, field] of Object.entries(fields)) {
    field.textContent = data.state[key].toFixed(key === 'propulsion/engine/set-running' ? 0 : 6);
  }
  if (data.rows) {
    const header = 'Uçak    Başlatma ms    Ort. ms     P95 ms     Ek tahsis (bayt)';
    find('#results').textContent = [header, ...data.rows.map(row =>
      [row.count, row.initMs.toFixed(3), row.meanMs.toFixed(5), row.p95Ms.toFixed(5), row.extraBytes]
        .map((v, i) => String(v).padStart([4, 15, 11, 11, 17][i])).join('')
    )].join('\n');
    console.info('FDM.0', JSON.stringify({ loadMs: data.loadMs, rows: data.rows }));
  }
};
for (const axis of axes) {
  axis.oninput = () => {
    showInputs(false);
    send('input', axes.map(item => item.valueAsNumber));
  };
}
for (const action of ['start', 'stop', 'reset', 'bench']) {
  find('#' + action).onclick = () => {
    if (action === 'reset' || action === 'bench') showInputs(true);
    if (action === 'bench') {
      find('fieldset').disabled = true;
      find('#results').textContent = 'Ölçülüyor…';
    }
    send(action);
  };
}
window.addEventListener('pagehide', event => send(event.persisted ? 'stop' : 'close'));
showInputs(true);
send('init');
