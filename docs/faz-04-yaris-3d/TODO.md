# Faz 4 — TODO

### Aşama A — Pist
- [ ] `track_01.json` noktalarını tasarla (README şartları), kuşbakışı ekran görüntüsü
- [ ] `TrackBuilder.js`: yol şeridi (metre bazlı UV), asfalt PBR
- [ ] Bordür (eğriliğe göre), çakıl kaçış alanları
- [ ] Arazi heightfield + çim karışımı
- [ ] Bariyerler, tribün, başlangıç portalı, dama çizgisi
- [ ] Instanced ağaçlar + uzak LOD, kalite ayarına bağlı yoğunluk
- [ ] Çarpıştırıcılar (trimesh/heightfield + bariyer kutuları)
- [ ] Serbest uçuş kamerası ile pist gezintisi (`F6`)
- [ ] **Dur ve rapor ver:** 4 ekran görüntüsü (kuşbakışı, düzlük, viraj, başlangıç)

### Aşama B — Araç ve kamera
- [ ] `Vehicle.js`: Rapier ray-cast araç, model eşleme, tekerlek animasyonu, oyuncu rengi
- [ ] `tuning.js` + oynanabilirlik yardımları (README listesi)
- [ ] Otomatik kurtarma
- [ ] `ChaseCamera.js`
- [ ] `F5` lil-gui ayar paneli
- [ ] Klavye oyuncusu ile sürüş
- [ ] **Dur ve rapor ver:** ben telefon + klavye ile sürüş hissini deneyeceğim

### Aşama C — Yarış
- [ ] `RaceLogic.js`: kontrol noktaları, tur, sıralama, ters yön, bitiş, sonuç
- [ ] `StartLights.js`: portal ışıkları + geri sayım
- [ ] Bitiren oyuncu için yörünge kamerası
- [ ] `ai.js`: ideal hat, hedef hız, kaçınma, zorluk; lobi ayarları (rakip sayısı, zorluk)
- [ ] `tests/sim-racing3d.js` (kriter 8)

### Aşama D — Efekt, ses, HUD
- [ ] Lastik dumanı, iz, toz, kıvılcım, fren lambası
- [ ] `CarAudio.js`: devir/vites, kayma, çarpma, görünüme göre stereo pan
- [ ] `Hud.js`: sıra, tur, hız, süreler, mini harita (oyuncu sayısına göre yerleşim)
- [ ] Telefon HUD + titreşim

### Aşama E — Test ve teslim
- [ ] Playwright: 4 sanal telefon + 2 YZ, 30 sn yarış, ekran görüntüsü, konsol hatası yok
- [ ] FPS (Düşük/Orta/Yüksek × 1/4 oyuncu) tablosu
- [ ] Bellek testi; 2D yarışı kayıttan çıkar
- [ ] Kabul kriterleri ✔/✘, kök README

## Önerilen ek işler
