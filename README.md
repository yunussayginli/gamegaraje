# GameGaraje 🎮

AirConsole tarzı yerel oyun platformu: oyun **bilgisayarın tarayıcısında** çalışır, **telefonlar kumanda** olur (eğme/jiroskop, dokunmatik direksiyon, sanal analog gamepad).
**Sky Combat** 1–8 oyuncuyla çalışır. Tek pilot test uçuşu yapar, ikinci pilotla karşılaşma başlar. Diğer oyunlar arasında **Araba Yarışı** ve **Hızlı Parmak** bulunur.

## Kurulum

1. [Node.js](https://nodejs.org) 20 veya üstünü kur. [Sky Combat uçuş motoru](docs/FLIGHT_DYNAMICS.md) Node 22.16 ile test edildi.
2. Bu klasörde:
   ```
   npm install
   npm start
   ```
   Windows'ta yerel oyun için `baslat.bat` kullanılabilir. JSBSim'i dağıtmadan önce `npm run flight:sources` ile [iki kaynak arşivini](docs/ASSET_LICENSES.md) de hazırla.
3. Bilgisayarda `http://localhost:3000` aç → TV'ye yansıtıp tam ekran yap (F11).
4. Telefonlar **aynı Wi-Fi'ye** bağlanıp ekrandaki QR kodu okutur.
   - İlk seferde "Bağlantı güvenli değil" uyarısı çıkar → **Gelişmiş → Devam et** (iPhone: *Ayrıntıları Göster → Web sitesini ziyaret et*).
   - Bu uyarı normal: jiroskop izni için tarayıcılar HTTPS istiyor, sertifika senin bilgisayarında üretilen yerel bir sertifika.
5. İlk giren oyuncu **oda sahibi**dir; telefonundan oyun kartlarından birini seçer ve **Başlat** ile oyunu başlatır.

> Windows Güvenlik Duvarı ilk açılışta Node.js için izin sorarsa **Özel ağlar**'a izin ver; yoksa telefonlar bağlanamaz.

## Kumanda ve Akış

[Sky Combat M6](docs/SKY_COMBAT.md) tek kişiyle test uçuşu, 2–8 pilotla **Herkes tek** maçı açar. Telefonundaki numara ve renkle kameranı bul. Joystick veya jiroskopla uç, gazı sürükle ve hızlanmak için **HIZ** tuşuna bas. Ortak ekrandaki **☰** menüsünden görüntü kalitesini, hareket efektlerini ve ses düzeylerini ayarlayabilir veya lobiye dönebilirsin. **V** görünümü değiştirir, **F3** ölçümleri açar.

- **Lobi (`menu`)**: Oda sahibi telefonundan oyunları gezer ve başlatır; diğer telefonlar seçimi ve bekleme bilgisini görür.
- **Sürüş (`drive`)**: Telefonu yatay tut, **direksiyon gibi sağa-sola eğ** (Ortala ile sıfırla) veya **Eğme/Dokunmatik** düğmesiyle dokunmatik ◀ ▶ moduna geç. Sağda **GAZ** ve **FREN**.
- **Gamepad (`gamepad`)**: Solda dokunulan yerde açılan dinamik analog çubuk, sağda oyuna göre etiketlenebilen **A / B / C / D** düğmeleri.
- **Duraklatma ve Sonuç**: Oda sahibi oyun sırasında sağ üstteki `⏸` düğmesini 0.6 sn basılı tutarak oyunu duraklatabilir; oyun bitince **Tekrar oyna** veya **Menüye dön** seçebilir.
- **Bağlantı dayanıklılığı**: Telefon kopup 10 sn içinde dönerse aynı oyuncu olarak devam eder; 10 sn'den uzun koparsa oyundan çıkarılır. Oda sahibi düşerse yetki otomatik sonraki oyuncuya geçer.

## Kumanda ayarları

- Lobide sağ üstteki **⚙** düğmesine basarak **Kumanda Ayarları** açılır (oyun başlayınca otomatik kapanır).
- **Canlı önizleme**: Direksiyon çemberi, yatay `roll` çubuğu ve dikey `pitch` çubuğu anlık tepkiyi gösterir.
- **3 adımlı kalibrasyon sihirbazı**: 1) 3 sn rahat tutuşta sıfırlama → 2) Sonuna kadar sağa çevirip maksimum açı ölçümü → 3) Önerilen açıyı kaydetme.
- **Kişisel ayarlar**: Kontrol tipi (`Eğme`/`Dokunmatik`), hassasiyet (`Düşük 45°` / `Orta 35°` / `Yüksek 25°`), ölü bölge (`0–10°`), yumuşatma (`0–0.9`), sensör kaynağı (`İvmeölçer`/`Jiroskop`), `Roll`/`Pitch` ters çevirme ve titreşim aç/kapa (`localStorage` içinde `gg_settings` olarak saklanır).
- **Gecikme (RTT) ve Debug**: Telefonda HUD'daki renkli nokta gecikmeyi gösterir (yeşil `< 40 ms`, sarı `< 90 ms`, kırmızı `≥ 90 ms`, dokununca `ms` açılır) ve lobi oyuncu kartına sinyal ikonu olarak yansır. Gerçek cihazda sensör yönünü/hızını incelemek için `https://<bilgisayar-ip>:3443/controller/debug.html` kullanılabilir.

## Test

Sky Combat için [varlık yönetimi](docs/ASSETS.md) ve [M6.1 ölçümleri](docs/M6_1_AUDIT.md) yükleme, yedekler ve tarayıcıda doğrulama adımlarını içerir.

```
npm test
```
`tests/run.js` birim testlerini, oyun simülasyonlarını ve yerel Socket.IO testini çalıştırır.

## Yapı

```
server.js                      Express + Socket.IO (HTTP :3000, HTTPS :3443), oda, 10 sn kopma zamanlayıcısı, QR
public/screen/                 Oyun ekranı (lobi kartları, durum makinesi, duraklatma, sonuç ekranı)
public/screen/games/           registry.js + oyun modülleri (racing.js, demo-tap.js, planes/, sky-combat/)
public/screen/engine/          İhtiyaç anında yüklenen WebGL çizicisi ve GLB yükleyici
public/controller/             Telefon kumanda kabuğu ve düzen yöneticisi (GGC)
public/controller/layouts/     Menü, sürüş, gamepad, 2D uçuş ve Sky Combat kumandaları
public/shared/theme.css        Ortak tema değişkenleri
tests/                         Node simülasyon testleri (run.js, sim-racing.js, sim-demo-tap.js)
```

### Mesaj akışı
| Kimden → Kime | Olay | İçerik |
|---|---|---|
| Ekran → Sunucu | `screen:create` | oda kodu döner |
| Telefon → Sunucu | `controller:join` | `{code, name, token}` → `{player, token, state, game, layout, paused, epoch, serverTime}` |
| Telefon → Ekran | `input` (~30 Hz, volatile) | düzene özel eksenler (`{steer, gas, brake}` veya `{x, y}`) |
| Telefon → Sunucu → Ekran | Sky Combat `input` → `flight:inputs` | [Zaman, sıra ve pilot doğrulaması](docs/ARCHITECTURE.md) |
| Telefon → Ekran | `action` (güvenilir) | `{type: 'menu:prev' | 'menu:next' | 'menu:focus' | 'menu:select' | 'menu:back' | 'pause' | 'resume' | 'replay' | 'button'}` |
| Ekran → Telefon | `screen:toPlayer` / `broadcast` | `hud:update`, `menu:list`, `game:paused`, `game:results`, `vibrate` |
| Ekran → Telefon | `screen:state` → `room:state` | `{state: 'lobby'|'playing'|'results', game, layout, paused, epoch}` |
| Sunucu → Ekran | `player:joined` / `player:left` / `player:removed` | katılım, geçici kopma, en geç 10 sn sonra silinme |

### Yeni oyun eklemek
1. `public/screen/games/` altına oyun dosyanı ekle ve `public/screen/index.html` içine `<script>` ile dahil et (`registry.js`'ten sonra).
2. Oyun sınıfı şu arayüzü sağlar: `constructor(canvas, api, opts)`, `addPlayer(p)`, `removePlayer(id)`, `setConnected(id, bool)`, `onInput(id, input)`, `onAction(id, action)` (opsiyonel), `start()`, `pause()`, `resume()`, `destroy()`.
3. Platform API'si: `api.sendTo(id, olay, veri)`, `api.broadcast(olay, veri)`, `api.setControllerHud(id, veri)`, `api.finished(sonuçlar)` (`[{id, name, color, rank, score?, time?, label?}]`).
4. Dosya sonunda `GG.registerGame({ id, name, description, minPlayers, maxPlayers, controller, options, create, drawThumbnail })` çağır.

Portlar değiştirilebilir: `HTTP_PORT=4000 HTTPS_PORT=4443 npm start`.
