# Sky Combat M6.1 · Görüntü ve varlık denetimi

13 Aralık 2026. Bu tur başladığında depoda M6 görselleri zaten vardı. [Önceki M5 karşılaştırması](M6_PERFORMANCE.md) ayrı bir senaryodur.

## Çalışan görüntü hattı

- [Motor](../public/screen/engine/webgl.mjs) Three.js 0.180.0 ve WebGL 2 kullanıyor. Tek sahne ve çizici, doğrusal çalışma renkleri, sRGB ekran çıkışı, ACES filmik ton eşleme ve 1,07 pozlama. Düşük profil dışında bağlam açılırken MSAA isteniyor.
- [Kameralar](../public/screen/games/sky-combat/scene.mjs) ortak veya pilot başına perspektif takip görünümü sunuyor. Başlangıç açısı 59°, yakın/uzak düzlemler 0,4 ve 16.000 m. Uçuş ve efektler ortak. Her bölge için görünürlük, çizim ve HTML gösterge izdüşümü yeniden hesaplanıyor.
- [Vadi](../public/screen/games/sky-combat/valley.mjs) 16 km genişlikte, 320×320 hücre ve 16 karodan oluşuyor. Çarpışma aynı üçgenleri örnekliyor. Eğim ve yükseklik renk karışımını belirliyor. Ağaçlar ve kayalar örneklenmiş geometri kullanıyor.
- Güneş şiddeti 3,05, yarımküre ışığı 1,5. Üstel sis, yerel HDR yansıma, katmanlı bulut ve su gölgelendiricileri var. Yüksek profilde 1024² PCF gölge ilk pilotun çevresinde 170 m alanı kapsıyor. Uzak pilotların yakın gölge ayrıntısı sınırlı.
- [Uçak](../public/screen/games/sky-combat/aircraft.mjs) yakın modelde 3.840 üçgen, hareketli yüzeyler, paylaşılan 512² renk, normal ve birleşik AO/pürüzlülük/metallik haritaları kullanıyor. Uzaktaki görünüm gövde ve şeridi çiziyor. M2 modeli 2.208 üçgenlik yedek. Harici HDRI ve kayıtlı ses kullanılmıyor. Gökyüzü, yansıma ve [sesler](../public/screen/games/sky-combat/audio.mjs) çalışma anında üretiliyor.
- Denetimde doku anahtarlarının nesne kimliğine bağlı olduğu, glTF yan dosyalarına boş temel yol verildiği ve ilerlemenin sabit aşamalar gösterdiği görüldü. [Yeni yükleyici](../public/screen/engine/assets.mjs) bu üç sorunu gideriyor.

## Ölçüm

Windows, Chrome 158.0.8127.109 başsız, Intel UHD Graphics 0x9A60, ANGLE D3D11, 1920×1080, DPR 1, Yüksek, ses kapalı. Aynı bilgisayarda HTTP ekran ve HTTPS sanal telefonlar. Her hücrede değişiklik öncesi → sonrası. Çizim ve bellek son örnek, süreler milisaniye.

| Pilot | İç çözünürlük | FPS | Ortalama kare | p95 kare | Açılış sn | JS yığını MiB |
|---:|---|---|---|---|---|---|
| 2 | 1920×1080 | 55,6 → 60,6 | 17,98 → 16,50 | 21,0 → 20,9 | 1,17 → 1,05 | 26 → 24 |
| 4 | 1728×972 | 53,6 → 56,1 | 18,65 → 17,82 | 21,0 → 20,9 | 0,43 → 0,44 | 34 → 34 |
| 6 | 1536×864 | 57,7 → 59,1 | 17,34 → 16,92 | 20,9 → 21,0 | 0,45 → 0,44 | 36 → 41 |
| 8 | 1440×810 | 54,7 → 55,5 | 18,29 → 18,02 | 27,8 → 27,7 | 0,43 → 0,40 | 33 → 35 |

| Pilot | Çizim çağrısı | Üçgen | Geometri / doku (iki koşuda) | Ortalama tick |
|---:|---|---|---|---|
| 2 | 85 → 85 | 711.396 → 711.196 | 40 / 13 | 1,37 → 1,19 |
| 4 | 328 → 328 | 1.383.448 → 1.383.248 | 44 / 13 | 1,43 → 1,21 |
| 6 | 467 → 395 | 1.537.548 → 1.527.524 | 44 / 13 | 1,56 → 1,44 |
| 8 | 327 → 327 | 1.759.880 → 1.759.920 | 44 / 13 | 1,79 → 1,67 |

İlk açılışta GLB ve iki JPEG toplam 2.456.758 bayt. Tarayıcı kaynak süreleri sırasıyla 12,6 / 13,6 / 14,9 ms → 9,4 / 12,6 / 12,6 ms. Paralel isteklerin her biri her maçta bir kez görüldü. Yedek için istek oluşmadı. Sonraki maçlar aynı sayfada açıldı.

Kamera sayısıyla çizim işi artıyor. Görünür uçak sayısı ve LOD geçişi anlık sayaçları değiştiriyor. Sekiz pilotta p95 hâlâ 16,7 ms üzerinde. Kısa örneklerden kalıcı FPS artışı veya bellek kazancı çıkarılamaz. JS yığını tarayıcı tahminidir. Bu turda toplam GPU belleği ölçülmedi. Sekizli düzende geçici katılım bildirimi alt göstergelerin bir bölümünü örtebiliyor.

## Tekrarlama

1. `npm start` ile aç. Aynı ekrana sırayla 2, 4, 6, 8 ayrı telefon oturumu bağla. Bölünmüş görünümü kullan. Seçimden `.sky-session.is-ready` durumuna kadar geçen süreyi kaydet.
2. Hazır olduktan yaklaşık 850 ms sonra görüntüyü al. Geri sayım bitip eylem düğmesi etkinleşince 700 ms bekle. Yön, gaz ve ateş girdisi vermeden [ölçüm betiğini](../tools/profile-sky.js) DevTools Snippets üzerinden 3,2 saniye çalıştır. F3 ve Network kaynaklarını kaydet.
3. İki kişiyle 1366×768 boyutunda beş kez açıp kapat. Her seferinde geri sayım sırasında F3 geometri ve doku sayaçlarını karşılaştır. Bu koşuda beşinde de 40 geometri ve 13 doku görüldü, beş bağlam kapandı.
4. `node tests/sky-assets.test.js` ile önbelleği ve kaynak sahipliğini denetle. Chrome'da önce Mk II ve JPEG isteklerini, ardından iki modeli birden engelleyerek yedekleri ve lobiye dönüşü kontrol et.
