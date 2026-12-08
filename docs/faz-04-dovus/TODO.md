# Faz 4 — TODO

### Aşama A — Sahne ve hareket
- [ ] `games/fight/` dosyaları, `index.html` script sırası, `GG.registerGame` + thumbnail
- [ ] Sabit 60 Hz adım döngüsü (birikimli zaman, en fazla 4 adım/kare), tohumlu rastgele sayı üreteci
- [ ] `stage.js`: zemin, 2 tek yönlü platform, ölüm sınırları
- [ ] `fighter.js`: idle/walk/run/jump/fall, çift zıplama, platformdan inme, yer çekimi
- [ ] Klavye oyuncusu: oklar hareket, Z zıpla, X vur, C özel, V kalkan
- [ ] **Dur ve rapor ver:** klavyeyle hareket hissi

### Aşama B — Dövüş sistemi
- [ ] `moves.js` hareket tablosu (jab, yan, yukarı, aşağı, hava saldırıları, özel)
- [ ] `hitbox.js`: aktif kare isabetleri, tek isabet kuralı, knockback + hitstun formülleri
- [ ] Kalkan: güç, kırılma, sersemleme
- [ ] Hitlag, ekran sarsıntısı, vuruş flaşı
- [ ] Stok kaybı, yeniden doğma platformu, maç sonu ve standart sonuçlar

### Aşama C — Telefon ve HUD
- [ ] Oyun başında her oyuncuya `api.setControllerHud(id, { labels: { a:'Zıpla', b:'Vur', c:'Özel', d:'Kalkan' } })` (Faz 1 desteği; çalışmıyorsa SOR)
- [ ] Telefon HUD: % hasar, stoklar, titreşim
- [ ] Ekran HUD: alt oyuncu kartları, % rengi

### Aşama D — Kukla ve cila
- [ ] Antrenman kuklası (tek oyuncuda)
- [ ] Karakter pozları (durumlara göre), KO patlama efekti

### Aşama E — Test ve teslim
- [ ] `tests/sim-fight.js` determinizm testi (kriter 4)
- [ ] Playwright buton olayı testi (kriter 5)
- [ ] Kabul kriterleri ✔/✘, kök README'ye kontroller

## Önerilen ek işler
