# Faz 3 — TODO

### Aşama A — İskelet ve uçuş
- [x] `games/planes/` klasörü ve dosyalar (README "Dosyalar"), `index.html`'e script sırası
- [x] `PlanesGame` sözleşme metotları (add/remove/setConnected/onInput/onAction/start/destroy/pause/resume)
- [x] `GG.registerGame` + `drawThumbnail` (iki uçak + mermi çizgisi)
- [x] `world.js`: ölçekleme, kenar sarma, bulut katmanları
- [x] `plane.js`: roll/pitch → dönüş/hız, BOOST, hayalet kopya çizimi için yardımcı
- [x] ~~Klavye oyuncusu: ←/→ roll, ↑/↓ pitch, Boşluk ateş, Shift boost~~ (kullanıcı isteğiyle tüm projeden klavye kullanımı kaldırıldı)
- [x] **Dur ve rapor ver:** uçuş hissi (telefon ile deneme)

### Aşama B — Savaş
- [ ] `weapons.js`: mermi havuzu, atış hızı, isabet, kenar sarma
- [ ] Can, hasar, düşme, patlama, yeniden doğma + dokunulmazlık
- [ ] Uçak–uçak çarpışması
- [ ] Skor (düşürme/düşme), maç süresi ve hedef, `api.finished` standart sonuç
- [ ] Telefon titreşim ve HUD güncellemeleri (sadece değişince)

### Aşama C — Botlar ve güçlendirmeler
- [ ] `bots.js`: avla/kaç/gez, zorluk hatası, oyuncu sayısına göre bot sayısı
- [ ] `powerups.js`: 3 tür, doğma kuralları, alma, süre
- [ ] Parçacık havuzu: duman, patlama, isabet kıvılcımı

### Aşama D — Telefon `flight` düzeni
- [ ] Yapay ufuk göstergesi (`GGSensors.roll/pitch`)
- [ ] Dokunmatik modda sol yarıda sanal analog
- [ ] ATEŞ (basılı tut) + BOOST (dolum halkası) düğmeleri
- [ ] HUD: can, skor, güçlendirme, yeniden doğma sayacı

### Aşama E — Test ve teslim
- [ ] `tests/sim-planes.js` (README kriter 7)
- [ ] Playwright: 2 sanal telefon menüden uçak seçer, 20 sn ateş ederek uçar, konsol hatası yok
- [ ] Performans ölçümü (ortalama kare süresi) raporla
- [ ] Kabul kriterleri ✔/✘, kök README'ye oyun açıklaması ve kontroller

## Önerilen ek işler
