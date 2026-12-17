# Faz 6 — TODO

### Aşama A — Simülasyon çekirdeği (Three.js'siz)
- [ ] `sim/rng.js`, `sim/Simulation.js` (60 Hz sabit adım, girdi kuyruğu)
- [ ] `sim/Fighter.js`: hareket, zıplama, çift zıplama, tek yönlü platform, kenara tutunma
- [ ] Geçici görünüm: dövüşçüler renkli kapsül, sahne gri kutular (hızlı his testi için)
- [ ] Klavye oyuncusu: oklar, Z zıpla, X vur, C özel, V kalkan
- [ ] **Dur ve rapor ver:** hareket hissini deneyeceğim

### Aşama B — Dövüş sistemi
- [ ] `sim/moves.js` + TUNING (yer ve hava vuruşları, özel)
- [ ] `sim/hitbox.js`: isabet, tek isabet kuralı, knockback, hitstun, hitlag
- [ ] Kalkan, kırılma, kaçınma
- [ ] Stok, KO, yeniden doğuş, maç sonu, standart sonuç
- [ ] `tests/sim-fight3d.js` determinizm testi

### Aşama C — Görünüm
- [ ] `view/Stage.js`: Garaj arenası (veya arena.glb)
- [ ] `view/FighterView.js`: Mixamo modeli, durum → animasyon, kare süresine göre hız, crossfade, oyuncu rengi
- [ ] `view/FightCamera.js`: kadraj, yakınlaşma, sarsıntı, son KO ağır çekim
- [ ] `view/Fx.js`: kıvılcım, iz, KO patlaması, toz
- [ ] **Dur ve rapor ver:** ekran görüntüleri + vuruş anı/animasyon uyumu

### Aşama D — HUD, ses, telefon, YZ
- [ ] `hud/Hud.js` alt şerit
- [ ] Telefon etiketleri + HUD + titreşim; RTT uyarısı
- [ ] `audio/FightAudio.js`
- [ ] `sim/ai.js` + kukla; lobi ayarları (stok, süre, YZ zorluk)

### Aşama E — Test ve teslim
- [ ] Playwright buton testi (kriter 7), 4 oyuncu ekran görüntüsü
- [ ] FPS ve bellek testi
- [ ] Kabul kriterleri ✔/✘, kök README

## Önerilen ek işler
