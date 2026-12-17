# Faz 5 — Ajan Prompt'u

**Önerilen model:** Opus · Faz 3 bitmiş olmalı (Faz 4 önerilir) · `ASSETS.md` "Faz 5" varlıklarını koy.

---

## Ajana yapıştır

```
GameGaraje projesinde çalışıyorsun: AirConsole tarzı yerel oyun platformu. Bilgisayarda ortak oyun ekranı
(Vite + Three.js + Rapier, gerçekçi görüntü hattı, 1–4 bölünmüş ekran), telefonlar kumanda.
3D motor katmanı (src/engine/) ve 3D yarış oyunu hazır.

GÖREVİN: Faz 5 — gerçekçi 3D "Uçak Savaşı". Ada + deniz arenası, arcade uçuş (telefonu yatırarak dönüş,
öne-arkaya dalış/tırmanış), makineli tüfek + nişan yardımı, güdümlü füze, YZ pilotlar, bölünmüş ekran
takip kamerası, HUD (nişangâh, radar, kenar okları), efektler ve ses.

ÖNCE ŞUNLARI OKU (başka dosya okuma):
1. docs/AJAN-KURALLARI.md
2. docs/ASSETS.md (uçak modeli şartları)
3. docs/faz-05-ucak-3d/README.md ve TODO.md
4. screen/src/engine/ modüllerinin dışa açık API'leri
5. screen/src/games/registry.js ve screen/src/games/racing3d/ — sadece index.js, camera/, hud/ ve
   audio kalıbı için (aynı yapıyı izle, kopyalamak yerine gerekirse ortak parçayı motora taşımayı ÖNER)
6. public/controller/layouts/flight.js — sadece girdi biçimini öğrenmek için (DEĞİŞTİRME)

SONRA:
- Mevcut uçak varlıklarını listele, eksikleri söyle.
- Planını Aşama A–E olarak yaz, ONAYIMI BEKLE.
- TODO.md'yi sırayla uygula, [x] işaretle. Aşama A sonunda MUTLAKA dur (uçuş hissi testi).

KESİN SINIRLAR:
- src/engine/, platform, public/controller/, server.js ve diğer oyunlar değişmez; gerekirse ÖNCE SOR.
- Uçak fiziği arcade ve kendi hesabın (Rapier sadece arazi çarpışma sorgusu için).
- Tüm sabitler plane/tuning.js'de. Mermi, parçacık, enkaz havuzlu.
- Varlık indirmeye çalışma; eksikte yer tutucu.

BİTİŞ: 9 kabul kriterini ✔/✘ raporla; 1 ve 4 oyunculu ekran görüntüsü; FPS tablosu;
telefonla test adımları (5 madde).
```

---

## Notlar (sana)
- Telefonla uçuşta en sık sorun pitch yönü: "öne yatırınca dalmalı" bazı oyunculara ters gelir. Faz 2 ayarlarındaki `invertPitch` ile çözülür, oyuna ayrıca bir şey eklemeye gerek yok.
- Nişan yardımı çok güçlü olursa oyun sıkıcılaşır; Aşama B'den sonra dene, gerekirse `tuning.js`'te açıyı düşürt.
