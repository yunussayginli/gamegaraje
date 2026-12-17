# Faz 3 — TODO

> Sırayla ilerle, her `### Aşama` sonunda dur ve rapor ver. Ayrıntı: bu klasördeki `README.md`.

### Aşama A — Vite projesi ve platform taşıma
- [ ] `screen/` Vite projesi; `three`, `@dimforge/rapier3d-compat`, `postprocessing`, `n8ao`, `vite` (sabit sürüm)
- [ ] `npm run dev` (Node + Vite birlikte, `/socket.io` ve `/api` proxy), `npm run build`, `npm start` dist sunar
- [ ] `baslat.bat`: `node_modules` yoksa install, `screen/dist` yoksa build
- [ ] Faz 1–2 ekran kodunu ES modüllerine taşı: `platform/room.js`, `platform/flow.js`, `platform/ui/*`
- [ ] `games/registry.js` (yeni alanlar: `splitScreen`, `assets`, `preload`), eski 2D yarışı `games/racing2d/`'ye sar
- [ ] Regresyon: Playwright ile 2 sanal telefon → menü → 2D yarış → sonuç → menü
- [ ] **Dur ve rapor ver**

### Aşama B — Motor çekirdeği
- [ ] `Engine.js`: renderer, rAF döngüsü, 60 Hz sabit adım + enterpolasyon, yeniden boyutlandırma
- [ ] `F3` performans katmanı (FPS, ms, draw call, üçgen, geometri/doku sayısı)
- [ ] `assets.js`: GLTF (+Meshopt), doku seti, HDRI, önbellek, ilerleme olayı, eksikte yer tutucu
- [ ] `environment.js`: HDRI → PMREM, güneş ışığı, sis
- [ ] `materials.js`: `Body` malzemesini oyuncu rengine boyama (clearcoat)
- [ ] `dispose.js` + bellek testi (5 kez aç-kapa)
- [ ] Platform yükleme ekranı (`preload` ilerlemesi)

### Aşama C — Görüntü kalitesi
- [ ] `quality.js`: 4 ön ayar, otomatik seçim, dinamik çözünürlük, `localStorage`
- [ ] `shadows.js`: ön ayara göre tek harita / CSM
- [ ] `postfx.js`: SMAA, Bloom, N8AO (Yüksek+), AgX tonlama, vinyet
- [ ] Lobi ⚙ paneli: kalite + ses seviyeleri
- [ ] **Dur ve rapor ver:** showroom öncesi ekran görüntüsü (Orta ve Ultra)

### Aşama D — Bölünmüş ekran, fizik, ses, parçacık
- [ ] `views.js`: 1–4 düzen, ayraç, isim şeridi, HTML HUD katmanı, tek render hedefi + tek son işleme
- [ ] `physics.js`: Rapier init, dünya yaşam döngüsü, yardımcılar, `F4` hata ayıklama çizimi
- [ ] `audio.js`: dinleyici, konumsal kaynaklar, ses kanalları, otomatik oynatma kilidi çözümü
- [ ] `particles.js`: havuzlu instanced parçacıklar

### Aşama E — Showroom ve lobi vitrini
- [ ] `games/showroom/`: README §6
- [ ] Lobi arka planında dönen vitrin sahnesi (Düşük kalitede statik)
- [ ] Klavye oyuncusu showroom'da çalışır

### Aşama F — Test ve teslim
- [ ] Playwright: 4 sanal telefon → showroom → 4'lü bölünmüş ekran ekran görüntüsü
- [ ] Eksik varlık testi (bir .glb'yi geçici olarak yeniden adlandır)
- [ ] Bellek testi sonucu ve Orta/4 oyuncu FPS raporu
- [ ] Kabul kriterleri ✔/✘; kök `README.md` (yeni çalıştırma komutları) ve `docs/ROADMAP.md` mimari bölümü güncelle

## Önerilen ek işler
