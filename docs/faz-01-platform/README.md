# Faz 1 — Platform: Oyun Kütüphanesi, Menü, Kumanda Düzenleri

**Önerilen model:** Opus (mimari değişiklik) · **Tahmini boyut:** orta-büyük · **Bağımlı:** v0.1

## Amaç
Şu an ekran doğrudan araba yarışını başlatıyor. Bu fazdan sonra GameGaraje gerçek bir **platform** olur:
- Oyunlar bir **kayıt sistemine** kendini tanıtır; yeni oyun eklemek = yeni bir dosya + bir kayıt satırı.
- Oda sahibi **telefonundan oyun seçer**; ekranda oyun kartları görünür.
- Telefon, oyunun istediği **kumanda düzenine** otomatik geçer (sürüş, uçuş, gamepad, menü).
- Oyun bitince **Tekrar / Menüye dön** seçenekleri gelir.

Bu fazda **yeni oyun yazılmaz**; mevcut yarış yeni sisteme taşınır ve sonraki fazlar için iskelet hazırlanır.

## Kapsam dışı
- Yeni oyunlar (Faz 3–4), sensör ayarları ve kalibrasyon ekranı (Faz 2), ses.

## Dokunma
- `server.js` HTTPS/sertifika ve port bölümü, `controller:join` token akışı.
- `racing.js` içindeki fizik ve pist kodu (sadece sözleşmeye uyum için gereken yerler değişir).

## Teknik tasarım

### 1. Oyun kaydı — `public/screen/games/registry.js` (yeni, diğer oyunlardan önce yüklenir)
```js
window.GG = window.GG || {};
GG.games = [];
GG.registerGame = (def) => GG.games.push(def);
```
Her oyun dosyası sonunda kendini kaydeder:
```js
GG.registerGame({
  id: 'racing',
  name: 'Araba Yarışı',
  description: 'Telefonu direksiyon gibi eğ, 3 turu ilk sen bitir.',
  minPlayers: 1, maxPlayers: 8,
  controller: 'drive',            // telefonun kullanacağı düzen
  options: { laps: 3 },           // varsayılan ayarlar
  create: (canvas, api, opts) => new RacingGame(canvas, api, opts),
  drawThumbnail: (ctx, w, h) => { /* menü kartı için küçük önizleme çizimi */ },
});
```

### 2. Genişletilmiş oyun modülü sözleşmesi
| Metot | Zorunlu | Açıklama |
|---|---|---|
| `addPlayer(p)` | ✔ | p = `{id, name, color}`; oyun ortasında da çağrılabilir |
| `removePlayer(id)` | ✔ | Kalıcı ayrılma (oyuncu 10 sn'den uzun kopuk) |
| `setConnected(id, bool)` | ✔ | Geçici kopma: araç/karakter durur, isim soluk görünür |
| `onInput(id, input)` | ✔ | Düzene özel girdi (aşağıda) |
| `onAction(id, action)` | — | Tek seferlik düğme olayları |
| `start()`, `destroy()` | ✔ | |
| `pause()`, `resume()` | ✔ | Oda sahibi duraklatabilir |

`api` nesnesi: `sendTo`, `broadcast`, `finished(results)`, **yeni:** `setControllerHud(id, data)` (telefondaki bilgi alanı; v0.1'deki `race:info`'nun genel hali).

`results` biçimi standartlaşır: `[{ id, name, color, rank, score?, time?, label? }]` — sonuç ekranı bunu tek tip çizer.

### 3. Ekran durum makinesi — `screen.js` yeniden düzenlenir
```
lobby ──(host: oyun seç)──▶ playing ──(api.finished)──▶ results
  ▲                           │ (host: menü / Esc)          │
  └───────────────────────────┴──────(host: Menüye dön)◀────┤
                     playing ◀──(host: Tekrar)───────────────┘
```
- `lobby` ekranı: sol tarafta QR/kod (mevcut), sağda oyuncular + **oyun kartları ızgarası** (thumbnail, ad, oyuncu sayısı aralığı).
  Oyuncu sayısı uymayan kart soluk + "En az N oyuncu".
- Seçili kart vurgulanır (telefondan gezinme anlık görünür).
- `playing` sırasında host `pause` → ekranda yarı saydam "DURAKLATILDI" katmanı, menüye dön seçeneği.
- Arka plandaki "boşta pist" kaldırılır; lobide hafif animasyonlu sade arka plan yeterli.
- Ekran durumu sunucuya `screen:state { state, game, layout }` ile bildirilir (mevcut olay).

### 4. Telefon kumanda düzenleri — `public/controller/layouts/`
`controller.js` küçülür: bağlantı, katılma, lobi ve **düzen yöneticisi** kalır. Her düzen ayrı dosya:
```js
GGC.registerLayout('drive', {
  mount(root, ctx) {},   // DOM'u kur
  unmount() {},          // olay dinleyicilerini temizle
  readInput() { return { steer, gas, brake }; },  // 30 Hz çağrılır
  onHud(data) {},        // ekrandan gelen bilgi
});
```
| Düzen | Girdi | Kullanan |
|---|---|---|
| `menu` | aksiyonlar: `menu:prev`, `menu:next`, `menu:select`, `menu:back` | Lobi (sadece host gezinir; diğerleri "Oda sahibi seçiyor…" görür) |
| `drive` | `{steer, gas, brake}` | Yarış (v0.1 sürüş ekranı buraya taşınır) |
| `flight` | `{roll, pitch, fire, boost}` — iskelet, Faz 3 dolduracak | Uçak |
| `gamepad` | `{x, y}` sanal analog + butonlar `a,b,c,d` olay olarak | Dövüş ve genel |

- Ekranın `screen:state.layout` alanı telefonda düzeni değiştirir. Düzen değişince eski düzen `unmount` edilir.
- Buton basma/bırakma gibi **kaçırılmaması gereken** olaylar `action` ile (güvenilir), sürekli eksenler `input` ile (volatile) gider.
- `gamepad` analog çubuğu: dokunulan yerde belirir (dinamik merkez), yarıçap ~70px, ölü bölge %12.
- `gamepad` buton etiketleri oyuna göre değişebilmeli: `onHud({ labels: { a: 'Zıpla', b: 'Vur', ... } })` (Faz 4 kullanacak). Etiket gelmeyen butonlar A/B/C/D yazar; `labels` içinde olmayan buton gizlenir.

### 5. Telefon menüsü
- Host: oyun listesi büyük kartlar halinde; dokununca seçer, "Başlat" ile onaylar. Ayrıca ◀ ▶ tuşları ekranda gezinmeyi gösterir.
- Sonuç ekranında host: **Tekrar oyna**, **Menüye dön**. Diğerleri: kendi sırası ve "Oda sahibi bekleniyor".
- Oyun sırasında host'ta küçük ⏸ düğmesi (köşede, yanlışlıkla basılmasın diye 0.6 sn basılı tutma).

### 6. Sunucu (küçük değişiklikler)
- Kopan oyuncu 10 sn içinde dönmezse ekrana `player:removed {id}` gönder (oyun `removePlayer` çağırır).
- `screen:state` içindeki `layout`'u odada sakla; geç katılan / yeniden bağlanan telefon `controller:join` cevabında `layout`'u da alsın.

## Kabul kriterleri
1. Ekran açılınca lobi + "Araba Yarışı" kartı görünür; ikinci bir **örnek oyun** (`games/demo-tap.js`: herkes A'ya basar, 10 sn'de en çok basan kazanır, `gamepad` düzeni) da listede.
2. Host telefondan oyunu seçer → tüm telefonlar doğru düzene geçer → oyun başlar.
3. Yarış v0.1 ile aynı hissettirir (fizik değişmedi).
4. Oyun bitince sonuç ekranı; host "Tekrar" → aynı oyun yeniden, "Menüye dön" → lobi.
5. Host ⏸ → oyun durur, devam edince kaldığı yerden sürer.
6. Telefon oyun ortasında kapanıp 5 sn içinde açılırsa aynı oyuncu olarak devam eder; 10 sn'den uzun kopukluk oyuncuyu oyundan çıkarır.
7. Klavye testi çalışır: `K`, `Enter` (seçili oyunu başlat), oklar menüde gezinir, `Esc` lobiye döner.
8. Konsolda hata yok; `tests/` altında demo-tap ve yarış için Node simülasyon testi geçer.
