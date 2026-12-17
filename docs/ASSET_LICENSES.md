# Sky Combat varlık kaydı

| Varlık ve üretici | Kaynak ve izin | Yerel dosya | Düzenleme ve kullanım |
|---|---|---|---|
| Rock Face 03 · Fotoğraf Dario Barresi, işleme Rico Cilliers | [Poly Haven](https://polyhaven.com/a/rock_face_03) · [CC0](https://polyhaven.com/license) · ticari kullanım ve yeniden dağıtım serbest, atıf zorunlu değil | [Renk](../screen/public/assets/textures/terrain/rock-face-03/rock-Diffuse.jpg) ve [OpenGL normal](../screen/public/assets/textures/terrain/rock-face-03/rock-nor_gl.jpg) | Özgün 1K JPEG dosyaları yeniden adlandırıldı. Poly Haven dosya özetleriyle doğrulandı. Kayalık yüzeyler için yerel örnekleme. |
| Stealth Fighter v1 · tevy.dev | [Özgün sayfa](https://tevy.dev/models/stealth-fighter) · [LOD0](https://tevy.dev/models/stealth-fighter/v1/lod0.glb) ve [LOD2](https://tevy.dev/models/stealth-fighter/v1/lod2.glb) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) · ticari kullanım, değişiklik ve dağıtım serbest, atıf zorunlu değil | [Kırlangıç Mk II](../screen/public/assets/models/planes/kirlangic-mk2.glb) | İki ayrıntı düzeyi tek dosyada. Uçuşa uyarlama, eksen ve merkez düzeltmesi, üç gömülü harita, pilot işaretleri, hareketli yüzeyler ve efekt bağlantıları. |
| Kırlangıç M2 · GameGaraje | [Proje kaydı](../screen/public/assets/CREDITS.md) · [ISC](../package.json) | [M2](../screen/public/assets/models/planes/kirlangic.glb) | Özgün yedek model. |

## M6.4 atmosfer

[GameGaraje üretimi](../public/screen/games/sky-combat/atmosphere.mjs) gökyüzü, hacim, gölge ve HDR yansıma dokuları bellekte oluşturulur. [Proje lisansı ve kaynak kaydı](../screen/public/assets/CREDITS.md) geçerlidir. Greg Zaal ve Jarod Guest'in [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) panoraması [CC0](https://polyhaven.com/license) kapsamında değerlendirildi. İndirilmedi, pakete eklenmedi.

## M6.3 arazi

Mountain Valley mevcut Rock Face 03 çiftini kullanır. Yükseklik, çim, toprak, çakıl, kar, çamlar, taşlar ve temas dokusu çalışma anında üretilir. [Özgün kaynak dosyaları ve izinler](../screen/public/assets/CREDITS.md) kayıtlıdır. Harici yükseklik haritası veya yeni varlık eklenmedi.

## M6.2 model üretimi

13 Aralık 2026'da iki kaynak dosya indirildi. Kaynak sayfası ve iki GLB'nin üretici ve telif alanları eşleşti. [İçe aktarma betiği](../tools/import-sky-jet.mjs) dosyaların SHA-256 değerlerini doğrular. Kaynakları depo dışında tut. Node 22, projenin sabit Three.js sürümü ve ImageMagick 7 ile proje kökünden çalıştır.

```powershell
node tools/import-sky-jet.mjs C:/Temp/lod0.glb C:/Temp/lod2.glb screen/public/assets/models/planes/kirlangic-mk2.glb
```

Meshopt ve KTX2 yalnız üretimde çözülür. Renk 2048² sRGB, normal ve birleşik AO/pürüzlülük/metallik 1024² veri dokularıdır. Kaynakta uçuş için gerekmeyen iniş takımı çıkarıldı. Oyun tek yerel GLB kullanır. Önceki özgün Mk II sürümünü ayrı dosyaya üretmek için `node tools/build-sky-aircraft.mjs C:/Temp/klasik.glb` çalıştırılabilir.

Kaya dokularının içerikleri taşınırken SHA-256 ile doğrulandı. Gökyüzü, bitkiler, efektler ve sesler [proje koduyla](../screen/public/assets/CREDITS.md) üretiliyor.
