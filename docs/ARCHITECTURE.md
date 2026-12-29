# GameGaraje’nin çalışan mimarisi

## Çalıştırma

[package.json](../package.json) ve [server.js](../server.js) tek bir Node.js/CommonJS uygulaması tanımlar. Express 5, Socket.IO 4, `qrcode`, `selfsigned` ve ekran için `three` çalışma bağımlılıklarıdır. `socket.io-client` geliştirme bağımlılığıdır.

| İş | Mevcut komut veya adres |
|---|---|
| İlk kurulum | Kilit dosyasıyla `npm ci` veya README’deki `npm install`. [baslat.bat](../baslat.bat) gerektiğinde kurulum da yapar. |
| Geliştirme ve çalıştırma | `npm start` → `node server.js`. Ayrı `dev`, `build` veya `lint` betiği yok. |
| Test | `npm test` → [tests/run.js](../tests/run.js). `tests/` altında `sim-*.js` ve `*.test.js` dosyalarını ayrı Node süreçlerinde sırayla çalıştırır. Tekil örnek `node tests/sensors.test.js`. |
| Ekran | `http://localhost:3000/` → `/screen/`. Lobi QR görselini `/api/qr/:code` üzerinden alır. `/api/info` yerel IP ve portları döndürür. |
| Telefon | Aynı ağda `https://<LAN-IP>:3443/controller/?room=<KOD>`. Sensör tanısı için `/controller/debug.html`. |

Express iki portta da `public/` dizinini statik olarak sunar. Portları `HTTP_PORT` ve `HTTPS_PORT` belirler. Sunucu seçtiği LAN IP’si için kendinden imzalı sertifikayı `certs/` altında üretir veya yeniden kullanır. İki istemci de WebSocket taşıması kullanır.

Ekranda `api.engine.load()` çağrısı [WebGL modülünü](../public/screen/engine/webgl.mjs) gerektiğinde yükler. HTML import map ve sınırlı Express rotaları, Three.js 0.180.0 modüllerini ve [onaylı varlıkları](../screen/public/assets/CREDITS.md) yerelden sunar. Motor oturum başına bir 3D tuval, tek çizici ve [varlık önbelleği](ASSETS.md) sağlar. Kapanışta bekleyen indirmeleri iptal eder, görüntü tamponlarını ve WebGL kaynaklarını bırakır. 2D lobi ve diğer oyunlar kendi tuvalini kullanır.

[Sky Combat sahnesi](../public/screen/games/sky-combat/scene.mjs) uçakları, gökyüzünü, parçacıkları ve ses miksini kare başına bir kez günceller. Her kamerada görünür bölgeyi ve orman yoğunluğunu belirler. Çizici her bölgeyi aynı dünya üzerinde ayrı viewport ve scissor ile çizer. Göstergeler ve kenar gölgelemesi ilgili kameranın HTML bölgesinde kalır.

## Oda ve mesaj akışı

Tek Socket.IO örneği HTTP ve HTTPS sunucularına bağlıdır. Süreç içi `rooms` haritası üyelikleri ve ekranın bildirdiği fazı, oyunu ve düzeni tutar. **Maç simülasyonu, skor, menü seçimi ve duraklatma ortak ekrandadır.** Telefonlar dünya durumunu simüle etmez.

| Yön | Olaylar ve davranış |
|---|---|
| Ekran → sunucu | `screen:create` oda kodu, LAN IP’si, katılım URL’si ve sunucu saatini döndürür. `screen:state` → telefonlara `room:state` ile `state, game, layout, paused, epoch` gider. |
| Telefon → sunucu | `controller:join` kod, ad ve varsa token alır. Yanıtta oyuncu, token ve oda durumu gelir. Telefon adı ve oda bazlı tokenı localStorage’da saklar. |
| Sunucu → üyeler | `room:players` herkese, `player:you` ilgili telefona, `player:joined`, `player:left`, `player:removed` ekrana gider. İlk bağlı oyuncu oda sahibi olur. Ayrılınca yetki sıradaki bağlı oyuncuya geçer. |
| Telefon → sunucu → ekran | `input` sürekli eksen ve düğme durumudur. Sunucu ekrana, Sky Combat kumandası da sunucuya `volatile.emit` kullanır. `action` menü, duraklatma ve düğme geçişleri için normal iletilir. `gg:ping` iki saniyede bir telefon–sunucu RTT’sini ölçer. |
| Ekran → sunucu → telefon | `screen:toPlayer` ve `screen:broadcast` üzerinden `menu:list`, `hud:update`, `vibrate`, `game:paused`, `game:results`. Eski `race:info` dinleyicisi de mevcut. |

Oda en fazla sekiz kayıt tutar. Aynı bağlantının tekrar katılımı yeni pilot üretmez. Aynı token ile başka bağlantı gelirse yetki aktarılır. Kopan telefonun yeri en çok 10 saniye tutulur. Sekiz kayıt varsa yeni oyuncu kopuk bir kaydın yerini alabilir. Kayıt durduğu sürece aynı token ile kimlik ve uçuş korunur. Sky Combat son kayıt silinince lobiye döner. Ekran kopunca `room:closed` gönderilir ve oda silinir. Ekran geri geldiğinde yeni oda açar.

Her faz ve duraklatma değişiminde sunucu `epoch` değerini artırır. Ekran `room:epoch` alır. Telefon aynı değeri katılım yanıtı, `room:state` veya `game:paused` ile öğrenir ve `action` ile geri yollar. Sky Combat girdisi ayrıca `epoch`, bağlantı içi sıra `q` ve sunucu saatine göre milisaniye `t` taşır. Katılım ve `gg:ping` yanıtları saat farkını tahmin etmekte kullanılır.

## Oyun ve kumanda sözleşmesi

[Ekran HTML’i](../public/screen/index.html) önce [registry.js](../public/screen/games/registry.js), ardından oyunları ve [screen.js](../public/screen/screen.js) dosyasını yükler. `GG.registerGame(def)` aynı kimlikteki kaydı değiştirir. Menü kartları tanımdaki ad, açıklama, oyuncu aralığı ve isteğe bağlı `drawThumbnail` ile oluşur.

1. `lobby` aşamasında oda sahibi seçim yapar. `flow.startGame` bağlı sayısını denetler, `def.create(canvas, api, options)` çağırır, `playing` ve `def.controller` yayınlar, oyuncuları `addPlayer` ile ekleyip `start()` çağırır.
2. 2D oyunlar kendi Canvas çizimini ve `requestAnimationFrame` döngüsünü yönetir. Değişken zaman adımı en çok 50 ms’dir. `onInput` ve varsa `onAction` girdiyi işler. Geç katılım ve dönüş `addPlayer`, kopuş `setConnected(id, false)`, süre sonu `removePlayer` yolunu izler.
3. Duraklatma `playing` içinde ayrı bayraktır. `pause/resume` sırasında girdi akışı durdurulur. `api.sendTo`, `broadcast` ve `setControllerHud` geri bildirim sağlar. `api.finished(results)` oyunu `destroy()` ile kapatıp `results` ve `menu` düzenine geçirir. Tekrar oynama yeni örnek yaratır. Lobiye dönüş de etkin oyunu kapatır.

| Kayıt (aksi belirtilmedikçe 1–8) | Telefon | Kaynakta gözlenen kapsam |
|---|---|---|
| [Araba Yarışı](../public/screen/games/racing.js) · `racing` | `drive` | Eğim veya dokunmatik yön, gaz, fren, tur ve süre sonuçları |
| [Hızlı Parmak](../public/screen/games/demo-tap.js) · `demo-tap` | `gamepad` | A düğmesiyle puan, HUD etiketi ve sıralama. Analog eksenleri kullanmaz. |
| [Uçak Savaşı](../public/screen/games/planes/planes.js) · `planes` | `flight` | 2D dünya, hareket ve çizim var. Bot, güçlendirme ve çatışma güncellemeleri eksik. Maç sonu `api.finished` çağrısı yok. |
| [Sky Combat](SKY_COMBAT.md) · `planes3d` | `flight:planes3d` | [Uçuş](../public/screen/games/sky-combat/flight.mjs) ve [Deathmatch](../public/screen/games/sky-combat/deathmatch.mjs) ekranda aynı 60 Hz saati kullanır. Kameralar iki fizik durumu arasında çizim yapar. |
| [Bomba Paslama](../public/screen/games/bomb-arena/session.js) · `bomb-pass` | `gamepad` | 2–8 oyuncu (YZ yok), 3D haritada temasla bomba paslama, süre sonunda eleme, son 1 kişi kalana kadar devam. |
| [Bomba Yakartop](../public/screen/games/bomb-arena/session.js) · `bomb-dodge` | `gamepad` | 2–8 oyuncu (YZ yok), 3D haritada nişan alıp fırlatma, çarpılan yeni ebe olur; ıskalanırsa topa koşup alma veya B tuşuyla 2 sn geri çağırma, son 1 kişi kalana kadar eleme. |

[controller.js](../public/controller/controller.js) içindeki `GGC.registerLayout` düzenleri kaydeder. Varsa `düzen:oyun` kaydı seçilir. Düzen değişiminde `unmount/mount` çalışır. Menü ve sonuçlar `menu` düzenini paylaşır. Oyun sırasında `readInput` 33 ms aralıkla okunur. Değişiklikler, bekleyen RTT ve eski düzenlerde değişmeyen örneklerin yaklaşık %15’i gönderilir.

[Sky Combat kumandası](../public/controller/layouts/sky-flight.js) değişmeyen girdiyi yaklaşık 165 ms’de bir tazeler. Sunucu `roll/pitch` değerlerini −1…1, `throttle` değerini 0…1 ile sınırlar. `boost` 0 veya 1’dir. Sırasız ve geçersiz girdileri eler, 8 ms içinde pilot başına son örneği yalnız oda ekranına `flight:inputs {epoch, samples}` olarak yollar. Ağda geçen süre dahil 650 ms dolunca yön nötrlenir, HIZ kesilir ve gaz seyir değerine döner. Kopuş ve duraklatma girdiyi hemen sıfırlar.

Deathmatch’te ekrandan telefona yalnız değişen kişisel `hud:update.combat` verisi en fazla 10 Hz ile gider. Telefon `life` doğuş numarası ve `keys` düğme maskesiyle yanıt verir (1 ateş, 2 füze, 4 fişek, 8 hedef). Sunucu yalnız izin verilen alanları iletir. Ekran doğuş, süre, hedef, mühimmat ve hasar kurallarını denetler. Maç sonunda `api.finished` sonuçları mevcut platforma aktarır.

Sky Combat jiroskopu `deviceorientation` verisini ekran eksenlerine dönüştürür. Dönüş sonrası 250 ms bekler ve ilk geçerli örneği merkez alır. Merkez oturuma özeldir. Ters çevirme seçenekleri lobinin `gg_settings` tercihlerini paylaşır. İzin reddi veya 1,5 saniye veri kesintisi joystick’i açar.

[sensors.js](../public/controller/sensors.js) varsayılan olarak yerçekimi dahil ivmeyi, “Jiroskop” seçilince `deviceorientation` beta/gamma açılarını işler. Ekran yönü, kalibrasyon, yumuşatma, ölü bölge ve hassasiyet eğrisi ortaktır. Katılma dokunuşu izin sürecini başlatır. İzin reddinde veya 1,5 saniye veri yoksa dokunmatik moda geçilir. [gamepad](../public/controller/layouts/gamepad.js) dinamik analog çubuk ve A–D düğmeleri sunar. [flight](../public/controller/layouts/flight.js) yalnız sensörden `roll/pitch` okur, `fire/boost` düğme durumlarını ekler. Dokunmatik moda geçiş uçuşta yön kontrolü sağlamaz.

## Kod incelemesinde saptanan riskler

- **Yetki ve veri doğrulama.** Sunucu kimliği ve yetkiyi oturumdan alır. Eski oyunlarda girdi şemaları kısmi. Genel istek hız sınırı yok.
- **Erişim ve kapasite.** İki dinleyici de tüm arayüzlerde. CORS ayarı geniş. Token kriptografik rastgele üretilir. Oyunlara özel oyuncu limitlerini ekran yalnız başlangıçta denetler.
- **Oturum tutarlılığı.** Sonuç ekranına geri dönen telefona ekran son sıralamayı ayrıca gönderir. Sunucu yeniden başlarsa odalar kaybolur.
- **Çizim ve bakım.** Script sırası ve global nesneler modülleri birbirine bağlıyor. Yarışta sıralama için yeni diziler oluşuyor. Çizim çözünürlüğü cihaz piksel oranına bağlı. Bunların kare süresine etkisi ölçülmedi.
