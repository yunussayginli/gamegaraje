import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

// Sadece deney için gereken dosyalar. Proje kökü ve SDK sunulmaz.
const files = new Map();
for (const name of ['index.html', 'page.mjs', 'worker.mjs', 'runtime.mjs', 'bench.mjs',
  'data/aircraft/mera/mera.xml', 'data/engine/mera145.xml', 'data/engine/mera72.xml',
  'data/systems/mera-controls.xml', 'data/LICENSE', '../../.fdm/dist/fdm.mjs',
  '../../.fdm/dist/fdm.wasm', '../../.fdm/dist/LGPL-2.1.txt', '../../.fdm/dist/Expat.txt',
  '../../.fdm/dist/GeographicLib.txt', '../../.fdm/dist/Emscripten.txt']) {
  files.set(new URL(name, 'http://localhost/').pathname, new URL(name, import.meta.url));
}
files.set('/', files.get('/index.html'));
const types = { '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.html': 'text/html', '.xml': 'application/xml' };
const server = createServer(async (request, response) => {
  const url = files.get(request.url);
  if (!url || request.method !== 'GET') return response.writeHead(404).end();
  try {
    const bytes = await readFile(url);
    response.writeHead(200, {
      'Content-Type': types[extname(url.pathname)] || 'text/plain; charset=utf-8',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
      'Cache-Control': 'no-store'
    });
    response.end(bytes);
  } catch {
    response.writeHead(404).end('Kaynak eksik. npm run fdm:build');
  }
});
server.listen(Number(process.argv[2] ?? 4780), '127.0.0.1', () => {
  console.log('http://127.0.0.1:' + server.address().port + '/');
});
