# 3D entegrasyonu için kararlar ve öneriler

**31 Aralık 2026 · FDM.0**

- Kaynaktan derlenen [deney](FLIGHT_DYNAMICS.md#fdm0--kaynaktan-wasm-deneyi) ayrı bir yerel sunucuda çalışır. Sabit sürüm Windows referansıyla karşılaştırılabildi. Mevcut Swift paketi ve üretim rotaları korundu.
- Sabit özellik listesi ve açık nesne ömrü için sınırlı Embind köprüsü seçildi. Tek Worker bütün örnekleri sırayla ilerletir. Her yürütücünün kendi integratörü ve kumandası vardır. Ortak MEMFS, XML indirmelerini ve modül yüklemesini tekrarlamaz. Bu ölçüm oyun mimarisini değiştirmek için kullanılmadı.

**21 Aralık 2026 · Sky Combat uçuş motoru**

- [JSBSim](FLIGHT_DYNAMICS.md) uçuşu tüm modlarda tek başına ilerletir. Sabit adım, maç saati ve yetki ortak ekranda kalır. Sunucuya ikinci bir fizik döngüsü ve yeni ağ mesajı eklenmedi. İzole deneme Worker kullanır. Sekiz uçakta ölçülen tarayıcı adımı iletişim ve sıra gecikmesinden küçük olduğu için maçta hasar ve hedefleme aynı adımın sonucunu doğrudan okur.
- Her pilotun ayrı yürütücüsü vardır. Tek WASM modülü ve uçak tanımı paylaşılır. Doğuşta yürütücüyü yenilemek itki, açısal hız ve çok adımlı integratör geçmişini temizler. Geçici kopuşta örnek korunur. Kalıcı çıkışta serbest bırakılır.
- Genel spor uçağı verisinden kurmaca bir model kuruldu. Yardımcı, hız ve hücum açısına göre yüzey komutlarını sınırlar. Sınır ve arazi sorguları oyun katmanında kalır. Motor açılamazsa oturum mevcut kumanda kontrolüne döner.

**20 Aralık 2026 · M6.8 gösterge eşzamanlaması**

- Uçak görünürlüğü değiştiğinde skor, uyarı ve canı aynı karede yenile. Ekran ile telefonun normal 10 Hz güncelleme döngüsünü koru. Lobi katılım bildirimini oyun başlarken kaldır, oyun içi bağlantı uyarılarını koru.
- [Canlı maç ölçümleri](M6_PERFORMANCE.md) ile sabit kamera iş yüklerini ayrı raporla. Farklı Chrome sürümlerindeki kısa koşular tek başına hız kaybının nedenini belirlemez.

**20 Aralık 2026 · M6.7 grafik profilleri**

- [GPU ölçümlerinde](M6_PERFORMANCE.md) arazi ve MSAA öne çıktı. [Arazi](../public/screen/games/sky-combat/terrain.mjs) ortak köşe tamponunda iki indeks aralığı kullanır. Uzak karoların içi seyreltilir, sınırın her köşesi korunur. Her pilotun altı ve yatayda 150 m yakınındaki karolar tüm görünümlerde tam ayrıntıda kalır. Çarpışma daima özgün yüzeyi kullanır.
- Sahne dönüşümleri kare başına bir kez güncellenir. Görünürlük, uzaklık ve sis kameraya göre hesaplanır. [Kenar filtresi](../public/screen/engine/edges.mjs) MSAA'nın yerini aldı. ACES ve sRGB sonrasında tek kare kopyasını kullanır. Örnekleme komşu bölmeye geçmez. Profil düşürüldüğünde veya tuval boyutu değiştiğinde gereksiz doku bırakılır.
- Otomatik profil geçişi yok. Saniyedeki kare sayısı ve 28,6 ms'yi aşan kare oranı birlikte değerlendirilir. Kısa takılmaların öneriyi sürekli değiştirmemesi için iki ölçümün uyuşması beklenir.

**17 Aralık 2026 · M6.6 ortak ekran sesi**

- [Ses yönetimi](../public/screen/games/sky-combat/audio.mjs) her karede M5 olaylarını tür başına en yakın kaynakta birleştirir. Motor parametreleri en fazla 20 Hz'de güncellenir. Gaz ve hız ortalaması ile art yakıcı ve hasarlı uçak oranları aynı miksi besler. Kamera veya pilot başına ses bağlamı açılmaz.
- [Mikser](../public/screen/games/sky-combat/mixer.mjs) beş sentez ve iki kayıt katmanına ek olarak en çok 12 eşzamanlı olay sesi kullanır. Sıradan efektler ilk altı kanalı kullanabilir. Füze, kilit, uyarı ve sonuçlar için pay ayrılır. Önemli işaretlerde motor kısa süre kısılır, ortak çıkış dinamik aralık sıkıştırıcısından geçer.
- [Dört kayıt](ASSET_LICENSES.md#m66-ses) yalnız ses açıldığında M6.1 önbelleğinden çözülür. Eksik veya desteklenmeyen Ogg için sentez sürer. Lobiye çıkış bağlamı kapatır. Normal maç bitiminde motorlar 220 ms içinde durur, sonuç ezgisi için en fazla 940 ms sonra bağlam kapatılır. Yeni miks eski ezgiyi keser.

**17 Aralık 2026 · M6.5 efektler ve kamera**

- [Efektler](../public/screen/games/sky-combat/effects.mjs) M5 olaylarını doğrudan alır. Füze teması çizime kadar bekler. Aynı pilot imha edilmişse o yaşam için tek patlama ve tek imha sesi çıkar. Bağlantı, yaşam ve uçuş sıfırlama bilgisi eski izlerin yeni uçağa taşınmasını önler.
- [Parçacıklar](../public/screen/games/sky-combat/particles.mjs) ve [izler](../public/screen/games/sky-combat/trails.mjs) karede bir kez hazırlanır. 64 halka tamponda en fazla 48'er nokta saklanır. Kameraya yönelme ve uzaklıkla sadeleşme GPU'da yapılır. Isı dalgası yalnız egzozun yüzeyini oynatır. Ek ışık veya ekran kopyası gerekmez.
- [Takip kamerası](../public/screen/games/sky-combat/chase.mjs) yönü yumuşatır, konumu doğrudan uçağa bağlar. Böylece hız arttığında uçak uzaklaşmaz. Yeniden doğuşta yeni konuma geçer ve takip mesafesini kısaltır. Zemin denetimi sarsıntıdan sonra uygulanır.

**13 Aralık 2026 · M6.4 atmosfer ve aydınlatma**

- [Atmosfer](../public/screen/games/sky-combat/atmosphere.mjs) tek güneş yönü, irtifaya bağlı ufuk ve Rayleigh ile ileri saçılma yaklaşımı kullanır. Arazi, su, bitkiler ve uçakta uzaklık sisi ile bulut gölgesi doğrusal renk uzayında uygulanır.
- Düz katmanlar yukarı yaklaşınca gerildi. Kameraya dönen kartların sıralama ve açı sorunlarından kaçınmak için periyodik 256×256×16 RG8 hacim seçildi. Yoğunluk ve güneş geçirgenliği maç başında hesaplanır. Yaklaşık 2 MiB hacim ile 256² gölge alanı ortaktır. Her kamerada yalnız görünen gökyüzü boyunca kısa ışın örneklemesi yapılır. Ufka doğru örnek aralığı sıkışır. Üstte ince bir katman bulunur. Dinamik hava simülasyonu yoktur.
- [Sabit HDRI adayı](ASSET_LICENSES.md) yerine aynı gökyüzünden 256×128 doğrusal yarım duyarlıklı panorama üretildi. PMREM yansımaları maç boyunca sabittir. Güneş ve yarımküre ışığı göreli şiddetlerle dengelendi. Yakın alan PCF gölgesinde süzme yarıçapı ve normal kaydırması haritanın metre başına çözünürlüğüne bağlıdır. Arazi uçak gölgesini alır. Uzak yamaçlar M6.3 gölgelemesini korur.
- Mevcut ACES, 1,07 pozlama, sRGB çıkışı ve bağlam düzeyinde MSAA korundu. Renk dengesi ışıklarla ayarlandı. Kar ve gösterge kontrastını korumak için parlama ve ek renk filtresi kullanılmadı. Model AO ve arazi temas dokusu kullanıldığından ek ekran alanı AO geçişi yok. Komşu görünümün piksellerini okuyan bir filtre eklenmedi.

**13 Aralık 2026 · M6.3 Mountain Valley**

[USGS SRTM 1 Arc-Second Global](https://www.usgs.gov/centers/eros/science/usgs-eros-archive-digital-elevation-shuttle-radar-topography-mission-srtm-1) yaklaşık 30 m aralıklı açık bir yükseklik kaynağıdır. Doğuş koridorunu ve otomatik rotayı korumak için [sabit tohumlu sırtlar ve aşınma olukları](../public/screen/games/sky-combat/terrain.mjs) seçildi. Harita indirilmez. Yatayda ±7 km içinde adım 50 m, sonrasında ±14 km'ye kadar kademeli artar. Kamera konumuna göre üçgen değiştirmek dikiş ve yükseklik farkı yaratabileceğinden 25 karonun sınırları sabit, görünürlük denetimi kamera başınadır.

Çarpışma örneği çizilen karonun köşegenini izler. Takip kamerası zeminden yukarıdaki pilot ile göz arasındaki hücre ve köşegen geçişlerinde su dahil 3 m açıklık arar. Ağaç ve taşlar görseldir. Çapraz çam siluetleri ve taşlar ortak geometriyle örneklenir. Uzaklıkla grup başına örnek sayısı azalır. Tek kanallı 2048² temas dokusu yaklaşık gölge verir.

**13 Aralık 2026 · M6.2 uçak seçimi**

[Tevy modeli](ASSET_LICENSES.md) ayrı menteşe eksenleri, PBR dokuları ve uyumlu uzak modeliyle seçildi. Sıkıştırma çözücüleri hazırlık aracında kalır. Aynı yerel dosya yolu M6.1 yükleyicisini ve sunucu izin listesini korur. Yalnız pilot boyası ve motor ışığı malzemeleri uçak başına özeldir. Camda ek sahne çizimini önlemek için yarı saydam malzeme kullanılır. Görsel merkez, kamera ve efekt noktaları GLB'den gelir. Çarpışma ve uçuş hesapları bu modele bağlı değildir.

**13 Aralık 2026 · M6.1 varlık yönetimi**

- [Önbellek](../public/screen/engine/assets.mjs) bir maç boyunca aynı tür ve normalleştirilmiş URL için bekleyen işlemi paylaşır. Renk ve veri dokuları aynı piksel kaynağını kullanabilir. Maçlar arasında GPU nesnesi tutulmaz. Ses bağlamı ve çalma düğümlerini ses sistemi yönetir.
- Dosya grubunun ilerlemesi tamamlanan mantıksal varlık sayısıdır. Yedek yüklemesi de aynı işin parçasıdır. İptalden sonra yedek başlatılmaz. Kaynaklar yalnız yerel izin listesinden sunulur. HDR çözümleyicisi ilk HDR isteğinde yüklenir.
- [Ölçülen](M6_1_AUDIT.md) 382.888 baytlık GLB için Meshopt (geometri ve tamponlar) veya Draco (geometri) çözücüsü eklenmedi. KTX2/Basis doku belleğini azaltabilir ancak ek dönüştürücü ve çözme maliyeti getirir. Sıkıştırılmış karşılaştırma dosyası yok. Daha büyük içerikte ilk açılış, çözme süresi ve GPU belleği birlikte ölçülmeden bu uzantıları zorunlu kılma.

**13 Aralık 2026 · M6 kararları**

- [Özgün GLB](../tools/build-sky-aircraft.mjs) için ortak panel haritaları yüklemede üretiliyor. İki 1K kaya dokusu yerel JPEG olarak tutuldu.
- Arazi karoları aynı köşe ve normal tamponlarını paylaşır. Uzakta malzeme ayrıntısı ve bitki sayısı azalır. Çarpışma yüzeyinden sapmayı önlemek için arazi üçgenleri sabit kalır. Uçaklarda iki geometri düzeyi kullanılır.
- Katmanlı bulutlar, ortak HDR yansıma haritası, tek yakın gölge alanı ve suyun gökyüzü yansıması kamera başına yeniden sahne çizme maliyetini sınırlar. ACES, bağlam düzeyinde MSAA ve bölge içi hafif karartma kullanılır. Tam ekran bulanıklık, parlama ve hacimsel ışın yürütme eklenmedi.
- Ortak ses çıkışında bir motor karışımı, olay başına tekrar aralığı ve uyarılar için ayrılmış kapasite var. Grafik önerisi oyuncunun seçimini değiştirmez. [Ölçümler](M6_PERFORMANCE.md) tarayıcının kare zamanlamasıyla GPU yükünü ayrı gösterir.

**13 Aralık 2026 · M5 kararları**

- Uçuş ve maç kuralları aynı sabit adımda ilerler. Aynı adımın isabetleri birlikte toplanır. Katılım sırası karşılıklı elemeyi veya beraberliği engellemez. Can ve skor yalnız ortak ekranda değişir.
- Oda sürümü maç geçişlerini, doğuş numarası ise aynı maçtaki eski kumanda girdilerini ayırır. Telefonda basılı durum tutularak bağlantı kesilince otomatik ateşin sürmesi önlenir.
- Görsel efektler ve ses oyun kurallarından bağımsızdır. Sınırlı nesne havuzları ve yerel Web Audio sentezi ek indirme gerektirmez. Tarayıcı ses izni için ekran kullanıcısı sesi açar.

**13 Aralık 2026 · M4 kararları**

- Ortak ekran tek uçuş simülasyonunu çalıştırır. Telefonlara dünya kopyası göndermek bu düzende ek gecikme ve eşitleme maliyeti getirir. Sunucu üyeliği, girdi sahibini ve geçerli oturumu doğrular. Uçuş için her pilottan yalnız güncel komutu iletir. Duraklatma ve oda değişiklikleri güvenilir kanalda kalır.
- Tek kişilik test korunur. Birden çok pilotta kişisel kameralar varsayılandır. Ayrı yönlere uçarken her pilot kendi uçağını takip edebilir. Kamera sayısı arttıkça çizim çözünürlüğü ve ağaç sayısı azalır. HUD ekran çözünürlüğünde kalır.
- Yatış ve yunuslama cihaz markasından bağımsız olarak [cihaz yönü](https://www.w3.org/TR/orientation-event/) ve [ekran açısı](https://www.w3.org/TR/screen-orientation/) ile hesaplanır. Önce merkeze göre fark alınır. Ters çevirme tercihi bu farkın işaretini değiştirir ve yeniden kalibrasyon gerektirmez.

**13 Aralık 2026 · M2 kararı.** Mevcut ekran girişini koruyarak Three.js ve tarayıcı ES modülleri kullanıldı. Vite geçişi ve fizik motoru bu aşamada gerekli görülmedi. Aşağıdaki [Faz 3](faz-03-3d-altyapi/README.md) ve [Faz 5](faz-05-ucak-3d/README.md) tasarım önerilerinin kalanı değerlendirme aşamasındadır.

## 1. Ekranı aşamalı genişlet

- **Platform** · `screen/src/platform/` oda, menü, sonuç ve oyun yükleme akışını yönetir. Sunucu üyelik ve yetkiyi, ekran simülasyonu yönetmeye devam eder. Tek ortak ekranda her kareyi ağdan taşımanın faydası yok. İnternet üzerinden birden çok ekran hedeflenirse bu güven modeli yeniden değerlendirilir.
- **Motor** · `screen/src/engine/` tek çizici, görünüm düzeni, saat, varlık önbelleği, kalite, ses ve isteğe bağlı fizik sağlar. Oyunlar bu hizmetlere `api.engine` üzerinden erişir. Motor Socket.IO veya belirli bir oyunun kurallarını bilmez.
- **Oyun** · `screen/src/games/<id>/` içinde kayıt, girdi eşleme, tarayıcıdan bağımsız simülasyon, sahne, kamera davranışı ve HUD bulunur. Mevcut `create(canvas, api, options)` imzası korunur. Taslaktaki tek argümanlı `create(api)` eski oyunları kırar. Yeni kayıtlara isteğe bağlı `splitScreen`, `assets` ve `preload(api)` eklenir.

**Paketleme önerisi** ekran için Vite ve saf JS modülleri. [Dinamik içe aktarma](https://vite.dev/guide/features.html) oyun kodunun seçildiğinde yüklenmesine imkân verir. Doğrudan tarayıcı modülleri daha az araç gerektirir, ancak paket yolları ve dağıtım çıktısı elle yönetilir. Telefonda derleme adımı gerekmez. Geliştirmede Vite, API ve Socket.IO WebSocket trafiğini Node’a iletsin. Üretimde `screen/dist` rotası eski statik ekranla çakışmadan sunulsun. Eski giriş doğrulama boyunca erişilebilir kalsın.

## 2. Tek dünya, birden çok kamera

[Three.js WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html) görünüm ve kırpma alanlarını yönetebildiği için mevcut oyun döngülerine kademeli eklenebilir. Ham WebGL seçeneği sahne, malzeme ve model yükleyici bakımını projeye bırakır. Lobi `#game` üzerinde zaten 2D bağlam açıyor. [Canvas bağlamı kısıtı](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/getContext) nedeniyle ayrı bir WebGL tuvali kullan. WebGL kullanılamazsa 2D menü çalışsın ve 3D seçeneğinde neden gösterilsin.

- Tek 3D döngüsünde birikmiş zamanı sınırlayıp simülasyonu 1/60 saniyelik adımlarla çalıştır. Görüntüyü iki durum arasında yumuşat. Bir dünya güncellemesini tüm kameralara çiz. Her görünüm için `setViewport`, `setScissor`, kamera oranı ve HUD sınırlarını güncelle.
- Gerçekçi görünüm için önce PBR, HDRI, gölgeler ve AgX/ACES ton eşleme. Düşük, Orta, Yüksek, Ultra ve otomatik kalite için piksel oranı ve gölge bütçesi belirle. `postprocessing`, AO ve bloom ancak çoklu görünüm maliyeti ölçüldükten sonra eklensin.
- `engine.assets` lisanslı dosyaları `screen/public/assets/` kaynağından tekilleştirerek yüklesin. Zorunlu yükleme tamamlanmadan maç başlatma. İptal veya hatada geç gelen yüklemeleri yok sayıp lobiye dön. `destroy()` oturuma ait döngü, dinleyici, ses, fizik ve GPU kaynaklarını bıraksın. Paylaşılan varlıkları son kullanıcı bırakınca temizle.

## 3. Fizik gereksinimini oyun belirlesin

Sky Combat'ın ilk arcade hareketi kaldırıldı. [Rapier 3D](https://rapier.rs/docs/user_guides/javascript/getting_started_js/) karmaşık temaslar ve katı cisimler gerektiren diğer oyunlar için aday. Ortak bir bağımlılık eklemeden önce aynı sahnede yükleme süresini, simülasyon adım maliyetini ve çarpışma tutarlılığını karşılaştır.

## 4. Sky Combat oturumu

- Faz 5’teki `planes3d` kimliğini Sky Combat adıyla kullan. `planes` kaydını koru. Mevcut `flight` alanlarını kullan. Sensörsüz yönlendirme için `gamepad` çubuğunun işaretçi ve ölü bölge hesabını ortaklaştırıp `x/y` değerlerini kalibre edilmiş `roll/pitch` aralığına eşle.
- M3’te bağımsız uçaklar birbirlerinin görüşünden çıkabildiği için kişisel kameralar varsayılandır. [M2 ölçümlerine](PROGRESS.md) göre çoklu kamera maliyeti yüksektir. Ekrandan ilk pilotun tek kamerasına geçiş korunur.
- Sürekli girdide son geçerli örneği kullan. Kopukken gönderme, düzenli tazeleme ve süre aşımında nötre dönme uygula. Tek seferlik menü işlemlerini ayrı tut. Sonuçları yalnız bir kez `api.finished` ile yayınla.
