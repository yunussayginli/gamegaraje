# Faz 6 — Ajan Prompt'u

**Önerilen model:** Opus · Faz 3 bitmiş olmalı · Mixamo karakterlerini `ASSETS.md`'deki adımlarla hazırla (Aşama C'ye kadar yetişmesi yeterli).

---

## Ajana yapıştır

```
GameGaraje projesinde çalışıyorsun: AirConsole tarzı yerel oyun platformu. Bilgisayarda ortak oyun ekranı
(Vite + Three.js + Rapier, gerçekçi görüntü hattı), telefonlar kumanda. 3D motor katmanı (src/engine/) hazır.

GÖREVİN: Faz 6 — gerçekçi 3D "Dövüş". 2.5D oynanış (Smash benzeri: % hasar, fırlatma, stok), Mixamo
animasyonlu karakterler, "Garaj" atölye sahnesi, tüm dövüşçüleri kadraja alan ortak kamera, 1–4 oyuncu,
telefonda gamepad düzeni (analog + Zıpla/Vur/Özel/Kalkan).

ÖNCE ŞUNLARI OKU (başka dosya okuma):
1. docs/AJAN-KURALLARI.md
2. docs/ASSETS.md (Mixamo .glb yapısı ve animasyon adları)
3. docs/faz-06-dovus-3d/README.md ve TODO.md
4. screen/src/engine/ modüllerinin dışa açık API'leri
5. screen/src/games/registry.js ve bir 3D oyunun index.js'i (kalıp için)
6. public/controller/layouts/gamepad.js — sadece girdi/etiket biçimi için (DEĞİŞTİRME)

SONRA:
- Mevcut karakter varlıklarını ve içlerindeki animasyon adlarını listele (GLTF'i yükleyip yazdıran küçük bir
  betikle), eksikleri söyle.
- Planını Aşama A–E olarak yaz, ONAYIMI BEKLE.
- TODO.md'yi sırayla uygula, [x] işaretle. Aşama A ve C sonunda MUTLAKA dur.

KESİN SINIRLAR:
- sim/ klasörü Three.js'i import ETMEZ; Node'da tek başına çalışır. Math.random yok, sim/rng.js var.
- Oyun mantığı sabit 60 Hz; görünüm sadece okur.
- Buton olayları action ile, analog input ile; hiçbir buton olayı düşürülmez.
- src/engine/, platform, public/controller/, server.js ve diğer oyunlar değişmez; gerekirse ÖNCE SOR.
- Tüm hareket/fizik sabitleri sim/moves.js TUNING'de.
- Varlık indirmeye çalışma; karakter yoksa kapsül yer tutucu.

BİTİŞ: 9 kabul kriterini ✔/✘ raporla; ekran görüntüleri; FPS; telefonla test adımları.
```

---

## Notlar (sana)
- Aşama A'yı (kapsüllerle hareket) atlatma: dövüş oyunlarında his, grafikten önce gelir.
- Mixamo karakterlerini hazırlamak en uzun işin; Aşama A–B sürerken yapabilirsin.
