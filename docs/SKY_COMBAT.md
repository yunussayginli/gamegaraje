# Sky Combat

GameGaraje üzerinden aynı odada **1–8 oyuncunun** telefonlarını kumanda, bilgisayar veya televizyonu ortak ekran olarak kullandığı gerçek zamanlı 3D uçuş oyunu. Tek kişi test uçuşuna girer. İkinci pilotla **Deathmatch** (herkes tek) başlar. Takım karşılaşması ve işbirlikli hayatta kalma sonraki sürümlere aittir.

## Entegrasyon sözleşmesi

[Oturum modülü](../public/screen/games/sky-combat/session.js) mevcut `GG.registerGame` sözleşmesinde `planes3d` kimliğini, `flight` düzenini ve `create(canvas, api, options)` çağrısını kullanır. Eski `planes` bağımsız kalır. Sunucu oda, kimlik ve yetkiyi yönetir. Ekran oturumun ve simülasyonun tek sahibidir. Telefon yalnız girdi yollar ve kişisel geri bildirim alır. [Platform olayları](ARCHITECTURE.md) yeterlidir.

[JSBSim uçuşu](FLIGHT_DYNAMICS.md) her pilot için ayrı bir örnekte çalışır. 3D veya uçuş motoru açılamazsa yalnız M1 kumanda kontrolü çalışır. İlk geçerli HIZ sinyali ilgili satırı günceller ve telefona bir kez bildirim yollar. Kopuşta doğrulama sıfırlanır.

## Ürün hedefleri

- **Mountain Valley.** Karlı zirveler, derin vadiler, ormanlar, açık uçuş alanı, atmosferik saçılma, uzaklık sisi, bulutlar, gökyüzü ışığı ve dinamik gölgeler. Arazi yüksekliği, çarpışmalar ve güvenli başlangıç noktaları aynı dünya verisini kullanır.
- **Görsel kalite.** Askerî havacılık esintili, lisansı doğrulanmış GLTF/GLB uçaklar, PBR malzemeler, hareketli kontrol yüzeyleri, egzoz, art yakıcı, yoğunlaşma izleri, duman ve patlama parçacıkları. Geçici modeller açıkça belgelenir ve sürümden çıkarılır. Kaynaklar [varlık kayıtlarına](../screen/public/assets/CREDITS.md) eklenir.
- **Uçuş ve kontrol.** Çizimden bağımsız yunuslama, yatış, sapma, hızlanma, gaz, kaldırma, sürükleme, yerçekimi, yatışlı dönüş, düşük hızda tutunma kaybı ve hıza bağlı manevra. Yatay telefonda eğim, kalibrasyon, sanal çubuk, gaz sürgüsü, iki eylem düğmesi, karşı önlem, art yakıcı, kamera seçimi, bağlantı göstergesi ve desteklenen cihazlarda titreşim.
- **Karşılaşma.** Kurmaca birincil top ve ikincil füze, hedef seçimi ve kilitlenme, karşı önlem efektleri, oyun içi isabet, hasar, can, elenme, yeniden doğma, puan, süre ve sıralama.
- **Gösterge ve ses.** Hız, irtifa, yön, yapay ufuk, can, silah durumu, radar, hedef, kalan süre ve skor. Motor, rüzgâr, uyarı ve oyun efektleri için uygun yerlerde konumsal ses.

## Kilometre taşları

| Aşama | Ölçülebilir kabul koşulu | Doğrulama |
|---|---|---|
| M1 · Platform | Dört kayıt birlikte görünür. Tek kişi başlatabilir. 1–8 kumanda, doğrulama, duraklatma, yeniden bağlanma ve temiz çıkış çalışır. | `npm test` ve aşağıdaki tarayıcı senaryosu. Üç eski oyunu açıp kapat. |
| M2 · Sahne | Mountain Valley, uçak ve yumuşak takip kamerası yüklenir. Eksik kaynakta lobiye dönülebilir. | 1080p’de 2, 4 ve 8 oyuncu için ortak ve bölünmüş görünümün kare süresini ve yazı okunabilirliğini karşılaştır. Düzeni ölçümden sonra seç. |
| M3 · Uçuş | Aynı girdiler farklı çizim hızlarında tutarlı hareket üretir. İzin reddinde yönlendirme çalışır. | 30/60/120 Hz çizimle sabit adımlı simülasyonu karşılaştır. Gerçek iOS ve Android cihazlarda iki kontrol türünü, kalibrasyonu ve arazi temasını dene. |
| M4 · Çok oyunculu | Tek kimlik tek pilotu yönetir. Geçersiz ve eski girdiler reddedilir. Kopuşta kontrol nötrlenir. | 2/4/6/8 istemci, gecikme, kayıp, dolu oda ve dönüş süresi sınırlarını sına. Enterpolasyonu ve ağ trafiğini ölç. |
| M5 · Deathmatch | Bir karşılaşma baştan sona oynanır. Her eleme bir kez yazılır. Süre sonunda tek sonuç üretilir. | Hasar, yeniden doğma, eşit skor ve bitiş testlerini çalıştır. İki oyuncuyla tekrar maç ve lobiye dönüşü dene. |
| M6 · Görsel ve ses | Geçici model kalmaz. Tüm kaynakların lisans kaydı ve dört kalite düzeyi bulunur. | Düşük, Orta, Yüksek ve Ultra ayarlarında aynı sahneyi karşılaştır. Gölge, efekt, son işleme ve ses geçişlerini denetle. |
| M7 · Arayüz | Her pilot kendi göstergelerini okuyabilir. Tüm eylemler yatay telefondan erişilebilir. | İki farklı ekran boyutunda taşma, kontrast, titreşimsiz kullanım ve sensör izni reddini dene. |
| M8 · Sürüm | Belirtilen donanım ve kaliteyle 1080p’de 60 FPS hedefi ölçülür. Beş maç sonrası kaynak sayısı sürekli artmaz. | 2/4/8 oyuncuda FPS, p95 kare süresi, çizim çağrısı ve GPU kaynaklarını kaydet. LOD, örnekleme ve görüş dışı eleme etkisini ölç. Tüm regresyonları çalıştır. |

## M5 maç kuralları

[Merkezi ayarlar](../public/screen/games/sky-combat/deathmatch.mjs) içindeki `rules` ile süre, eleme sınırı, can, ısınma, yenilenme ve koruma süreleri değiştirilebilir.

- 3 saniyelik geri sayımdan sonra maç 180 saniye sürer. 8 elemeye ulaşılırsa erken biter. En çok eleme, ardından en az kayıp kazanır. Tam eşitlikte sıra paylaşılır. E/K oranı eleme sayısının en az 1 kabul edilen kayıp sayısına bölümüdür.
- Her doğuşta 100 can, 3 füze ve 2 fişek verilir. Koruma 2 saniye sürer. Araziye temas ve sınırı aşma bir kayıp sayılır. 4 saniye sonra uçak güvenli bir konumda tekrar görünür.
- Otomatik hedef ekran yönü ve uzaklığa göre seçilir. **Hedef** seçimi sıradaki rakibe geçirir. Kilit için hedef görüşte kalmalıdır. Fişek savunması kısa sürelidir. Ateş kesilince veya ısı sınıra ulaşınca soğuma başlar.
- Geçici kopuşta pilotun durumu saklanır ve hedef seçimi temizlenir. Kayıt silinirse pilot sıralamadan çıkar. Tek kayıt kalınca maç biter. Hiç oyuncu kalmazsa lobi açılır.

### Uçuş ekranı

Üst ortada maç süresi ve pusula, sol üstte canlı sıralama görünür. Her bölmede lider ve kendi sıran gösterilir. Liderin ekranında ikinci pilot da yer alır. Hız km/sa, irtifa metre cinsindendir. Sağ alttaki radar uçağın yönüne göre döner. Halka seçili rakibi, dış çember menzilin ötesindeki pilotların yönünü gösterir. Kırmızı hedef çerçevesinde uzaktaki rakip bir uçak simgesiyle belirtilir.

## M6 görüntü ve ses

**M6.8 kabul durumu** · Chrome'da görsel denetim, kayıt dinleme, ağ ve oyun testleri yapıldı. [Kabul kaydı](M6_ACCEPTANCE.md) açık cihaz kontrollerini, [performans raporu](M6_PERFORMANCE.md) kare sürelerini gösterir. Fiziksel cihaz kabulü açık.

Ortak ekrandaki **☰ → Görüntü** açılır listesinden seç. Varsayılan **Yüksek**. [Profil](../public/screen/games/sky-combat/quality.mjs) kenar yumuşatma dahil oyun sırasında uygulanır ve tarayıcıda saklanır.

| Profil | Ölçek / azami piksel oranı | Gölge haritası / yarı genişlik | Ağaç yoğunluğu / menzil | Uçak temel mesafesi | Parçacık sınırı |
|---|---|---|---|---|---|
| Düşük | %68 / 1 | Kapalı | %25 / 2800 m | 170 m | 160 |
| Orta | %83 / 1,25 | 512² / 55 m | %55 / 3800 m | 250 m | 320 |
| Yüksek | %100 / 1,5 | 1024² / 85 m | %100 / 4900 m | 380 m | 512 |
| Ultra | %120 / 2 | 2048² / 115 m | %100 / 6300 m | 560 m | 768 |

Üç, beş ve yedi görünümden itibaren 1080p tabanlı çözünürlük tavanı sırasıyla %90, %80 ve %75 olur. Beş veya daha fazla görünümde parçacık ve iz bütçeleri yaklaşık %25 azalır. Menü FPS ve yavaş kare oranını izler. İki ardışık beş saniyelik ölçüm aynı yöndeyse öneri değişir. Profil değişikliği kullanıcıya aittir. **F3** ile [ölçümleri](M6_PERFORMANCE.md) izle.

Bulut hacmi 3090–4114 m arasındadır. Düşükten Ultra'ya ışın başına en fazla 3, 5, 9 ve 16 örnek alınır. 3–4 görünümde üst sınır 7, 5–8 görünümde 5'tir. Rüzgâr ve ışık tüm kameralarda ortaktır. İlk pilotu izleyen yakın gölge haritası Orta'da üç karede bir, Yüksek'te iki karede bir, Ultra'da her karede yenilenir.

| Profil | Uzak arazi eşiği | İz başına nokta | Uçak anizotropisi | Su yansıması | Kenar filtresi |
|---|---|---|---|---|---|
| Düşük | 1800 m | 14 | 1× | Sabit gök rengi | Kapalı |
| Orta | 2600 m | 22 | 2× | Ufuk | %60 |
| Yüksek | 3600 m | 34 | 4× | Ufuk ve ince dalga | %78 |
| Ultra | 5400 m | 48 | 8× | İnce dalga ve bulut | %85 |

Yüksek ve Ultra'da görünüm kenarları hafifçe karartılır. Kaya dokularında anizotropi en fazla 2× olur. Cihazın desteklediği üst sınır geçerlidir.

**Efektler · Az** görüş açısını 59°'de tutar, kamera sarsıntısını ve ufuk yatışını kapatır. İzler, alevler ve patlamalar hafifler. Tercih yoksa sistemin azaltılmış hareket ayarı kullanılır. **V** ilk pilotun takip kamerası ile bölünmüş ekran arasında geçiş yapar. Kokpit görünümü yoktur.

İrtifa ve hız arttıkça motorlarda yoğunlaşma izi, sert dönüşlerde kanat uçlarında buhar belirir. Gövde %40 veya altına düştüğünde egzoz izi kararır. Altın nişangâh isabeti doğrular. **F3** sayacı görünür havuz öğeleriyle birlikte en fazla 32 etkin füzeyi sayar. Egzoz ve iz şeritleri ayrı çizilir.

### Ortak ekran sesi

İlk maçta ortak ekranda **☰ → Sesi aç** düğmesine bas. **Genel**, **Motor**, **Efekt** ve **Sesi kapat** tercihleri bu tarayıcıda saklanır. Ses açık bırakıldıysa sonraki maçta ekranın ilk tuş veya dokunma hareketiyle etkinleşir. Telefonun oyunu başlatması tek başına sesi açmaz. Müzik ve kumandada oyun sesi yoktur.

Bölünmüş ekranda canlı uçaklar tek motor sesi oluşturur. Tek kamerada izlenen uçağın motoru ve uyarıları duyulur, uzaktaki olaylar hafifler. Geri sayım, kilit, gelen füze, kritik hasar ve yeniden doğuşun ayrı işaretleri vardır. Sonuç ezgisi tek kamerada izlenen pilotun sonucunu, bölünmüş ekranda galibiyeti veya beraberliği bildirir.

### Uçak ve vadi

[Kırlangıç Mk II](ASSET_LICENSES.md) yaklaşık 11,7 m açıklığa ve 17,72 m uzunluğa sahiptir. Kanatçıklar ve dümenler uçuş yardımcısının JSBSim'e gönderdiği yüzey komutlarını izler. Flaplar hızla hareket eder. Kanat ve kuyruk bantları pilot rengini taşır. Uzakta tek çizimlik sabit modele ve mevcut ekran göstergelerine geçilir. Ayrıntı eşiği tek kamerada temel mesafenin %60'ı, 2–4 kamerada %43'ü, 5–8 kamerada %32'sidir. Alt sınır 75 metredir.

Mountain Valley'de başlangıç bölgesinden batıya uçunca akarsu adalı göle açılır. Kuzeydeki ikiz zirveler ve orman geçitleri yön bulmayı kolaylaştırır. Sınır yarıçapı 6700 m, tavan 2800 m. Su seviyesi 0 m. [Arazi testi](../tests/sky-valley.test.js) karo kenarlarını, kamerayı ve yeniden doğuşları denetler.

Ana model yüklenemezse M2 modeli kullanılır. Kaya dokuları açılamazsa arazi kendi renk ve detay haritasını korur. İki GLB de açılamazsa kumanda kontrolüne dönülür.

## Telefonda kabul testi

1. `npm start` ile sunucuyu başlat. Ekranda `http://localhost:3000` adresini aç.
2. QR ile tek telefon bağla. Sky Combat’ı seçip başlat. Uçuş tam ekranda açılmalı.
3. Joystick’i yukarı sürükleyerek tırman, sağa veya sola yatırarak dön. Gazı değiştir ve **HIZ** tuşuna bas. Hız ve irtifayı pilot kartından izle. Hızlı makas için tam sağdan tam sola geç. 252 km/sa üzerinde açık alanda **Sol tono** ve **Sağ tono** düğmelerini ayrı ayrı dene. [Manevra ölçümleri](FLIGHT_DYNAMICS.md#keskin-dönüş-ve-tono--21-aralık-2026) uçuş koşullarını verir.
4. Aynı telefonda **Jiroskop** seç. Telefonu rahat tutup **Ortala** ile merkezi ayarla. Ekranı iki yatay yönde de dene. İzin reddinde veya 1,5 saniye geçerli veri gelmediğinde joystick açılmalı.
5. Açık alanda gazı kesip yatışlı tırmanış dene. Hız düşünce yardımcının yatış talebini azaltmasını izle. Tutunma uyarısı yüksek hücum açısında çıkar. Kumandayı ortalayıp gaz ver. Tek kişilik uçuşta temastan sonra güvenli rotaya dönmeyi bekle.
6. Uçuş sırasında ikinci telefonu bağla. Her numara ve renk bir kamerayla eşleşmeli. Zıt yönlere dönüp ayrı gaz ver. **V** ile ilk pilotun kamerası ve kişisel görünümler arasında geçiş yap. **F3** ile ölçümleri aç.
7. Sağ üstteki **☰** menüsünden **Sesi aç** ve gerekirse **Efektler · Az** seç. Geri sayım ve koruma bitince **ATEŞ** tuşunu basılı tut. Isıyı, isabeti, can kaybını, eleme puanını ve yeniden doğuşu kontrol et. Uygulama değiştirildiğinde ateş kesilmeli.
8. **Hedef** ile seçim yap. **KİLİTLİ** göstergesinde **Füze** düğmesine dokun. Karşı telefonda uyarıyı ve **Fişek** ile korunmayı doğrula. Sayaçları ve mühimmatın yenilenmesini izle.
9. Bir telefonu yenileyip 10 saniye içinde aynı tarayıcıdan tekrar katıl. Oda sahibinde ⏸ tuşunu 0,6 saniye basılı tut. Duraklatılmışken diğer telefonu yeniden bağla. Tek uçakla aynı puandan devam etmeli.
10. Süre veya skor sınırına ulaş. Sıralamayı iki telefondan karşılaştır. **Tekrar oyna** ile sıfır skor ve tam canı, ardından **Menüye dön** ile lobiye çıkışı doğrula.

Model yüklenemez veya WebGL 2 çalışmazsa kumanda testi ve lobiye dönüş kullanılabilir kalmalıdır.

### iPhone / Safari ve Android / Chrome kabulü

- Dikey yön kilidini kapat. QR bağlantısını Safari’de HTTPS üzerinden aç. Hareket ve yön iznini ver. **Jiroskop** seç ve iki ters çevirme seçeneğini kapat.
- Telefonu yatay, rahat uçuş konumunda sabit tutup **Ortala**’ya dokun. Sağ kenarı indirince sağa, sol kenarı indirince sola yatmalı. Üst kenarı ileri eğince burun inmeli, geri çekince kalkmalı. Merkeze dönünce yön komutu sıfırlanmalı.
- Diğer yatay yöne çevirip kısa süre sabit tut. Uçak aniden yön değiştirmemeli. Dört hareketi tekrarla.
- Ters çevirme seçeneklerini tek tek aç. Yalnız seçilen eksen dönmeli ve merkez değişmemeli. Sayfayı yenileyip tercihleri kontrol et. Sonunda ayarları eski haline getir ve joystick’i dene.
- Android Chrome'da aynı yatay yön, eksen ve merkez kontrollerini yinele. İzin istemeyen cihazlarda doğrudan sensör verisini, izin reddinde veya sensör yokluğunda joystick ve gazın birlikte çalışmasını dene.
- İki cihazı aynı odaya bağla. Birinde gaz ve joystick, diğerinde jiroskop kullan. Ekran kilidi ve yeniden bağlantı sonrası puan, pilot ve kalibrasyonu kontrol et. TV'de 8 bölmenin okunabilirliğini ve yoğun çatışmada uyarıların duyulmasını değerlendir. Cihazı, işletim sistemi ve tarayıcı sürümünü, yönü ve sonucu kaydet.
