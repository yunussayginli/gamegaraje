# Faz 3 — Ajan Prompt'u

**Önerilen model:** Opus (oyun çekirdeği, fizik, bot) · Aşama D (telefon düzeni) için Sonnet'e geçilebilir.

---

## Ajana yapıştır

```
GameGaraje projesinde çalışıyorsun: AirConsole tarzı yerel oyun platformu (Node.js + Socket.IO,
tarayıcıda ortak oyun ekranı, telefonlar kumanda). Platform (Faz 1) ve sensör modülü (Faz 2) hazır.

GÖREVİN: Faz 3 — "Uçak Savaşı" oyunu. Yukarıdan görünüm, kenarları sarmalı arena, telefonu eğerek uçuş,
ateş + boost, botlar, güçlendirmeler, 3 dk / 10 düşürme maç.

ÖNCE ŞUNLARI OKU (başka dosya okuma):
1. docs/AJAN-KURALLARI.md
2. docs/faz-03-ucak-savasi/README.md ve TODO.md
3. public/screen/games/registry.js ve public/screen/games/racing.js  (örnek oyun: sözleşme, ölçekleme,
   HUD ve sonuç biçimi için referans — kopyalama değil, aynı kalıbı izle)
4. public/controller/layouts/flight.js (iskelet), layouts/drive.js (örnek düzen), sensors.js (sadece API)

SONRA:
- Planını Aşama A–E olarak yaz, ONAYIMI BEKLE.
- TODO.md'yi sırayla uygula, maddeleri [x] yap. Aşama A sonunda MUTLAKA dur: klavyeyle uçuş hissini
  ben deneyeceğim, sabitleri ayarlamamız gerekebilir.

KESİN SINIRLAR:
- Sadece games/planes/, layouts/flight.js, screen/index.html (script etiketleri), tests/ değişir.
- Platform dosyalarında (screen.js, registry.js, server.js) değişiklik gerekirse ÖNCE SOR.
- Mermi ve parçacıklar nesne havuzundan; oyun döngüsünde her kare yeni dizi/nesne üretme.
- Telefona mesajlar sadece değer değişince gider (can, skor, güçlendirme).
- Tüm ayar sabitleri planes.js başında tek bir TUNING nesnesinde.

BİTİŞ: README'deki 8 kabul kriterini ✔/✘ raporla, ölçülen ortalama kare süresini yaz,
telefonla nasıl deneyeceğimi 5 adımda ver.
```

---

## Notlar (sana)
- Aşama A'da his kötüyse ajana sadece "dönüş çok sert / hız farkı az" gibi yaz; ajan TUNING'i değiştirir.
- Telefonla ilk denemede iki oyuncu + 1-2 bot iyi bir test; 8 kişilik test için klavye + 2 telefon + botlar yeter.
