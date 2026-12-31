// Paketlemeden önce, uyum yaması ve derleme betikleri dahil iki kaynak arşivini hazırla.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../flight-sources/', import.meta.url);
const sources = [
  ['jsbsim', 'JSBSim-Team/jsbsim', '1a2e114d79af2430db02a4f7a4a85328cdc5d403',
    '5a9ee9e8b29346403058c5095fd50f0ee7c9b8a254d8331b07a86e0b0d6de5b4'],
  ['binding', '0x62/jsbsim-wasm', '6c09d246ac31a6aa6643608c611a5cdb24231d44',
    'b1896f1c96f84cee1232daf318f51b1cd3a6aaf54a3797d77a6c91fd18b29e40'],
];
await mkdir(root, { recursive: true });
for (const [name, repo, sha, hash] of sources) {
  const file = new URL(name + '.tar.gz', root);
  let bytes = await readFile(file).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (!bytes) {
    const response = await fetch('https://codeload.github.com/' + repo + '/tar.gz/' + sha);
    if (!response.ok) throw new Error(repo + ' indirilemedi. HTTP ' + response.status);
    bytes = Buffer.from(await response.arrayBuffer());
  }
  if (createHash('sha256').update(bytes).digest('hex') !== hash) throw new Error(name + ' kaynak özeti değişti.');
  await writeFile(file, bytes);
  console.log(name + ' kaynak arşivi doğrulandı.');
}
