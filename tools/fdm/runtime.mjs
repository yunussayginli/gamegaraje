import loadJSBSim from '../../.fdm/dist/fdm.mjs';

export const paths = [
  'aircraft/mera/mera.xml',
  'engine/mera145.xml',
  'engine/mera72.xml',
  'systems/mera-controls.xml'
];

async function resource(path) {
  const url = new URL('./data/' + path, import.meta.url);
  if (url.protocol === 'file:') {
    const { readFile } = await import('node:fs/promises');
    return readFile(url);
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(path + ' HTTP ' + response.status);
  return new Uint8Array(await response.arrayBuffer());
}

// Bir modül, bir salt okunur XML takımı, her uçakta bağımsız FGFDMExec.
export async function createRuntime() {
  const [module, files] = await Promise.all([
    loadJSBSim({ print: () => {} }),
    Promise.all(paths.map(resource))
  ]);
  paths.forEach((path, i) => {
    module.FS.mkdirTree('/' + path.slice(0, path.lastIndexOf('/')));
    module.FS.writeFile('/' + path, files[i]);
  });
  return module;
}

export function createAircraft(module) {
  const instance = new module.Trainer();
  function checkOpen() {
    if (instance.isDeleted()) throw new Error('Simülasyon kapalı');
  }
  function reset() {
    checkOpen();
    const error = instance.initialize();
    if (error) throw new Error(error);
  }
  try {
    reset();
  } catch (error) {
    instance.delete();
    throw error;
  }
  return {
    reset,
    input(roll, pitch, yaw, throttle) {
      checkOpen();
      if (![roll, pitch, yaw, throttle].every(Number.isFinite) ||
          !instance.input(roll, pitch, yaw, throttle)) {
        throw new RangeError('Eksenler −1…1, gaz 0…1 aralığında olmalı');
      }
    },
    step() {
      checkOpen();
      if (!instance.step()) throw new Error('JSBSim adımı durdu');
    },
    read() {
      checkOpen();
      const state = instance.read();
      if (!state || !Object.values(state).every(Number.isFinite)) {
        throw new Error('Geçersiz uçuş verisi');
      }
      return state;
    },
    destroy() {
      if (!instance.isDeleted()) instance.delete();
    }
  };
}
