# Faz 1 — TODO

> Kural: sırayla ilerle, her `### Aşama` sonunda dur ve rapor ver. Ayrıntı: `README.md` (bu klasör).

### Aşama A — Oyun kaydı ve sözleşme
- [x] `public/screen/games/registry.js` oluştur (`GG.games`, `GG.registerGame`)
- [x] `racing.js`: sonuna `GG.registerGame({...})` ekle; `drawThumbnail` yaz (pistin küçük çizimi)
- [x] `racing.js`: `removePlayer`, `setConnected`, `pause`, `resume` ekle (fizik koduna dokunmadan)
- [x] `racing.js`: `race:info` gönderimini `api.setControllerHud(id, {text})` ile değiştir
- [x] `racing.js`: sonuçları standart biçime çevir (`rank`, `time`)
- [x] `public/screen/games/demo-tap.js`: basit örnek oyun (gamepad düzeni, A'ya basma yarışı, 10 sn)
- [x] `tests/sim-racing.js` ve `tests/sim-demo-tap.js`: Node'da sahte canvas ile oyunu baştan sona oynat, sonuç üretildiğini doğrula
- [x] `package.json`'a `"test": "node tests/run.js"` (tüm sim testlerini sırayla çalıştırır)

### Aşama B — Ekran durum makinesi
- [x] `screen.js`'i bölümle: `room` (socket/oyuncular), `flow` (lobby/playing/results), `ui` (DOM)
- [x] Lobiye oyun kartı ızgarası (thumbnail canvas + ad + oyuncu aralığı + açıklama)
- [x] `menu:*` aksiyonlarıyla seçili kartın değişmesi ve vurgulanması
- [x] `startGame(id)`: kayıttan `create`, oyuncuları ekle, `screen:state {state:'playing', game:id, layout}` gönder
- [x] Sonuç ekranını standart `results` biçimine göre genel yap
- [x] Tekrar / Menüye dön akışı; pause katmanı
- [x] Boşta arka plan animasyonu (racing idle kaldırılır)
- [x] Klavye kısayollarını güncelle (oklar menüde, Enter başlat, Esc lobi, P duraklat)

### Aşama C — Telefon düzen sistemi
- [x] `public/controller/layouts/` + `GGC.registerLayout` / düzen yöneticisi
- [x] `controller.js`'ten sürüş kodunu `layouts/drive.js`'e taşı (davranış aynı kalsın)
- [x] `layouts/menu.js`: host için oyun kartları + Başlat; diğerleri için bekleme mesajı; sonuç ekranında Tekrar/Menü
- [x] `layouts/gamepad.js`: dinamik analog çubuk + A/B/C/D, buton olayları `action` ile, `onHud({labels})` ile etiket/gizleme
- [x] `layouts/flight.js`: sadece iskelet (eğme roll/pitch okur, FIRE/BOOST butonları) — Faz 3 tamamlayacak
- [x] Ortak HUD alanı (`onHud`) ve host ⏸ (basılı tut)
- [x] Ekran menü listesini telefona gönderir (`menu:list` broadcast) — host telefonu kartları buradan çizer

### Aşama D — Sunucu ve dayanıklılık
- [x] 10 sn kopukluk → `player:removed`
- [x] Odada `layout` sakla, `controller:join` cevabına ekle
- [x] Host oyun sırasında ayrılırsa yeni host'a menü yetkileri geçsin

### Aşama E — Test ve teslim
- [x] Playwright: 2 sanal telefon → menüden yarış seç → bitir (veya Esc) → menüden demo-tap seç → bitir
- [x] Kabul kriterlerini (README) tek tek kontrol et, sonucu yaz
- [x] Kök `README.md` ve `docs/ROADMAP.md` (sözleşme bölümü) güncelle

## Önerilen ek işler
<!-- Ajan, kapsam dışı fikirleri buraya yazar -->
