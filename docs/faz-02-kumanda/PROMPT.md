# Faz 2 — Ajan Prompt'u

**Önerilen model:** Sonnet · Faz 1 bitmiş olmalı. Yeni, temiz oturum.

---

## Ajana yapıştır

```
GameGaraje projesinde çalışıyorsun: AirConsole tarzı yerel oyun platformu (Node.js + Socket.IO,
tarayıcıda oyun ekranı, telefonlar kumanda). Faz 1 bitti: oyun kaydı, menü ve telefon düzen sistemi var.

GÖREVİN: Faz 2 — telefon kumandasını gerçek cihazlarda güvenilir yapmak: ortak sensör modülü,
tepki eğrisi ve yumuşatma, ayarlar + kalibrasyon sihirbazı, gecikme (RTT) göstergesi, debug sayfası.

ÖNCE ŞUNLARI OKU (başka dosya okuma):
1. docs/AJAN-KURALLARI.md
2. docs/faz-02-kumanda/README.md ve TODO.md
3. public/controller/ klasöründeki tüm dosyalar (controller.js + layouts/)
4. server.js — sadece io.on('connection') bloğu

SONRA:
- Planını Aşama A–E olarak yaz, ONAYIMI BEKLE.
- TODO.md'yi sırayla uygula, maddeleri [x] yap, her Aşama sonunda dur ve rapor ver.

KESİN SINIRLAR:
- iOS DeviceMotionEvent.requestPermission() kullanıcı dokunuşu içinde ("Garaja gir" tıklaması) kalmalı;
  await zincirinde dokunuş bağlamını kaybettirecek bir şey (setTimeout, socket cevabı beklemek) OLMAMALI.
- Sunucuya sadece gg:ping ack eklenir; başka sunucu değişikliği yok.
- Ekran tarafında sadece RTT ikonu eklenir; oyun dosyalarına dokunma.
- Düzen sözleşmesi (mount/unmount/readInput/onHud) değişmez.
- localStorage erişimleri try/catch içinde.

BİTİŞ: README'deki 7 kabul kriterini ✔/✘ olarak raporla. Gerçek cihazda yapmam gereken
test adımlarını Android ve iPhone için ayrı ayrı, kısa liste halinde ver.
```

---

## Notlar (sana)
- Sanal telefonda sensör yok; asıl test **senin telefonunda**. Ajan bitirince `https://<bilgisayar-ip>:3443/controller/debug.html` aç, sağa-sola çevirirken roll'ün doğru işaretle değiştiğine bak.
- Yön ters çıkarsa ajana: "Android/iPhone, şarj girişi sol/sağ, sağa çevirince roll şu değeri gösteriyor" diye yaz — debug ekran görüntüsü en iyisi.
