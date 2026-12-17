// Chrome DevTools → Sources → Snippets. Yalnız açık Sky Combat ekranında çalıştırılır.
(async () => {
  const canvas = document.querySelector('.sky-session.is-ready .sky-scene canvas');
  if (!canvas || document.hidden) throw new Error('Uçuşu görünür sekmede başlat.');
  const gl = canvas.getContext('webgl2');
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const raf = window.requestAnimationFrame;
  const cpu = [], gpu = [], frames = [], queries = [];
  const next = () => new Promise((resolve) => raf.call(window, resolve));
  const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
  function stats(values) {
    if (!values.length) return null;
    values.sort((a, b) => a - b);
    return { samples: values.length, meanMs: mean(values), p95Ms: values[Math.ceil(values.length * .95) - 1] };
  }
  function collect() {
    if (!timer) return;
    const invalid = gl.getParameter(timer.GPU_DISJOINT_EXT);
    while (queries.length && (invalid || gl.getQueryParameter(queries[0], gl.QUERY_RESULT_AVAILABLE))) {
      const q = queries.shift();
      if (!invalid) gpu.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(q);
    }
  }
  // Sadece önizlemenin tick çağrısı ölçülür. Bekleyen GPU sorguları çizimi durdurmaz.
  function sample(callback) {
    if (callback.name !== 'tick') return raf.call(window, callback);
    return raf.call(window, (now) => {
      if (window.requestAnimationFrame !== sample) return callback(now);
      collect();
      const q = timer && !gl.getQuery(timer.TIME_ELAPSED_EXT, gl.CURRENT_QUERY) && gl.createQuery();
      if (q) gl.beginQuery(timer.TIME_ELAPSED_EXT, q);
      const start = performance.now();
      try {
        callback(now);
      } finally {
        cpu.push(performance.now() - start);
        if (q && !gl.isContextLost()) {
          gl.endQuery(timer.TIME_ELAPSED_EXT);
          queries.push(q);
        }
      }
    });
  }
  window.requestAnimationFrame = sample;
  try {
    const start = await next();
    let prev = start;
    while (prev - start < 3200) {
      const now = await next();
      if (document.hidden || !canvas.isConnected || gl.isContextLost()) throw new Error('Ölçüm kesildi.');
      frames.push(now - prev);
      prev = now;
    }
    collect();
    if (!cpu.length) throw new Error('Çalışan uçuş bulunamadı.');
    const output = {
      fps: 1000 / mean(frames), frame: stats(frames), tick: stats(cpu), gpu: stats(gpu),
      heapMiB: performance.memory ? performance.memory.usedJSHeapSize / 1048576 : null,
      counters: document.querySelector('.sky-metrics').textContent,
    };
    console.log(output);
    return output;
  } finally {
    if (window.requestAnimationFrame === sample) window.requestAnimationFrame = raf;
    for (const q of queries) gl.deleteQuery(q);
  }
})();
