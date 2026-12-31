# Sky Combat · M6R.0 teknik ve görsel denetim

**20–21 Aralık 2026 · İncelenen sürüm `1b78361`.** M6'nın görsel ve uçuş kabulü açık. M6R.0 inceleme ve planlama ile sınırlı. M6R.1 ve M7 başlamadı. Önceki [kabul kaydı](M6_ACCEPTANCE.md) tarihsel bağlamdır.

**Öncelik** Uçuşta kumanda ile fizik ayrılmalı, kanatların araziye girmesi ve kameranın uçağı kesmesi giderilmeli. Yeni model yükü eklemeden önce arazi piksel maliyeti düşürülmeli. Ölçülen kapsamda oyunu durduran kritik hata görülmedi.

## 1. Git ve mimari

Başlangıçta çalışma ağacı temizdi. `development` ve yerel `origin/development` aynı kayıtta. `main` M6.4'te. Uzak sunucuya başvurulmadı. Sığ olmayan yerel geçmişte `d26b43c` içinde Sky Combat yok. M1–M6.2 için tekil kayıtlar bulunmadığından o dönem için kesin gerileme tarihi verilemez.

| İlk ilgili kayıt | Doğrulanan değişim ve sınırı |
|---|---|
| `2aaa67d` M6.3 | İlk toplu Sky Combat kaydı. `flight.mjs`, `deathmatch.mjs`, `sensors.js`, `sky-flight.js` ve ana GLB buradan HEAD'e aynı. Uçuş eksikleri bu geçmişin başında da var. HUD panel boyutları da burada mevcut. |
| `f93c261` M6.4 | `atmosphere.mjs`, `strata.mjs`, `valley.mjs` ile hacim örnekleme, sis ve yansıma değişti. Eş rotada sayaç 15 → 16 doku. İki pilot düz uçuşta GPU 13,18 → 15,07 ms, sekiz pilotta sonuç ters yönde. Tek başına sürekli düşüş kanıtı yok. |
| `2e53965` M6.5 | `scene.mjs` içindeki konum takibi `chase.mjs` ile değişti. **Tam yatışta kadraj kesilmesi burada başladı.** Egzoz ve izler değişti. Sabit sekizli uçuşta 1.232.884 → 1.277.381 üçgen. Kamera da değiştiği için artışın tamamı efektlere yazılamaz. |
| `0b0c204` M6.6 | `audio.mjs`, `mixer.mjs` ile ortak miks. Ses kapalı sabit rotada M6.5 ile çizim ve üçgen sayıları aynı. |
| `a3bd0d5` M6.7 | `webgl.mjs`, `edges.mjs`, `terrain.mjs`, `valley.mjs`. MSAA yerine kare kopyası ve her bölmeye filtre. Sekizli düz uçuşta 301 → 303 ortalama çağrı, 16 → 17 doku. Ormanda 1.463.659 → 1.044.973 üçgen. Geometri kazancı ve ek ekran işi birlikte var. |
| `1b78361` M6.8 | `scene.mjs` görünürlük değişiminde HUD yeniliyor, `screen.js` lobi bildirimini kapatıyor, `server.js` lisans sunuyor. M6.7 ile dört sabit koşulda çağrı, geometri, üçgen ve doku sayıları aynı. Bu denetim kaydının kalıcı FPS kaybına yol açtığı doğrulanmadı. |

**Güvenli dal planı** Bu belgeyi içeren başlangıç noktasından, uygulama onaylanınca `codex/sky-m6r` dalı ve her paket için son kabul edilmiş noktadan kısa alt dal aç. Her pakette önceki sürümü ayrı geçici kopyada aynı girdilerle karşılaştır. Eski uçuşu geçiş sürecinde karşılaştırma için tut. Otomatik geri alma, dal değiştirme, push veya dağıtım yapılmadı.

[Sunucu](../server.js) oda, yetki ve giriş sırasını yönetiyor. [Ekran](../public/screen/screen.js) simülasyonun tek sahibi. [Oturum](../public/screen/games/sky-combat/session.js) → `preview.mjs` → `scene.mjs` → `deathmatch.mjs` / `flight.mjs`. Telefon komut iletiyor. Ayrı istemcilerde eşlenen uçuş simülasyonları yok. Kimlik, `planes3d`, yaşam numarası, maç ve telefon sözleşmeleri korunmalı.

## 2. Uçuş ve kumandalar

[Flight.update](../public/screen/games/sky-combat/flight.mjs#L85) tek hız büyüklüğünü entegre ediyor. Yatış ve yunuslama hedef açıya yaklaşıyor, yön yatıştan hesaplanıyor. Konum doğrudan ileri doğrultu ve ek çöküşten geliyor. `FlightClock` 60 Hz, çizim önceki ve güncel değerler arasında geçiş yapıyor. 500 ms duraklama denemesi 200 ms simülasyon üretti. Uzun takılmalarda maç zamanı da geri kalabilir.

| Sistem | Gerçek durum |
|---|---|
| Yönelim ve atalet | Euler açıları, yaklaşım kazancı ve hız sınırları. Açısal hız durumu, moment, atalet tensörü, dinamik rijit gövde ve fizik quaternion'u yok. Kamera ve menteşelerde quaternion kullanılıyor. |
| Kaldırma ve yerçekimi | Kaldırma benzeri terim 73 m/sn'den sonra 9,81'e doyar. Ağırlık etkisi hız ve çöküşe ayrı uygulanır. Hava hızı vektörü, yoğunluk, referans alanı ve kaldırma eğrisi yok. |
| İtki, sürükleme ve enerji | İtki komutu 1,5 + 26 × gaz veya HIZ ile 42. Anlık geçiş, hız 28–188 m/sn ile sınırlı. Direnç hız karesi ve mutlak yatışla değişir. Tırmanışta hız azalır. Motor gecikmesi, indüklenmiş direnç modeli ve enerji tutarlılığı yok. |
| Hücum açısı, kayma, tutunma kaybı | α ve β hesaplanmıyor. 50 m/sn altında tutunma kaybı, 61 üzerinde çıkış. Burun hedefi zorla −0,41 radyan. Yüke bağlı stall, yüksek hızda aşırı α ve gerçek G telemetrisi yok. |
| Kumanda ve dönüş | Hızla değişen tek etkinlik çarpanı. Yatış hedefi ±1,3, yunuslama ±0,79 radyan. Sapma hızı `−3,6 × lift × sin(bank) / speed`. Bağımsız sapma, yan kuvvet ve kayma geri beslemeli koordinasyon yok. Kanatçıklar görsel. Tam tur yatış yapılamıyor. |
| Sınırlar ve temas | Tavan 2800 m, yarıçap 6700 m. Merkez ile `max(0, heightAt) + 5 m` karşılaştırılıyor. Tekli uçuşta rota sıfırlanır, maçta arazi hasarı devreye girer. Kanat ve burun süpürmesi yok. |

**Tekrarlanabilir çekirdek deneyleri** Node'da `new Flight(0)`, `manual=true`, başlangıç x/z ve üç açı sıfır, y=1400 m, 111 m/sn. Her adımda `input` ardından `update(i/60, () => 0, true)`. Aksi belirtilmedikçe gaz %62, HIZ kapalı.

- 60 adım tam sağ yatış → 73,91° yatış, −13,79° yön değişimi, −6,97 m irtifa. Ayrı deneyde başlangıç yatışı 1,3 radyan ve nötr çubukla bir saniye sonra 0,57°. Tam yukarı komutunda bir saniyede 43,49° ve +53,85 m. Hız 180 ile başlarsa 32,88°.
- Başlangıç 49 m/sn, yatay uçuşta dahi ilk adımda stall, 47. adımda çıkış. 16 sn HIZ %0 ve %100 gazda aynı 171,35 m/sn. Gaz etkisi HIZ süresince kayboluyor.
- **Yüksek öncelikli temas açığı.** Gerçek `createTerrain()` ile x=2300, z=3070, y=zemin+5,4 m, yatış 1,3, tam sağ komut. Bir adım sonra merkez açıklığı 6,23 m ve temas sonucu false. Yakın GLB'yi durumla YXZ sırasıyla döndürüp her köşede y−zemin ölçünce `Body` minimumu −3,10 m. x=0, z=2370 ve y=5,4 ile su altında −0,38 m. Kurulu başlangıç durumunda geometrik ölçüm. Doğal maçtaki görülme sıklığı bilinmiyor.

**Telefon zinciri** [sky-flight.js](../public/controller/layouts/sky-flight.js), [sensors.js](../public/controller/sensors.js#L215), [controller.js](../public/controller/controller.js#L339). Jiroskop seçeneği `deviceorientation` beta/gamma değerlerini yerçekimi yönüne, ardından ekran eksenlerine dönüştürüyor. 90°/270° ve eski `window.orientation` yolu var. İzin API'si özellik denetimli. İlk örnek veya Ortala merkez alınır, yön değişiminde 250 ms beklenir. Varsayılan 35°, ölü bölge 3°, üs 1,25, önceki örnek ağırlığı 0,35. Filtre sensör frekansına bağlı. Terslemeler ayrı. 400 ms veri yoksa nötr, 1,5 sn sonra joystick. Çubukta %12 radyal ölü bölge, yukarı pozitif pitch, iki ondalık. Gaz %0–100, yeni yaşamda %62. Ayrı yaw kanalı yok.

Telefon doğrudan dünya dönüşünü yazmıyor. Normalize komutlar ekranda hedef açıya dönüşüyor. Tekli otomatik rotadan ayrılma, sert merkeze dönüş ve düşük hızda zorunlu burun indirme bir arada kontrol hissini değiştiriyor. 33 ms örnekleme, sabit girdide 150 ms yenileme eşiği, sunucuda 8 ms son örnek birleştirme, 650 ms eskime sınırı, kişisel HUD en fazla 10 Hz.

**Gecikme** İki yerel HTTPS Chrome kumandasında 190 ms aralıklı 20 sağ/sol işaretçi değişiminin 20'si ulaştı. Sayfaların `timeOrigin + now()` değerleriyle olaydan `Flight.input` girişine p50/p95 41,9/59,2 ms, sonraki `engine.render` dönüşüne 51,6/72,4 ms, en yüksek 107,4 ms. Bu son değerler sunum ve fiziksel ekran gecikmesini içermez. Ağ tek başına ayrıştırılmadı. iPhone ve Android donanımı sınanmadı.

## 3. Kamera, model ve sanat yönetimi

**Yüksek öncelikli kadraj gerilemesi.** İki pilot, tek ortak görünüm, 1920×1080. İlk pilot başlangıcı (−400,1350,2360), yaw=1,57, pitch=bank=0, hız 111 m/sn. Önce 120 adım nötr, sonra 120 adım tam sağ, gaz %62. Her adım `game.draw(1/60)`. Yakın modelin tüm köşelerini kameraya yansıt. Ekranın altı normalize y=−1.

| Sürüm | Düz uçuşta kamera uzaklığı | Uçağın ekran genişliğine oranı | Tam yatışta en alt y |
|---|---:|---:|---:|
| M6.4 | 32,83 m | %22,1 | −0,752 |
| M6.5 | 21,82 m | %38,9 | −1,261 |
| M6.8 | 21,82 m | %38,9 | −1,261 |

M6.4 konumu da yumuşatıyor, ileri harekette geride kalıyordu. [Yeni kamera](../public/screen/games/sky-combat/chase.mjs) konumu doğrudan izliyor. Yalnız yönü süzüyor. Yatışta kanat alt sınırı ekran yüksekliğinin %13'ü kadar aşıyor. Canlı joystick ve V ile aynı kesilme görüldü. M6.8 düz uçuşta bölüm genişliğinin 2/8 pilotta %51,2'si, 6 pilotta %56,5'i uçak açıklığına gidiyor.

Kamera soketi X=0, Y=7,2, Z=20,6 m. Z alt sınırı 25/aspekt. Yön takip zaman sabiti yaklaşık 71 ms, yunuslama çarpanı 0,87, yatış aktarımı %9,4. FOV 56,65–63,35°, HIZ ilavesi en çok 3,6°, azaltılmış harekette 59°. Uzaklığın ve FOV'un aynı anda artması hızlanırken modeli küçültüyor. `valley.clearCamera` zemin kesişimlerinde gözü en az 3 m yukarı taşır. Kanat kadrajı veya HUD boşluğu kontrolü yapmaz. Ufuk az yatıyor, gerçek yapay ufuk göstergesi yok.

### Uçak

[Tevy Stealth Fighter v1](https://tevy.dev/models/stealth-fighter) CC0, [kayıt ve kaynaklar](ASSET_LICENSES.md), [içe aktarıcı](../tools/import-sky-jet.mjs). Ana dosya `screen/public/assets/models/planes/kirlangic-mk2.glb`, 1.730.732 bayt. M6.3 ve HEAD Git nesnesi `792d58ef`. Yedek `kirlangic.glb` 2.208 üçgen. 17 canlı örnekte ana GLB ve iki kaya JPEG'i birer kez yüklendi. Yedeğe düşülmedi.

- GLB erişimcileri ve gerçek yükleyiciyle 11,69 m açıklık, 2,91 m yükseklik ve 17,72 m uzunluk. Burun −Z, yukarı +Y. Yakında 13 ağ, 39.821 üçgen, 5 malzeme. Uzakta 3.088 üçgen, tek `Trim` ağı. Statik uzak sürümde ayrı cam, pilot bantları ve menteşeler yok. Yüksek profilde tek/2–4/5–8 görünüm eşiği 228/163/122 m.
- Gövde rengi 2048² sRGB. Normal ve ortak AO/pürüz/metallik 1024² doğrusal veri, normal ve AO katsayısı 0,85. Üç JPEG GPU'da RGBA8 ve mip seviyeleriyle yaklaşık 32 MiB, pilotlar arasında ortak. Toplam VRAM ölçülmedi. Malzeme bağlantılarında ters kanal veya renk uzayı hatası görülmedi.
- Ön, arka, üst ve yan inceleme kamerasında siluet ve hareketli yüzeyler seçiliyor. Yan görünümde koyu, düşük kontrastlı gövde, mavi ve iç ayrıntısı zayıf kanopi, arkada iki düz parlak disk baskın. Cam alfa 0,71, pürüz 0,14. Emisyon ağı 64 üçgen. Hareketli sekiz parça var. Aileron ve elevatör komutu, dümen yaw farkını, flap hızı izliyor. Denetlenen karelerde model yönü doğru.
- Önce kadraj ve ışığı düzelt. M6R.4'te bu GLB'yi karşılaştırma modeli olarak koru. Daha iyi nozul derinliği, hava girişi, kabin, panel ayrımı ve tutarlı uzak işaret sağlayan lisanslı adayla değiştir. Yalnız üçgen sayısını artırmak yeterli değil.

### Mountain Valley ve HUD

- **Geometri ve sanat yönü** 16 km alan, 320×320 hücre, 50 m aralık, tam yüzey 204.800 üçgen. 25 karo ortak köşe verisini kullanıyor. Yakın 150 m'de pilot karoları tam ayrıntıda. `heightAt` hücrede doğru üçgeni örnekliyor. Merkez temas açığı ayrı. Karlı sırtlar ve sis derinlik veriyor. Yakında sırtlar yuvarlak ve birbirine benziyor. Su kenarı fazla düzgün ve açık renkli. Geçit, kırık kaya silueti ve ayırt edici rota işaretleri gerekli.
- **Varlık ve teknik** Gerçek kaya renk/normal çifti, üç eksenli örnekleme, yükseklik/eğimle kar ve bitki karışımı var. Tek kaya karakteri tekrar ediyor. Çim, toprak ve kar yakında renk lekeleri gibi. Çamlar dağıtılmış, ancak çapraz iki düzlem ve ışık almayan `MeshBasicMaterial` ile koyu kalıyor. Uzakta mevcut örneklemeyi koru, yakında aydınlatmalı türler ve ölçekli yüzey ayrıntısı dene. Güneş, yarım küre ışığı, ortak yansıma ve bulut gölgesi mevcut. Dinamik harita ilk pilota bağlı. Bulutlar tırmanışta yumuşak ve çizgili. Taban 3090 m, uçuş tavanı 2800 m. Uçak bulut içine girmiyor.
- **Arayüz** İlk bölmede skor, saat, can, silah kutularının alanları ve dairesel radar toplamı 1080p'de 1/2/4/6/8 pilotta yaklaşık %12,1 / 14,4 / 19,6 / 19,2 / 16,9. Bu DOM ölçümü nişangâh, metin ve geçici uyarıları saymıyor. 720p'de sekiz pilotta 320×360 bölüm, 10 px temel metin ve 58 px radar. Aynı skor ve saat tekrar tekrar çiziliyor. KORUMA etiketi gövdenin üstüne geliyor. Kadraj dışı hedef bilgisi radarın arkasına kayabiliyor.
- `instruments.mjs` hız, irtifa ve pusula değerlerini güncelliyor, yan çizgiler sabit. Nişangâh 500 m ileri gövde doğrultusunu gösteriyor. Uçuş yolu, α ve G verisi yok. Radar yönle dönüyor, menzil dışında noktalar çembere sıkışıyor. Sınırlı hedef ayrımı, kırmızı/yeşile dayalı işaretler ve kar üstünde düşük kontrast var. Hareket azaltma mevcut.
- **Öneri** Ace Combat ve Project Wingman'daki okunabilirliği referans al. Özgün ince ölçekler, dinamik hız/irtifa/yön şeritleri, yapay ufuk, hız vektörü, belirgin birimler, sayısal sabit genişlik, kontrollü dış çizgi, şekil ve renkle hedef ayrımı kullan. Tek maç saati, kompakt silah durumu, küçük pilot kodu, menzilli radar ve gerektiğinde açılan skor tablosu. α ve G yalnız doğrulanmış çekirdekten. Dar bölmelerde önce ufuk, hedef ve acil uyarılar.

## 4. Çizim ve performans

**M6R.0 ölçümleri** Windows, başsız Chrome 159.0.8154.60, Intel UHD Graphics 0x9A60, ANGLE D3D11, 1920×1080 DPR 1, Yüksek, ses kapalı. İlk güncel seri aşağıda. CPU yalnız `tick`, GPU ayrık WebGL zaman sorgusu. Süreler ms. Sayaçlar son gösterge örneği, FPS tüm örnek aralığı. JS yığını anlık tahmin.

| Pilot | İç çözünürlük | FPS | Kare / p95 | CPU / GPU | Çizim / üçgen | Geometri / doku | JS MiB | Açılış sn |
|---|---|---:|---|---|---|---|---:|---:|
| 1 | 1920×1080 | 47,4 | 21,1 / 27,9 | 0,89 / 15,33 | 41 / 145.481 | 39 / 17 | 45,2 | 1,97 |
| 2 | 1920×1080 | 48,4 | 20,7 / 27,8 | 1,10 / 15,30 | 82 / 278.806 | 47 / 17 | 60,8 | 0,69 |
| 4 | 1728×972 | 58,1 | 17,2 / 21,0 | 1,23 / 12,27 | 173 / 567.060 | 54 / 17 | 37,7 | 0,71 |
| 6 | 1536×864 | 53,0 | 18,9 / 27,8 | 1,64 / 12,66 | 236 / 799.682 | 54 / 17 | 85,4 | 0,68 |
| 8 | 1440×810 | 42,3 | 23,6 / 41,5 | 2,09 / 15,52 | 297 / 1.020.416 | 54 / 17 | 48,3 | 0,72 |

**Tekrar protokolü** Her Git sürümünün değişen kaynaklarını `git show` ile ayrı geçici kopyada çalıştır. Aynı paketleri ve değişmeyen varlıkları kullan. `npm start`, yerel HTTP ekran ve ayrı 844×390 HTTPS kumandalar. Her seride yeni Chrome, aynı seri içinde lobiye dönerek pilot ekle. Seçimden hazır duruma kadar açılışı kaydet. 850 ms bekle. Bir pilotta otomatik rotada ek 2300 ms, maçta ateş etkinleşene kadar bekle. 700 ms sonra [profil betiğini](../tools/profile-sky.js) 3,2 sn girdisiz çalıştır. Ekran görüntüsünü ölçümden sonra al. İlk açılış ve ısınmış maç farklı. İncelenen canlı serilerde ekran konsol hatası ve sayfa istisnası kaydedilmedi.

| Sürüm | Canlı FPS 2 / 8 | Sabit düz uçuş FPS 2 / 8 | Sabit orman FPS 2 / 8 |
|---|---|---|---|
| M6.3 | 57,2 / 54,6 | 53,0 / 42,4 | 47,0 / 41,5 |
| M6.4 | 52,1 / 51,6 | 48,8 / 52,3 | 47,7 / 47,6 |
| M6.5 | 40,5 / 49,4 | 46,7 / 47,3 | 44,6 / 44,3 |
| M6.6 | 50,3 / 49,5 | 43,5 / 48,7 | 43,2 / 42,2 |
| M6.7 | 49,7 / 39,2 | 50,8 / 59,9 | 48,8 / 56,8 |
| M6.8 ilk | 48,4 / 42,3 | 35,4 / 58,9 | 36,0 / 57,0 |
| M6.8 tekrar | 39,4 / 20,6 | 52,4 / 55,2 | 51,2 / 56,5 |

Canlı sıra M6.8 → M6.3–7 → M6.8. Sabit koşuda ortadaki sıra ters. [Matris betiği](../tools/profile-sky-matrix.js) lobide yalnız `flight` ve `forest`, `counts:[2,8]`, `levels:[2]`, `frames:72`, 18 ısınma karesi, adım 1/60 sn. Sabit koşu sahneye sanal pilot ekler, telefon trafiği üretmez. M6.8 tekrarında sekizli canlı p95 76,4 ms, CPU 5,14 ms, GPU 27,96 ms. Tekrarların farkı büyük. Güç, sıcaklık ve arka plan yükü ölçülmedi. M6.8'i geri almayı destekleyen tutarlı bir hız farkı yok.

### Maliyetin kaynağı

- **GPU** Aynı matrisin orman konumunda 24 hareket adımı sonrası `game.draw(0)` ile durumu sabitle. Her değişkende 10 ısınma ve 32 ölçüm karesi. Tek değişkeni değiştirip geri al, ikinci seride sırayı ters çevir. Aşağıda ilk ve son referans arasında aynı geometriyle yalnız karo malzemesini köşe renkli `MeshBasicMaterial` yapma ve ayrı deneyde orijinal malzemeyle ölçeği 0,75'e düşürme sonuçları var. Tanı amaçlı geçici değişiklikler.

| Pilot / seri | Referans baş ve son GPU ms | Basit yüzey | Ölçek 0,75 |
|---|---|---:|---:|
| 2 / A | 16,51 ve 19,65 | 8,46 | 10,37 |
| 2 / B | 16,83 ve 16,06 | 10,05 | 11,08 |
| 8 / A | 14,18 ve 12,50 | 7,29 | 9,09 |
| 8 / B | 40,34 ve 35,19 | 20,53 | 25,24 |

- **En güçlü bulgu arazi malzemesi ve piksel yükü.** Sekizli ormanda ortalama 312,5 çağrı ve 1.044.259 üçgen basit yüzeyde değişmedi. Ağaç ve taş gizlenince 246,5 çağrı, 861.511 üçgen kaldı. İlk seri GPU 12,02 ms. Doku örnekleme, gölge alımı ve aydınlatma maliyetleri tek tek ayrılmadı.
- Bulut bakışında ikinci iki pilot serisinde örneklemeyi sıfırlamak 11,62/11,53 ms referansları arasında 9,04 ms verdi. Sekizli ilk seri 8,61/8,85 → 8,01 ms. Şeffaf yüzeyler gizlendiğinde sekizli 304 parçacıklı sabit çatışmada 284,5 → 251,5 çağrı, 10,09/10,51 → 10,02 ms. Tek başına gölge yenilemeyi veya kenar filtresini kesmek her koşuda tutarlı büyük kazanç vermedi. Gerçek piksel katman sayısı ölçülmedi.
- **CPU ve bellek** Sekizli sesli maçta Chrome HeapProfiler, 4 sn, 4096 bayt örnekleme aralığı, toplanmış nesneler dahil. Yaklaşık 19,4 MB tahsis en yakın proje çağrısı `webgl.render` altında, Three.js dahil. `track` 0,93, HUD `refresh` 0,66 ve `project` 0,60 MB. Tutulan bellek miktarı ve sızıntı buradan çıkarılamaz. 10 Hz sıralama, yeni satır nesneleri ve JSON, karelik stil dizgileri var. Ağ kapalı sahnede de yüksek GPU süreleri görüldü.
- **Ses** Tek ekran miksi, 20 Hz durum, önceliğe göre 6/8/11/12 ses sınırı. Sekizli kapalı/açık/açık/kapalı serisinde 60,3/47,3/39,6/41,1 FPS. Her açık maçta dört Ogg isteği. GPU da 10,37–16,76 ms arasında değişti. Ses iş parçacığı süresi ayrılmadı. Tek başına sesi veya ağı sorumlu tutacak kanıt yok. Çıkışta WebGL bağlamı kaybı kontrol edildi. Uzun süreli bellek testi açık.

## 5. Mimari seçim

| Uçuş seçeneği | Gerçekçilik | Entegrasyon, maliyet ve bakım | Çok oyunculu uyum |
|---|---|---|---|
| Mevcut denklemleri ayarla | Arcade davranışı iyileşir, kayma ve atalet açığı sürer | En düşük ilk maliyet, istisnalar birikir | Mevcut yaşam ve maç sözleşmesi korunur |
| **Özel kuvvet ve moment çekirdeği** | Veriye bağlı, oyun için inandırıcı altı serbestlik derecesi hedeflenebilir | Orta-yüksek geliştirme, katsayı ayarı ve doğrulama gerekir. Saf JS, ek indirme yok | Sekiz küçük durum tek saatte, aynı girişleri tekrar oynatma kolay |
| [Rapier 3D](https://rapier.rs/docs/user_guides/javascript/rigid_body_forces_and_impulses/) | Rijit cisim, atalet, temas. Aerodinamiği yine proje hesaplar | [WASM yükleme](https://rapier.rs/docs/user_guides/javascript/getting_started_js/), zemin temsili ve ikinci çözücü maliyeti. Çoklu fiziksel temas gerekirse değerlendir | Ortak dünya mümkün. Mevcut temas ve hasarla çift otorite riski |
| [JSBSim](https://github.com/JSBSim-Team/jsbsim) + [WASM uyarlaması](https://github.com/0x62/jsbsim-wasm) | Uygun model ve doğrulanmış uçak verisiyle en yüksek potansiyel | C++/WASM, veri dosyaları, birimler, koordinat dönüşümü ve bakım. Çekirdek LGPL-2.1, uyarlama ve hava aracı verileri ayrıca incelenmeli | Pilot başına bağımsız durum ve yeniden doğuş maliyeti ölçülmeli. Önce çevrimdışı referans adayı |

Alternatiflerin süre ve indirme maliyetleri bu projede ölçülmedi. Oyun için öneri **özel çekirdek ve varsayılan Yardımlı mod**. Gerçek uçak performans verisi olmadan simülatör doğruluğu iddiası yok. [NASA kaldırma bağıntısı](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/lift-equation/) ve [FAA hücum açısı açıklaması](https://www.faa.gov/sites/faa.gov/files/2022-01/Angle%20of%20Attack%20Awareness.pdf) model ve test ayrımına temel sağlar.

1. Telefon eksen, gaz ve düğme komutu üretir. Ekranda zamana bağlı filtre, yetki, eskime ve sınırlar uygulanır.
2. Arcade hedef yatış ve yunuslama, Yardımlı hedef açısal hız ve koordinasyon, Simülasyon doğrudan yüzey komutu ve trim kullanır. Aynı kuvvetler, enerji sınırları ve hasar kuralları geçerli. Mevcut iki eksende sapma yardımlı. Manuel yaw ayrı ürün ve protokol kararı.
3. Gövde ve dünya eksenlerini, metre, saniye ve radyan birimlerini tanımla. Konum, dünya hızı, birim quaternion, gövde açısal hızı ve motor durumunu 60 Hz güncelle. Bağıl hava hızından α, β ve dinamik basınç, katsayı eğrilerinden kuvvet ve moment, kütle ve atalet üzerinden ivme üret. Özgül kuvvetten G türet. Sıfır hız, ters uçuş ve stall toparlanmasını sınırla ve test et.
4. Tek bir durum adaptörüyle `deathmatch`, HUD, kamera ve efektleri besle. Duruşu SLERP ile göster. Mevcut silah hizası yaw/pitch kullanıyor. Dikeyde tekillik ve hedefleme kayması için ileri yön vektörüyle eşdeğerlik testi şart.

**Çizim** Three.js 0.180.0 ve [webgl.mjs](../public/screen/engine/webgl.mjs) korunmalı. Tek WebGLRenderer, ortak dünya, sekiz uçak yuvası, tek aktif varlık önbelleği, 1–8 perspektif kamera. Simülasyon, sahne dönüşümleri, gökyüzü zamanı ve efektler bir kez, frustum ve LOD görünüm başına. Yüksek'te ilk kamera çevresinde 1024² gölge iki karede bir. [Kenar filtresi](../public/screen/engine/edges.mjs) küçük ikinci sahne ve yardımcı kamera kullanıyor. Tek kare kopyası, N dünya ve N ekran çizimi, sekiz pilotta 16 render çağrısı. Bunlar GPU çizim sayacından farklı. Düşük'te gölge ve filtre yok.

Önce uzaktaki yüzey için daha az kaya/normal örneği ve basit aydınlatma varyantı ölç. Geometri ve temas çözünürlüğü sabit kalsın. Sonra kenar filtresi kopyasını, gölge aralığını ve bulut çözünürlüğünü tek tek kıyasla. Bölmeler arası sızıntı testini koru. Örneklemeli bitki grupları, ortak gövde haritaları, 768 parçacıklık havuz ve 64×48 iz tamponunu koru. Şeffaf gruplar tüm kameralarda çizilebiliyor. Görünürlük bölme işini önce ölç. Aynı ağır dünyayı pilot sayısıyla çoğaltma.

## 6. Revizyon sırası ve kabul kapıları

**R.0 doğrulaması** 21 Aralık'ta `npm test` 18 dosyada geçti. Mevcut testler bölüm yerleşimini ve zemin yüksekliğini kontrol ediyor. Tam yatışta model sınırının ve eğimli arazide gövde uçlarının ekran ve temas sınırları içinde kalmasını garanti etmiyor. Ayrı denetim galerisinde 32 görüntü ve 17 canlı ölçüm satırı açıldı. Git karşılaştırmasında 28 sabit rota örneği alındı. Ekran görüntüleri ve ham tarayıcı kayıtları depo dışında tutuldu.

Aşağıdaki bütçeler **öneri**. Test geçmesi, derleme, geçici model veya belge tek başına kabul sağlamaz. Her pakette gerçek maç, aynı konumda önce/sonra görüntüsü, performans kaydı, kalan kusurlar ve ilgili regresyon gerekir. Ölçülemeyen alan açık kalır. Kaynak adları aksi belirtilmedikçe [oyun dizinine](../public/screen/games/sky-combat/) göredir.

| Paket ve bağımlılık | Bulgu, kaynak ve çözüm | Risk, test, görsel kanıt ve performans kabulü |
|---|---|---|
| **M6R.0** · M6.8 | Fizik, kadraj, temas, kaplama ve okunabilirlik açıkları. Bu belge, `tools/profile-sky*.js`, Git karşılaştırması. | Kısa koşu yanlılığı. 1/2/4/6/8 canlı, sabit rota, GPU deneyleri, ekran ve oyun kareleri kaydedildi. Cihaz kabulü açık. |
| **M6R.1** · R.0 ve uçuş hedefi | Atalet ve α yok, kanat zemini kesiyor. `flight.mjs`, `deathmatch.mjs`, `terrain.mjs`. Ortak çekirdek, trim, motor, stall ve süpürülmüş gövde/kanat örnekleri. | Risk denge ve isabet değişimi. 30/60/120 Hz çizimde aynı 60 Hz komut kaydının son durumunu karşılaştır. Düz uçuş, dönüş, dalış, stall, kurtarma, iki temas örneği ve yeniden doğuş. Yörünge, α/G ve enerji grafiğiyle uçuş kaydı. Sekiz pilot fizik adımı p95 ≤1 ms hedefi. |
| **M6R.2** · R.1 | Otomatik düzleme ve kesilen kanat. `controller.js`, `sensors.js`, `layouts/sky-flight.js`, `chase.mjs`, `scene.mjs`. Mod adaptörü, hız ve yatışa göre güvenli kadraj, yumuşak ufuk ve zemin düzeltmesi. | Risk gecikme ve bulantı. Her iki yatay yön, izin reddi, merkezleme, tersleme, joystick, HIZ, V, ölüm ve dönüşü kaydet. 1–8 görünümde tam sağ/sol kanat sınır içinde. Aynı yerel olay testinde p95 ≤75 ms. |
| **M6R.3** · R.2 | Arazi gölgelendirme ve tam ekran geçişleri. `engine/webgl.mjs`, `engine/edges.mjs`, `valley.mjs`, `strata.mjs`, `quality.mjs`. Uzak malzeme ve geçiş maliyetini ayrı azalt. | Risk dikiş ve bulanıklık. Dört profil, 40 bölme kontrolü, orman ve çatışma karşılaştırmaları, 10 maç kaynak takibi. Eş çözünürlükte orman GPU medyanında ≥%20 düşüş hedefi, fizik ve görüntü sınırları aynı. |
| **M6R.4** · R.2–3 | Zayıf kanopi, nozul ve uzak model. `aircraft.mjs`, `tools/import-sky-jet.mjs`, `preview.mjs`, `ASSET_LICENSES.md`, `CREDITS.md`. Kaynak hakkı doğrulanmış adayı soket, boya ve LOD ile karşılaştır. | Risk lisans, pivot ve bellek. Dört açı, takip, tam yatış, sekiz pilot ve LOD geçişi. Tüm menteşe ve işaretler doğrulanmalı. Bir istek, ortak haritalar, ilk hedef ≤32 MiB uçak dokusu, R.3'e göre GPU p95 artışı ≤%5. |
| **M6R.5** · R.3–4 | Tekrarlı yamaç, düz çam, bulut ve gölge farkları. `terrain.mjs`, `vegetation.mjs`, `strata.mjs`, `atmosphere.mjs`, `valley.mjs`. Rota silueti, yakın yüzeyler ve tutarlı aydınlatma. | Risk doğuş ve görüş hattı. Göl, geçit, zirve, iki güneş yönü ve bulut yaklaşımı görüntüleri. Karo, ışın, tüm doğuşlar ve kamera açıklığı geçmeli. R.3 arazi kazancını koru. |
| **M6R.6** · R.1–2 ve R.5 | Büyük paneller, örtüşme ve sahte uçuş yolu riski. `instruments.mjs`, `session.css`, `scene.mjs`. Tek saat, dinamik ölçekler ve gerçek telemetri. | Risk okunabilirlik. 720p/1080p, 1–8 pilot, kar ve koyu zemin, uzun ad, kilit ve kritik hasar kareleri. Kalıcı panel alanı hedefi ≤%10, kritik örtüşme yok. HUD CPU p95 ≤1 ms, telefon ≤10 Hz. |
| **M6R.7** · R.1 ve R.3–6 | Parlak disk egzoz, tüm kameralarda şeffaf gruplar, ortak uyarılarda pilot ayrımı. `plumes`, `effects`, `particles`, `trails`, `audio`, `mixer` modülleri. Motor durumuna bağla, öncelik ve görünürlüğü ayarla. | Risk tekrar ve yarı saydam yük. Sekizli ateş, imha, yeniden doğuş videosu ve dinlenmiş miks. Tek olay tek tetik, kırpılma ve bağlam birikimi yok. Aynı çatışmada GPU p95 ve havuz sınırları R.3 bütçesinde. |
| **M6R.8** · R.1–7 | Cihaz ve sürekli performans kanıtı eksik. `tests/`, `tools/check-sky-views.js`, profil araçları ve kabul raporu. Yeni adayla başlangıç sürümünü ayrı karşılaştır. | Risk seçilmiş karelerle yanlış kabul. Gerçek iPhone Safari, Android Chrome ve hedef TV, sekiz pilot, iki oda, kopuş, tam maç, rövanş ve diğer oyunlar. Her senaryoda en az üç 60 sn koşu, p95/p99, yükleme, bellek, kaynak ve yan yana video. Seçilen donanım ve profilde 1080p çıkışta ortalama ≥60 FPS ve p95 ≤20 ms hedefi. İç çözünürlüğü ayrıca yaz. |

**Ürün kararları** Varsayılan yardım seviyesi, tam ters uçuş ve manuel sapma kapsamı, TV'de hedeflenen donanım/profil ve uçak sanat yönü netleştirilmeli. Önerilen başlangıç yardımlı kumanda, otomatik sapma, ortak kurmaca jet ve Intel UHD'de Orta profil. Ücretli varlık veya yeni bağımlılık kararı alınmadı. Fiziksel cihaz, Wi-Fi, gerçek TV okunabilirliği, termal davranış ve uzun oturumlar açık.
