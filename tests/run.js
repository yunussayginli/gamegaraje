// Tüm simülasyon ve birim testlerini sırayla çalıştırır
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const dir = __dirname;
const files = fs
  .readdirSync(dir)
  .filter((f) => /^(sim-.*|.*\.test)\.js$/.test(f))
  .sort();

if (!files.length) {
  console.error('Hiç test dosyası bulunamadı.');
  process.exit(1);
}

for (const f of files) {
  const full = path.join(dir, f);
  execFileSync(process.execPath, [full], { stdio: 'inherit' });
}

console.log(`Toplam ${files.length} test geçti.`);
