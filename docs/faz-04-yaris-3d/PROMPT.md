# Faz 4 — Ajan Prompt'u

**Önerilen model:** Opus · Faz 3 bitmiş olmalı · `ASSETS.md` "Faz 4" varlıklarını koy.

---

## Ajana yapıştır

```
GameGaraje projesinde çalışıyorsun: AirConsole tarzı yerel oyun platformu. Bilgisayarda ortak oyun ekranı
(Vite + Three.js + Rapier, gerçekçi görüntü hattı), telefonlar kumanda. Faz 3'te 3D motor katmanı
(src/engine/: kalite, ortam, gölge, son işleme, bölünmüş ekran, varlık, fizik, ses, parçacık) hazırlandı.

GÖREVİN: Faz 4 — gerçekçi 3D yarış oyunu. Prosedürel pist (yol, bordür, çakıl, arazi, ağaç, bariyer, tribün),
Rapier ray-cast araç fiziği + oynanabilirlik yardımları, yapay zekâ rakipler, F1 başlama ışıkları,
1–4 oyuncu bölünmüş ekran takip kamerası, efektler, motor sesi, HUD.

ÖNCE ŞUNLARI OKU (başka dosya okuma):
1. docs/AJAN-KURALLARI.md
2. docs/ASSETS.md (araç modeli şartları: wheel_FL/FR/RL/RR, "Body" malzemesi, -Z ileri)
3. docs/faz-04-yaris-3d/README.md ve TODO.md
4. screen/src/engine/ altındaki modüllerin dışa açık API'leri (dosya başları / export'lar)
5. screen/src/games/registry.js ve screen/src/games/showroom/ (örnek oyun kalıbı)
6. screen/src/games/racing2d/ — sadece tur sayımı/ilerleme mantığı (kestirme engeli aynı mantıkla)

SONRA:
- assets klasöründe hangi Faz 4 varlıklarının olduğunu listele, eksikleri söyle.
- Planını Aşama A–E olarak yaz, ONAYIMI BEKLE.
- TODO.md'yi sırayla uygula, maddeleri [x] yap. Aşama A ve B sonunda MUTLAKA dur.

KESİN SINIRLAR:
- src/engine/, platform kodu, public/controller/ ve server.js'e dokunma; motor değişikliği gerekirse ÖNCE SOR.
- Tüm araç sabitleri vehicle/tuning.js'de; kodun içine sayı dağıtma.
- Telefon girdisi aynı: {steer, gas, brake} ('drive' düzeni). Yeni buton gerekmez (kurtarma otomatik).
- Paket olarak sadece lil-gui ekleyebilirsin (sabit sürüm).
- Her kare yeni nesne üretme; iz, duman, kıvılcım havuzlu.
- Varlık indirmeye çalışma; eksikte yer tutucu.

BİTİŞ: 9 kabul kriterini ✔/✘ raporla; ekran görüntüleri (1 ve 4 oyuncu); FPS tablosu;
telefonla nasıl test edeceğimi ve F5 panelinden sürüş hissini nasıl ayarlayacağımı kısaca yaz.
```

---

## Notlar (sana)
- **Aşama B en önemli durak.** Sürüş hissini burada ayarla: "virajda çok kayıyor", "düzlükte direksiyon fazla hassas" gibi kısa geri bildirim ver ya da `F5` panelinde kendin oyna, beğendiğin değerlerin JSON'unu ajana yapıştır.
- Pist beğenmezsen Aşama A'da `track_01.json` noktalarını değiştirtmek ucuz; sonra pahalı.
