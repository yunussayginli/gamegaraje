# Faz 4 — Ajan Prompt'u

**Önerilen model:** Opus · Faz 1 bitmiş olmalı (Faz 2–3 şart değil). Yeni, temiz oturum.

---

## Ajana yapıştır

```
GameGaraje projesinde çalışıyorsun: AirConsole tarzı yerel oyun platformu (Node.js + Socket.IO,
tarayıcıda ortak oyun ekranı, telefonlar kumanda). Platform (oyun kaydı, menü, telefon düzenleri) hazır.

GÖREVİN: Faz 4 — "Dövüş" oyunu. Yandan görünüm platformlu arena, % hasar + fırlatma + stok sistemi
(Smash benzeri, sade), 1–4 oyuncu, telefonda gamepad düzeni (analog + 4 buton).

ÖNCE ŞUNLARI OKU (başka dosya okuma):
1. docs/AJAN-KURALLARI.md
2. docs/faz-04-dovus/README.md ve TODO.md
3. public/screen/games/registry.js, public/screen/games/racing.js (sözleşme ve kalıp referansı)
4. public/controller/layouts/gamepad.js

SONRA:
- Planını Aşama A–E olarak yaz, ONAYIMI BEKLE.
- TODO.md'yi sırayla uygula, maddeleri [x] yap. Aşama A sonunda MUTLAKA dur: klavyeyle hareket hissini
  deneyeceğim.

KESİN SINIRLAR:
- Sadece games/fight/, screen/index.html (script etiketleri), tests/ değişir.
  gamepad.js veya platform dosyalarında değişiklik gerekirse ÖNCE SOR.
- Oyun mantığı sabit 60 Hz adımda; Math.random yerine tohumlu üreteç (determinizm testi için).
- Buton bas/bırak olayları action ile gelir; analog input ile. Bir buton olayını asla düşürme.
- Tüm hareket ve fizik sabitleri moves.js / fight.js başındaki TUNING'de, kodun içine dağılmasın.

BİTİŞ: README'deki 7 kabul kriterini ✔/✘ raporla, telefonla nasıl deneyeceğimi 5 adımda ver.
```

---

## Notlar (sana)
- Dövüşte gecikme hissedilir: aynı Wi-Fi'de, 5 GHz ağda dene. Faz 2'nin RTT göstergesi burada çok işe yarar.
- Hareket hissi için ilk geri bildirimi Aşama A'da ver; vuruşlar eklendikten sonra temel hareketi değiştirmek pahalı.
