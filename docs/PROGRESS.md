# GameGaraje ilerleme durumu

## 31 Aralık 2026 · FDM.0 kabul edildi

- [Bağımsız JSBSim 1.2.4 deneyi](../tools/fdm/), `package.json` ve `.gitignore` eklentileri tamamlandı. [Derleme, çalıştırma, ölçümler ve sınırlar](FLIGHT_DYNAMICS.md#fdm0--kaynaktan-wasm-deneyi) · [Kararlar](DECISIONS.md) · [Lisanslar](ASSET_LICENSES.md#fdm0--mera). Yerel çıktılar `.fdm/dist/` altında. Oyunun uçuş kodu ve önceki çalışma ağacı korundu.
- `fdm:setup`, `fdm:build`, `fdm:test`, `fdm:browser`, `fdm:bench` ve `npm test` (20 dosya) geçti. Chrome Worker ve Windows yerel karşılaştırması doğrulandı. Expat biçim uyarısı açık. Telefonlar ve üretim entegrasyonu sınanmadı. FDM.1 için onay bekleniyor.

## 21 Aralık 2026 · Keskin dönüş, makas ve tono

- [Swift ve uçuş yardımcısı](../public/screen/games/sky-combat/fdm/), `flight.mjs`, `aircraft.mjs` ve `chase.mjs` güncellendi. [Kumanda](../public/controller/layouts/sky-flight.js) iki yönlü tono gönderir. [Sunucu](../server.js) yeni alanı doğrular. Açık eski sunucu varsa yeniden başlat, ekranı ve telefonu yenile. [Manevra ölçümleri](FLIGHT_DYNAMICS.md) başlangıç koşullarını ve hız kaybını içerir.
- `npm test` 20 dosyada geçti. Swift örnekleri yerel JSBSim 1.2.4 ile yeniden üretildi. Chrome'da tek uçak, iki zıt tono, joystick ile makas, üç yatay ekran boyutu ve laboratuvarda Q/E doğrulandı. Sekiz pilotlu [test](../tests/sky-maneuvers.test.js) ve `npm run flight:bench` geçti. Node'da sekiz uçak ortalama 0,155 ms/adım. Fiziksel telefonlarda eşzamanlı çubuk, gaz ve tono kontrolü açık.

## 21 Aralık 2026 · Uçuş dinamiği değişimi

- **Yükleme düzeltmesi** · Chrome'da ilk `jsbsim_wasm.mjs` isteği 404 döndüğünde sekme hatayı saklıyordu. `fdm/engine.mjs` ve `session.js` başarısız yüklemeyi artık aynı odada **Tekrar dene** ile yeniler. İki ardışık 404 sonrasında aynı kumandayla uçuş, lobiye dönüp yeniden başlatma, Worker ve `npm test` (19 dosya) geçti.

- Eski hareket çekirdeği kaldırıldı. [JSBSim adaptörü, Swift ve yardımcı](../public/screen/games/sky-combat/fdm/) önce [tek uçak deneyinde](../tools/flight-lab/), ardından 1–8 pilot için `flight.mjs`, `deathmatch.mjs`, `scene.mjs` ve `aircraft.mjs` içinde doğrulandı. Telefon protokolü ve maç yetkisi korundu. [Karar](DECISIONS.md) ve [dağıtım koşulları](ASSET_LICENSES.md) kayıtlı.
- `npm test` 19 dosyada geçti. [Yerel karşılaştırma](../tests/sky-dynamics.test.js), `npm run flight:bench`, iki sekizli tarayıcı oturumu, sentetik yön, çatışma ve yeniden katılım denendi. [Ölçümler ve çalıştırma](FLIGHT_DYNAMICS.md) fizik ile kare maliyetini ayırır.
- **Açık** · Fiziksel [telefon ve TV kabulü](SKY_COMBAT.md#telefonda-kabul-testi), uzun cihaz denemesi ve C++ kaynağından yeniden derleme. İlk değerlendirmede iki yatay yönde komut tepkisini, enerji kaybını ve toparlanmayı kontrol et. Ayar gerekirse önce `fdm/assist.mjs`, `tests/sky-flight.test.js` ve `tests/sky-dynamics.test.js` kullan. Grafik ve HUD çalışması başlatılmadı.

## 20 Aralık 2026 · M6.8 devam noktası

- M6.1–M6.7 için [son denetim](M6_ACCEPTANCE.md) yapıldı. `npm test` 18 dosyada geçti. Chrome'da tam maç, rövanş, sanal kumandalar, 40 bölme kontrolü ve dört sesli maçın temizliği doğrulandı. [24 ölçüm](M6_8_RESULTS.csv) ve [karşılaştırma](M6_PERFORMANCE.md) kayıtlı.
- [Sahne](../public/screen/games/sky-combat/scene.mjs) ve [regresyon testi](../tests/sky-scene.test.js) imha ve dönüşte göstergelerin eşzamanlılığını korur. [Ekran](../public/screen/screen.js) lobideki katılım bildirimini oyun başında kaldırır. [Sunucu](../server.js) Three.js lisansına bağlantı verir. [Varlık denetimi](ASSET_LICENSES.md) ve [kararlar](DECISIONS.md) güncel.
- **Kabul koşullu.** Yüksek profilde 60 FPS korunmadı. [Telefon ve TV kontrolleri](SKY_COMBAT.md#telefonda-kabul-testi) açık. Sıradaki paket M7 arayüz. Başlatılmadı.

## M6.7 · Grafik profilleri

- Grafik profilleri ve bölünmüş ekran optimizasyonu tamamlandı. [Çizici](../public/screen/engine/webgl.mjs) sahne dönüşümlerini karede bir kez günceller. `edges.mjs` bölge sınırlarını korur. [Oyun dizininde](../public/screen/games/sky-combat/) `terrain.mjs`, `valley.mjs`, `trails.mjs` ve `effects.mjs` ayrıntı bütçelerini, `scene.mjs`, `preview.mjs` ve `quality.mjs` canlı geçişleri ve öneriyi yönetir. [Kararlar](DECISIONS.md) ve [profil tablosu](SKY_COMBAT.md) güncel.
- `npm test` 18 dosyada geçti. [Profil testi](../tests/sky-quality.test.js) karo kenarlarını, iz sınırlarını ve dört profilde aynı uçuş, isabet ve yeniden doğuş sonucunu doğrular. Chrome'da 40 piksel denetimi, beş sesli maç ve 14 ayrı bellek çevrimi geçti. [64 karşılaştırmada](M6_PERFORMANCE.md) Yüksek profil ortalaması 47,0 → 63,9 FPS. Tam 1080p ve yoğun ormanlarda 60 FPS korunamadı. Fiziksel TV, telefon ve uzun maç açık.

## M6.6 · Ortak ekran sesi

- Ortak ekran sesi tamamlandı. [Oyun dizininde](../public/screen/games/sky-combat/) `audio.mjs` olayları, sessiz tercihini ve maç ömrünü, `mixer.mjs` motor, rüzgâr, çatışma ve uyarı katmanlarını yönetir. `scene.mjs` ve `effects.mjs` varlık önbelleğini iletir. `server.js` izin listesine [dört CC0 kayıt](ASSET_LICENSES.md#m66-ses) eklendi. [Miks kararları](DECISIONS.md) ve [kullanım](SKY_COMBAT.md#ortak-ekran-sesi) güncel. Telefon ve oyun kuralları değişmedi.
- `npm test` 17 dosyada geçti. [Ses testi](../tests/sky-audio.test.js) olay birleştirme, öncelik, sonuç, perde ve tampon ömrünü denetler. Chrome'da kullanıcı etkileşimi, düzeyler, sessiz mod, duraklatma, yeniden doğuş, bozuk kayıt yedeği ve beş kez açma-kapama doğrulandı. [İki ve sekiz pilotlu miksler](M6_PERFORMANCE.md) kaydedilip dinlendi. Fiziksel TV, Safari ve uzun maç sınanmadı.

## M6.5 · Uçuş ve çatışma efektleri

- Uçuş ve çatışma efektleri ile takip kamerası tamamlandı. [Oyun dizininde](../public/screen/games/sky-combat/) `aircraft.mjs`, `plumes.mjs` ve `trails.mjs` gaz, art yakıcı, buhar ve hasar izlerini üretir. `effects.mjs` ve `particles.mjs` ortak havuzdan atış, füze, karşı tedbir ve aşamalı patlamaları çizer. `chase.mjs` ve `scene.mjs` kamera geçişlerini, `instruments.mjs` ve `session.css` isabeti gösterir. [Kararlar](DECISIONS.md) ve [kaynak kaydı](../screen/public/assets/CREDITS.md) güncel. Uçuş, hasar, puanlama ve telefon protokolü değişmedi.
- `npm test` 16 dosyada geçti. [Yeni test](../tests/sky-vfx.test.js) kamera, olay tekrarı, 8 pilot ve 32 füze, bağlantı ve kaynak temizliğini denetler. Chrome'da iki pilotlu maçta füze ve karşı tedbir, isabet, imha, tek puan, yeniden doğuş, azaltılmış hareket, görünüm değiştirme, oyuncu ayrılması ve lobiye dönüş doğrulandı. Dört kalite profili ve art arda maçlar sınandı.
- [Ölçümlerde](M6_PERFORMANCE.md) yük altında 6 ve 8 pilotta sırasıyla 46,0 ve 43,0 FPS görüldü. Isı dalgası alev yüzeyiyle sınırlı. Mevcut kamera dış takip kamerası. Fiziksel telefon, TV ve uzun maç sınanmadı.

## M6.4 · Atmosfer, bulutlar ve aydınlatma

- Atmosfer, bulutlar ve aydınlatma tamamlandı. [Oyun dizininde](../public/screen/games/sky-combat/) `atmosphere.mjs` göğü, ortak bulut hacmini ve HDR yansımasını üretir. `valley.mjs`, `strata.mjs` ve `scene.mjs` irtifa pusunu, güneşi ve gölgeleri uygular. [Kararlar](DECISIONS.md) ve [lisanslar](ASSET_LICENSES.md) güncel. Oyun kuralları ve çarpışma verisi değişmedi.
- `npm test` 15 dosyada geçti. [Atmosfer testi](../tests/sky-atmosphere.test.js) örnek bütçesini, kameralar arası ortak veriyi ve temizliği doğrular. Chrome'da dört profil, 2/4/6/8 pilot, maç etkileşimi, bozuk doku yedeği ve lobiye dönüş sınandı. [Ölçümler](M6_PERFORMANCE.md) son koşuda 55,3–55,5 FPS gösterdi. Önceki GPU dalgalanması ve tek seferlik profil geçişi takılması açıklanamadı.
- Yakın gölge alanı ilk pilota bağlıdır. HDR yansıması sabit, bulut tabanı uçuş tavanının üstündedir. Fiziksel telefon ve uzun süreli maç sınanmadı.

## M6.3 · Mountain Valley

- Mountain Valley tamamlandı. [Oyun dizininde](../public/screen/games/sky-combat/) `terrain.mjs` sırtları, geçitleri, akarsuyu ve adalı gölü üretir. `strata.mjs` eğim ve yüksekliğe göre PBR yüzeylerini karıştırır. `vegetation.mjs` 32.135 çam ve 1.700 taş yerleştirir. `valley.mjs` ve `scene.mjs` görünürlük ve kamera açıklığını yönetir.
- [Karar](DECISIONS.md) gereği çizim ve çarpışma aynı üçgenleri kullanır. Uzak ufukta örnekler seyrekleşir. Uçuş, hasar, sınırlar ve telefon kodu değişmedi. [Lisans kaydı](ASSET_LICENSES.md) ve [kaynaklar](../screen/public/assets/CREDITS.md) güncellendi.
- `npm test` 14 dosyada geçti. [Vadi testi](../tests/sky-valley.test.js) 200 yükseklik kontrolü, 600 kamera hattı, sınır, temas, yeniden doğuş ve kaynak temizliğini kapsar. Chrome'da dört profil, 2/4/6/8 pilot, maç etkileşimleri, bozuk doku yedeği ve beş çıkış doğrulandı.
- [Ölçümler](M6_PERFORMANCE.md) 4–8 pilotta hız kaybı gösterdi. Çamlar yakında düz görünebilir. Temas gölgeleri yaklaşık, taşlar ve ağaçlar dekoratif. Fiziksel telefon ve uzun oturum sınanmadı.

## M6.2 · Uçaklar

- Tamamlandı. [Kırlangıç Mk II](ASSET_LICENSES.md) tek GLB içinde iki ayrıntı düzeyi, paylaşılan PBR haritaları, sekiz hareketli yüzey ve pilot bantları kullanıyor. Mevcut M6.1 yolu ve M2 yedeği korundu. [Kararlar](DECISIONS.md) hazırlıkta dönüşümü ve kozmetik hareketleri açıklar.
- Dosyalar · `tools/import-sky-jet.mjs`, `tools/build-sky-aircraft.mjs`, `kirlangic-mk2.glb` ve [oyun dizinindeki](../public/screen/games/sky-combat/) `aircraft.mjs`, `scene.mjs`, `plumes.mjs`, `effects.mjs`. [Sahne](../tests/sky-scene.test.js) ve [varlık](../tests/sky-assets.test.js) testleri genişletildi.
- `npm test` 13 dosyada geçti. Tekrar üretimde SHA-256 eşleşti. Chrome'da ön, arka, yan, üst ve takip açıları, dönüş, hızlanma, 2/8 pilot, maç efektleri, beş çıkış ve bozuk GLB yedeği doğrulandı. Fiziksel iPhone testi yapılmadı. [Ölçümlerde](M6_PERFORMANCE.md) sekiz pilotta 54,4 FPS görüldü. Uzak model statik, çarpışmalar mevcut oyun kurallarını kullanıyor.

## M6.1 · Varlık altyapısı ek çalışması

- Mevcut M6 sahnesi korunarak [denetim ve başlangıç ölçümleri](M6_1_AUDIT.md) tamamlandı. [Ortak yükleyici](../public/screen/engine/assets.mjs) ve Sky Combat açılışı güncellendi. Kaya dokuları [varlık dizinine](ASSET_LICENSES.md) taşındı. Bu turda M6.2 çalışması yapılmadı.
- Chrome'da 2/4/6/8 pilotun her birinde maç başına yalnız bir GLB ve iki JPEG isteği görüldü. Bozuk dosya, yükleme sırasında iptal ve ikinci açılış, beş maçın kaynak temizliği, kopuş, rövanş, yapay jiroskop ve üç eski oyun geçti. Geçici test verisiyle ayrı BIN dosyalı glTF, Radiance HDR ve WAV okundu. Fiziksel cihaz ve uzun oturum testi açık.

- Node 22.16.0 ile `npm test` 13 dosyada geçti. [Varlık testi](../tests/sky-assets.test.js) önbellek, renk uzayları, ilerleme, iptal ve geç gelen kaynakların tek seferde temizlenmesini denetliyor.

## Önceki M6 çalışma kaydı

- M6.1 · M5 temel ölçümü ve ekran görüntüleri alındı. 2–8 pilotta 0,89–2,57 milyon üçgen görüldü. Öncelik sırası uçak, arazi ve atmosfer, efekt ve kamera, ses, kalite ayarları, karşılaştırmalı doğrulama. Kaya dokuları lisans ve dosya özeti denetiminden geçti.

- M6.2 · Kırlangıç Mk II, hareketli yüzeyler, iki ayrıntı düzeyi, ortak yüzey ve normal haritaları. Model üretimi, sahne testi ve sunucu sözdizimi denetimi geçti.

- M6.3 · Dağ yüzeyleri ortak 16 karo, eğim ve yükseklik karışımı, kaya renk ve normal haritaları, örneklenmiş kayalar ve mesafeye bağlı orman yoğunluğu kullanıyor. Sahne ve Deathmatch testleri geçti. Çarpışma yüksekliği değişmedi.

- M6.4 · Ortak HDR yansıma, yükseklik ve güneşle değişen bulut katmanları, derinliğe bağlı dalgalı su, gölge ayarları. Sahne testi ve Chrome’da iki kamera düzeni geçti. Hacimsel ışın yürütme kullanılmadı.

- M6.5 · Gazla değişen iki motor çıkışı, yoğunlaşma ve kanat izi, aşamalı patlama, sınırlı parçacık havuzu, hız görüş açısı ve kamera zemin denetimi eklendi. Sahne ve Deathmatch testleri geçti.

- M6.6 · Ortak Web Audio miksi, hız ve gaz katmanları, olay sesleri, ses sınırı ve üç yerel ses ayarı eklendi. Chrome ses çözümleyicisi sıfırdan farklı çıkış, ayar kalıcılığı ve maç sonu kapanışı doğruladı. Fiziksel dinleme açık.

- M6.7 · Dört grafik profili, yerel tercihler, beş saniyelik FPS önerisi, yükleme aşamaları ve paylaşımlı kaynak temizliği. Chrome’da 1280×720 ekranda sırasıyla 870×490, 1062×598, 1280×720 ve 1536×864 iç çözünürlük, öneri ve oyun sırasında geçiş doğrulandı.

- M6.8 · [Karşılaştırmalı ölçüm](M6_PERFORMANCE.md), ekran görüntüsü incelemesi ve regresyon testleri tamamlandı. Tarayıcıda 60 FPS doğrulanamadı.

## Önceki M6 doğrulaması

- Node 22.16.0 ile `npm test` 12 dosyada geçti. [Sunum testi](../tests/sky-presentation.test.js) profilleri, değişmeyen arazi yüksekliğini, gölgeleri, bitki yoğunluğunu, parçacık sınırını ve sönmeyi kontrol ediyor. [Sahne testi](../tests/sky-scene.test.js) model, ortak malzeme ve hareketli yüzeyleri kapsıyor. Ayrı bir uygulama derleme komutu yok. GLB üretimi `node tools/build-sky-aircraft.mjs` ile yapıldı.
- Geçici proje kopyasında `npm start`, başsız Chrome, HTTP ekran ve HTTPS sanal telefonlar kullanıldı. Tek kişilik uçuş, 2/4/6/8 kamera, ortak görünüm, kopuş, duraklatılmış oyuna dönüş ve son telefon ayrılınca lobiye geçiş doğrulandı. M4 yapay sensör ve kalibrasyon, M5 kilit, karşı önlem, eleme ve yeniden doğma geçti. Sonuç ve rövanş için yalnız kopyada maç 10 saniyeye indirildi. Üç eski oyun açılıp kapandı.
- M5 ve M6 görüntüleri geri sayımda aynı açıdan karşılaştırıldı. Hızlanma, sekizli görünüm, Düşük ve Ultra profiller ayrıca incelendi. Normal koşulda konsol hatası gözlenmedi. Bozuk JPEG ve GLB yanıtlarında beklenen uyarılarla yedekler ve lobiye dönüş çalıştı.
- Web Audio çözümleyicisinde sinyal, üç ses ayarının saklanması ve maç sonunda bağlam kapanışı doğrulandı. [Ölçüm betiği](../tools/profile-sky.js) Chrome'da kare, CPU ve GPU örnekleri topladı ve zamanlayıcıyı geri yükledi.

## Açık doğrulamalar ve teknik borç

- [Telefon kabul testi](SKY_COMBAT.md) fiziksel iPhone ve Android cihazlarda bekliyor. Gerçek Wi-Fi kaybı, dokunma, titreşim, hoparlör dengesi, uzun oturum belleği ve 60 Hz ekranda kare süreleri henüz doğrulanmadı.
- Dinamik gölge alanı ilk pilotu izler. Uzak yüzeylerde keskin zirveler görülebilir. Bulutlar katmanlı, sesler sentezlenmiş, su yansıması yaklaşık. Önce düşük donanımda ve gerçek televizyonda ölç, ardından çoklu görünüm çizim maliyetini yeniden değerlendir.
- Ortak ekran güvenilir kabul edilir. Maç çevrimiçi rekabet için sunucuda yeniden doğrulanmaz. Genel ağ istek sınırı ve gerçek oyuncularla denge testi açık.
