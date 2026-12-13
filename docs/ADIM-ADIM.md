# Adım Adım: Ajana Ne Vereceksin?

Bu rehber Faz 3 → 6'yı baştan sona nasıl yürüteceğini anlatır. Her adımda **ne yapacağın** ve **ajana ne yazacağın** var.

---

## 0. Hazırlık (bir kez)

1. Projeni yedekle. Git kullanıyorsan:
   ```
   git add -A
   git commit -m "Faz 2 bitti - 3D öncesi"
   ```
   Kullanmıyorsan proje klasörünü kopyala (`GameGaraje_yedek`).
2. Bu zip'i **proje kök klasörüne** aç. Sonuç:
   ```
   <proje>/docs/...                     (eskisinin üzerine yazılır — sadece dokümanlar)
   <proje>/screen/public/assets/...     (boş varlık klasörleri + CREDITS.md)
   ```
   Zip'te kod yok; Faz 1–2'de ajanların yazdığı kodun üzerine bir şey yazılmaz.
3. `docs/ASSETS.md`'yi oku; Faz 3 için en az şunları indirip yerine koy:
   - `screen/public/assets/hdri/day_clear.hdr`
   - `screen/public/assets/textures/asphalt/` ve `textures/grass/` (albedo, normal, roughness)
   - `screen/public/assets/models/cars/car_01.glb`

> Varlıklar eksik olsa da ajan çalışır (gri kutu gösterir), ama görüntü kalitesini ancak bunlarla değerlendirebilirsin.

---

## Her fazda aynı döngü

| Adım | Sen ne yaparsın | Ajana ne yazarsın |
|---|---|---|
| 1 | **Yeni ve temiz** bir oturum aç, modeli seç (tabloya bak), proje klasörünü göster | `docs/faz-XX/PROMPT.md` içindeki **"Ajana yapıştır"** bloğunun tamamı |
| 2 | Ajan dosyaları okur, eksik varlıkları ve planını yazar | Plan uygunsa: `Plan onaylandı. Aşama A'dan başla.` |
| 3 | Ajan bir aşamayı bitirip rapor verir. Kendin dene (aşağıdaki kontrol listesi) | Sorun yoksa: `Aşama X tamam. Aşama Y'ye geç.` |
| 4 | Sorun varsa | Hata şablonu (aşağıda) |
| 5 | Son aşamadan sonra ajan kabul kriterlerini ✔/✘ raporlar | `✘ olanları düzelt, sonra tekrar raporla.` |
| 6 | Hepsi ✔ ve sen de denedin | `Faz bitti. ROADMAP.md'de bu fazı ✅ yap.` → sonra git commit |

**Bir oturumda tek faz.** Faz bitince oturumu kapat; sonraki faza yeni oturumla başla (token tasarrufu + ajanın kafası karışmaz).

### Hata bildirme şablonu
```
Aşama X'te sorun var:
- Ne yaptım: (ör. telefonla yarışa girdim, sağa eğdim)
- Ne bekledim: (araba sağa dönmeli)
- Ne oldu: (araba sola döndü)
- Cihaz: (Android Chrome / iPhone Safari / PC tarayıcı)
- Konsol hatası: (varsa F12 → Console'dan kopyala)
Sadece bunu düzelt, başka bir şeyi değiştirme.
```

### Ajan kurallardan saparsa
```
Bu değişiklik kapsam dışı (AJAN-KURALLARI.md / faz README "Dokunma" bölümü).
Geri al ve TODO.md'nin sonundaki "Önerilen ek işler"e not olarak yaz.
```

---

## Faz 3 — 3D Altyapı
- **Model:** Opus · **Prompt:** `docs/faz-03-3d-altyapi/PROMPT.md`
- **Varlık:** yukarıdaki 0. adım.

| Durak | Kontrol et |
|---|---|
| Aşama A sonu | `npm run dev` çalışıyor mu? Telefonla **eski 2D yarışı** oyna — Faz 2'deki gibi çalışmalı. Bozuksa devam ettirme. |
| Aşama C sonu | Ajanın verdiği Orta/Ultra ekran görüntülerine bak: ışık, gölge, renkler hoşuna gidiyor mu? "Daha sıcak renkler", "gölgeler çok koyu" gibi geri bildirimi **şimdi** ver. |
| Faz sonu | Showroom'u 1 ve 2 telefonla aç: bölünmüş ekran, `F3` FPS göstergesi. `npm run build` + `npm start` ile de dene. |

## Faz 4 — Yarış 3D
- **Model:** Opus · **Prompt:** `docs/faz-04-yaris-3d/PROMPT.md`
- **Varlık:** 4 araba, 2 ağaç, barrier, tire_stack, cone, `engine_loop.ogg`, `skid.ogg`, `crash.ogg`

| Durak | Kontrol et |
|---|---|
| Aşama A sonu | Pist ekran görüntüleri. Şekli beğenmezsen şimdi söyle: "daha uzun düzlük", "bir firkete daha". |
| **Aşama B sonu (en önemli)** | Telefonla sür. Sürüş hissini burada ayarla. `F5` panelinden değerlerle oyna, beğendiğin ayarın JSON'unu kopyalayıp ajana yapıştır: `Bu değerleri tuning.js'e varsayılan yap.` |
| Faz sonu | 2 telefon + YZ ile tam yarış. Ters yön, devrilince kurtarma, sonuç ekranı. |

## Faz 5 — Uçak Savaşı 3D
- **Model:** Opus · **Prompt:** `docs/faz-05-ucak-3d/PROMPT.md`
- **Varlık:** 2–4 uçak, `plane_engine.ogg`, `gunfire.ogg`, `explosion.ogg`

| Durak | Kontrol et |
|---|---|
| Aşama A sonu | Telefonla uç: düz tutunca düz gidiyor mu, dalış yönü sana doğal geliyor mu? Ters geliyorsa telefon ayarlarındaki "pitch ters çevir"i dene. |
| Aşama B sonu | Nişan yardımı çok mu güçlü / zayıf? |
| Faz sonu | 2 telefon + YZ, füze kilidi, arena sınırı. |

## Faz 6 — Dövüş 3D
- **Model:** Opus · **Prompt:** `docs/faz-06-dovus-3d/PROMPT.md`
- **Varlık:** Mixamo karakterleri (`ASSETS.md`'deki 4 adım) — Aşama C'ye kadar hazır olması yeterli; Aşama A–B sürerken hazırla.

| Durak | Kontrol et |
|---|---|
| Aşama A sonu | Kapsüllerle hareket hissi: zıplama yüksekliği, koşma hızı. Grafikten önce bu oturmalı. |
| Aşama C sonu | Karakterler animasyonlu mu, vuruş animasyonu ile isabet anı aynı mı? |
| Faz sonu | 2 telefonla maç, stok/% sistemi, sonuç. |

---

## Hangi model?
| Durum | Model |
|---|---|
| Faz başlatma, motor/fizik/YZ işleri | Opus |
| Sadece hata düzeltme, metin/HUD değişikliği, küçük ayar | Sonnet (yeni oturumda, ilgili faz README + hata şablonu ile) |
| Opus kapasite hatası verirse | Bekle veya aynı prompt'u Sonnet'e ver, ama aşama duraklarında daha dikkatli kontrol et |

## Takıldığında
Faz ortasında işler karıştıysa:
1. `git diff --stat` ile ne değiştiğine bak.
2. Son çalışan commit'e dön: `git checkout -- .` (commit edilmemiş değişiklikleri siler).
3. Yeni oturum aç, aynı PROMPT'u ver ve ekle: `Aşama X'e kadar tamamlandı (TODO.md'de [x] olanlar). Oradan devam et.`
