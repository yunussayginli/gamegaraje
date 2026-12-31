# Sky Combat varlık kaydı

## FDM.0 · Mera

- [Gövde](../tools/fdm/data/aircraft/mera/mera.xml), [motor](../tools/fdm/data/engine/mera145.xml), [pervane](../tools/fdm/data/engine/mera72.xml) ve [kumanda sistemi](../tools/fdm/data/systems/mera-controls.xml) özgün GameGaraje sivil deney modelidir. [ISC telif ve izin metnini](../tools/fdm/data/LICENSE) kopyalarda koru. Üçüncü taraf uçak dosyası alınmadı. Upstream [C172X](https://github.com/JSBSim-Team/jsbsim/blob/v1.2.4/aircraft/c172x/c172x.xml) başlığındaki GPL ve satış yasağı birlikte belirsizlik yarattığı için kullanılmadı.
- [JSBSim Team v1.2.4](https://github.com/JSBSim-Team/jsbsim/tree/v1.2.4) kaynak arşivi ve çekirdeğin [LGPL 2.1 metni](https://raw.githubusercontent.com/JSBSim-Team/jsbsim/v1.2.4/COPYING) esas alındı. SimGear dosya başlıklarını koru. [Derleme](../tools/fdm/CMakeLists.txt) `.fdm/dist/` içine ayrıca GeographicLib (Charles Karney, MIT), Expat (Thai Open Source Software Center, Clark Cooper ve katkıcılar, MIT) ve [Emscripten](https://github.com/emscripten-core/emscripten/blob/4.0.21/LICENSE) (MIT veya NCSA) bildirimlerini kopyalar.
- Yalnız yerel deney. Statik WASM dağıtımı öncesinde LGPL §6(a) yolu seçilirse bildirimlerle birlikte kullanılan tam kaynakları, değişiklik tarihlerini, uyarlamaları, yeniden bağlanabilir köprü kaynaklarını veya nesnelerini ve derleme betiklerini sağla. Kullanıcının kendi değişiklikleri ve bunları ayıklamak için tersine mühendislik hakkı korunmalı. `.fdm/jsbsim.tar.gz`, [CMake uyarlaması ve köprü](../tools/fdm/) bu çalışma için saklandı. Yerel sunucu kaynak dağıtımı yapmaz. Dağıtım paketi hazırlanmadı.

## Uçuş motoru · 21 Aralık 2026

- [JSBSim-Team ve katkıcıları](https://github.com/JSBSim-Team/jsbsim/tree/1a2e114d79af2430db02a4f7a4a85328cdc5d403) · LGPL 2.1. [Benedict Lewis'in bağlayıcısı](https://github.com/0x62/jsbsim-wasm/tree/6c09d246ac31a6aa6643608c611a5cdb24231d44) · `@0x62/jsbsim-wasm@1.2.4-beta.4`. SDK MIT, JSBSim içeren WASM için LGPL yükümlülükleri sürer. Paket ikilisi değiştirilmedi. [Bildirim ve lisanslar](../public/screen/vendor/jsbsim/NOTICE.txt) ile MIT telif satırını koru.
- [Swift XML](../public/screen/games/sky-combat/fdm/swift.xml) GameGaraje tanımıdır. [AeroMatic++ genel Performance tablosu](https://github.com/JSBSim-Team/jsbsim/blob/1a2e114d79af2430db02a4f7a4a85328cdc5d403/utils/aeromatic%2B%2B/AeroHighPerformance.cpp) sayısal kaynaktır. David P. Culp (2003), Erik Hofman (2015), LGPL 2.1 veya sonrası. C++ kodu ya da hazır uçak dosyası aktarılmadı.
- **Dağıtım öncesi** `npm run flight:sources` çalıştır. [Betik](../tools/flight-sources.mjs) sabitlenmiş iki arşivi indirir ve SHA-256 kontrolü yapar. Git dışında kalan `flight-sources/` dizinini dağıtıma dahil et. `/screen/vendor/jsbsim/` altında `jsbsim_wasm.mjs`, `jsbsim_wasm.wasm`, `COPYING.txt`, `MIT.txt`, `NOTICE.txt`, `jsbsim.tar.gz` ve `binding.tar.gz` birlikte erişilebilir olmalı. Yama ve derleme betikleri ikinci arşivdedir. Kitaplığı değiştirme ve bu değişikliklerde hata ayıklama haklarını koru. Yedi URL yerelde HTTP 200 verdi. Derleme adımları [uçuş kaydında](FLIGHT_DYNAMICS.md).

## M6.8 · 20 Aralık 2026 denetimi

[Sunucudaki](../server.js) sekiz Sky Combat dosyasının biri özgün M2 yedeği. Kalan yedi dosyanın aşağıdaki üretici ve CC0 kayıtları yeniden kontrol edildi. Bu kapsamda eksik zorunlu atıf veya uyumsuz lisans saptanmadı.

- Tevy LOD0 ve LOD2 kaynakları içe aktarıcının SHA-256 denetiminden geçti. Yeniden üretilen Mk II dosyasının SHA-256 değeri depodakiyle aynı. İki JPEG'in MD5 değerleri [Poly Haven dosya kaydıyla](https://api.polyhaven.com/files/rock_face_03) eşleşti.
- Aşağıdaki Kenney, gmason ve EZduzziteh kaynaklarından aynı işlemlerle üretilen dört Ogg kaydının çözümlenmiş PCM örnekleri yerel dosyalarla birebir eşleşti. Kaynak arşivleri depoya eklenmedi.
- Ayrı yazılım bileşeni Three.js 0.180.0, © 2010–2025 three.js authors. [MIT bildirimi](https://github.com/mrdoob/three.js/blob/r180/LICENSE) kurulu paketten `/screen/vendor/three.LICENSE.txt` yolunda sunulur. Beş modülün HTTP `Link` başlığındaki lisans bağlantısı ve tam metnin erişimi doğrulandı. Modülleri ayrı dağıtırken metni de dahil et.

| Varlık ve üretici | Kaynak ve izin | Yerel dosya | Düzenleme ve kullanım |
|---|---|---|---|
| Rock Face 03 · Fotoğraf Dario Barresi, işleme Rico Cilliers | [Poly Haven](https://polyhaven.com/a/rock_face_03) · [CC0](https://polyhaven.com/license) · ticari kullanım ve yeniden dağıtım serbest, atıf zorunlu değil | [Renk](../screen/public/assets/textures/terrain/rock-face-03/rock-Diffuse.jpg) ve [OpenGL normal](../screen/public/assets/textures/terrain/rock-face-03/rock-nor_gl.jpg) | Özgün 1K JPEG dosyaları yeniden adlandırıldı. Poly Haven dosya özetleriyle doğrulandı. Kayalık yüzeyler için yerel örnekleme. |
| Stealth Fighter v1 · tevy.dev | [Özgün sayfa](https://tevy.dev/models/stealth-fighter) · [LOD0](https://tevy.dev/models/stealth-fighter/v1/lod0.glb) ve [LOD2](https://tevy.dev/models/stealth-fighter/v1/lod2.glb) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) · ticari kullanım, değişiklik ve dağıtım serbest, atıf zorunlu değil | [Kırlangıç Mk II](../screen/public/assets/models/planes/kirlangic-mk2.glb) | İki ayrıntı düzeyi tek dosyada. Uçuşa uyarlama, eksen ve merkez düzeltmesi, üç gömülü harita, pilot işaretleri, hareketli yüzeyler ve efekt bağlantıları. |
| Kırlangıç M2 · GameGaraje | [Proje kaydı](../screen/public/assets/CREDITS.md) · [ISC](../package.json) | [M2](../screen/public/assets/models/planes/kirlangic.glb) | Özgün yedek model. |

## M6.6 ses

17 Aralık 2026'da kaynak sayfaları ve Kenney arşivindeki `License.txt` kontrol edildi. Aşağıdaki sesler [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) kapsamında ticari oyunda kullanılabilir, değiştirilebilir ve yeniden dağıtılabilir. Zorunlu atıf yoktur. [Yerel kayıtlar](../screen/public/assets/audio/sky-combat/) tek kanallı 44,1 kHz Ogg Vorbis biçimindedir.

| Yerel dosya | Üretici ve özgün kaynak | Kullanılan kayıt ve uyarlama |
|---|---|---|
| [turbine.ogg](../screen/public/assets/audio/sky-combat/turbine.ogg) | Kenney · [Sci-Fi Sounds 1.0](https://opengameart.org/content/sci-fi-sounds) ve gmason · [Underwater or space engine rumble](https://opengameart.org/content/underwater-or-space-engine-rumble) | `thrusterFire_000/003.ogg` ile `underwater_or_space_engine_0.ogg` kaydının 8–34. saniyeleri. Uğultu hızlandırıldı, süzüldü ve itki katmanıyla çapraz geçişli 12 sn döngüye dönüştürüldü. |
| [burner.ogg](../screen/public/assets/audio/sky-combat/burner.ogg) | Aynı Kenney ve gmason kaynakları | `thrusterFire_001/004.ogg` ve aynı uğultunun 40–60. saniyelerinden 9 sn art yakıcı döngüsü. |
| [cannon.ogg](../screen/public/assets/audio/sky-combat/cannon.ogg) | Kenney · [Sci-Fi Sounds](https://kenney.nl/assets/sci-fi-sounds) | `impactMetal_002.ogg` ve `explosionCrunch_000.ogg` kısaltılıp süzüldü, darbe sonunda genlik azaltıldı. |
| [blast.ogg](../screen/public/assets/audio/sky-combat/blast.ogg) | EZduzziteh · [Explosions](https://opengameart.org/content/explosions-4) ve Kenney · [Sci-Fi Sounds](https://opengameart.org/content/sci-fi-sounds) | `explosion3.ogg` ile 60 ms gecikmeli `explosionCrunch_003.ogg` birleştirildi. Kısa isabet ve imha aynı tamponu kullanır. |

Motor katmanları jet uçuşu için tasarlanmış seslerdir. Kaynaklardan biri filtrelenmiş deniz kaydıdır. Rüzgâr, türbin ıslığı, füze, karşı tedbir, uyarılar ve arayüz tonları [oyun kodunda](../public/screen/games/sky-combat/mixer.mjs) üretilir.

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

Kaya dokularının içerikleri taşınırken SHA-256 ile doğrulandı. Gökyüzü, bitkiler ve görsel efektler [proje koduyla](../screen/public/assets/CREDITS.md) üretiliyor.
