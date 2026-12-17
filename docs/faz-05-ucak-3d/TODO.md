# Faz 5 — TODO

### Aşama A — Dünya ve uçuş
- [ ] `World.js`: ada heightfield + PBR karışım, deniz, bulutlar, sis, arena sınırı/tavan
- [ ] `Plane.js` + `tuning.js`: arcade uçuş modeli, BOOST, görsel parça animasyonu, oyuncu rengi
- [ ] `ChaseCam.js` (bölünmüş ekran ile)
- [ ] Klavye oyuncusu: ←/→ yatış, ↑/↓ burun, Boşluk ateş, Shift boost
- [ ] Arazi/deniz çarpması = düşme
- [ ] **Dur ve rapor ver:** ekran görüntüleri + ben uçuş hissini telefonla deneyeceğim

### Aşama B — Savaş
- [ ] `Guns.js`: instanced iz mermisi havuzu, isabet, nişan yardımı
- [ ] `Damage.js`: can, duman/ateş, patlama, enkaz, yeniden doğma + dokunulmazlık
- [ ] Uçak–uçak çarpışması
- [ ] Skor, maç süresi/hedef, standart sonuç

### Aşama C — YZ ve güçlendirmeler
- [ ] `Pilot.js`: av/kaçış/toplama/devriye, arazi kaçınma, zorluk; lobi ayarları (YZ sayısı, zorluk, süre, hedef)
- [ ] `Powerups.js`: füze (kilit + güdüm), kalkan, tamir
- [ ] `tests/sim-planes3d.js`

### Aşama D — HUD, ses, telefon
- [ ] `Hud.js`: nişangâh, hedef kutusu, kenar okları, radar, can, boost, skor, süre, kilit
- [ ] `PlaneAudio.js`
- [ ] Telefon HUD + titreşim; `flight` düzeninde ATEŞ basılı tutma = füze kilidi göstergesi (düzen değişikliği gerekirse SOR)

### Aşama E — Test ve teslim
- [ ] Playwright: 4 sanal telefon + 2 YZ, 30 sn, ekran görüntüsü, konsol hatası yok
- [ ] FPS tablosu, bellek testi
- [ ] Kabul kriterleri ✔/✘, kök README

## Önerilen ek işler
