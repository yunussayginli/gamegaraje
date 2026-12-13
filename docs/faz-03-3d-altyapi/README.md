# Faz 3 — 3D Altyapı (Vite + Three.js + Rapier)

**Önerilen model:** Opus · **Tahmini boyut:** büyük · **Bağımlı:** Faz 1–2 · **Önce:** `docs/ASSETS.md` → "Faz 3 en az gerekenler"

## Amaç
Oyun ekranını 2D Canvas'tan **gerçekçi 3D**'ye taşıyacak ortak motor katmanını kurmak. Bu fazdan sonra her oyun
sahnesini, kamerasını ve fiziğini bu katmandan alır; renderer, ışık, son işleme, kalite ayarı, ses ve varlık yükleme
oyunlarda tekrar yazılmaz.

Bu fazda **oyun yazılmaz**. Teslim: lobi/menü yeni yapıda çalışır + motoru gösteren bir **test sahnesi** (`showroom`):
HDRI ışıklı zemin, bir araba modeli, fizikle düşen kutular, 1–4 bölünmüş görünüm.
Eski 2D yarış, Faz 4'te 3D sürümü gelene kadar menüde "Yarış (2D – eski)" olarak çalışmaya devam eder.

## Kapsam dışı
Yarış/uçak/dövüş oynanışı (Faz 4–6). Telefon kodu. Sunucu socket mantığı.

## Dokunma
- `public/controller/` (telefon) — hiçbir dosya.
- `server.js` socket olayları, HTTPS/sertifika, token akışı. (Sadece statik dosya sunumu değişir, aşağıda.)
- Faz 1 oyun sözleşmesi metot adları (genişletilir, değiştirilmez).

## Teknik tasarım

### 1. Proje yapısı ve çalıştırma
```
screen/                      Vite kökü
  index.html
  vite.config.js
  src/main.js                giriş: platformu başlatır
  src/platform/              room.js (socket), flow.js (lobby/playing/results), ui/ (DOM lobi, menü, sonuç)
  src/engine/                aşağıdaki modüller
  src/games/registry.js      registerGame / games
  src/games/racing2d/        eski 2D yarış (Faz 1 kodu modüle sarılmış hali)
  src/games/showroom/        test sahnesi
  public/assets/             ASSETS.md'deki yapı
```
- **Geliştirme:** `npm run dev` → Node sunucusu (3000/3443) + Vite dev sunucusu (5173) birlikte (`concurrently` yerine küçük bir Node betiği ile; yeni paket gerekirse sor). Vite, `/socket.io` ve `/api`'yi Node'a proxy'ler. Ekran `http://localhost:5173`.
- **Üretim:** `npm run build` → `screen/dist`. `npm start` → `server.js` `/` adresinde `screen/dist`'i sunar (eski `public/screen` yerine). `baslat.bat` önce dist yoksa build eder.
- Telefon adresi değişmez: `https://<ip>:3443/controller/`.

### 2. Motor modülleri — `src/engine/`
| Modül | Sorumluluk |
|---|---|
| `Engine.js` | Tek `WebGLRenderer` (antialias kapalı — SMAA son işlemde), döngü, sabit fizik adımı (60 Hz) + enterpolasyon, `F3` performans katmanı |
| `quality.js` | Kalite ön ayarları, otomatik seçim, dinamik çözünürlük |
| `environment.js` | HDRI yükleme (`RGBELoader` → `PMREMGenerator`), `scene.environment` + arka plan, güneş (DirectionalLight) yönünü HDRI'ye uygun ayarlama, sis |
| `shadows.js` | Kalite ayarına göre gölge: Düşük=yok/tek harita, Orta=1024 tek harita kameraya bağlı, Yüksek/Ultra=`CSM` (3–4 kademe) |
| `postfx.js` | pmndrs `postprocessing` `EffectComposer`: SMAA, Bloom, N8AO (Yüksek+), Vignette, ToneMapping (AgX), renk ayarı |
| `views.js` | **Bölünmüş ekran yöneticisi** (aşağıda) |
| `assets.js` | GLTFLoader (+Meshopt/Draco), KTX2Loader, doku seti yükleyici (`textures/<ad>/albedo|normal|roughness|ao`), önbellek, yükleme ekranı ilerlemesi, eksikte yer tutucu |
| `materials.js` | Oyuncu rengine boyama: modeldeki `Body` malzemesini klonla, `color` ayarla, metalik araba boyası için `MeshPhysicalMaterial` (clearcoat) |
| `physics.js` | Rapier başlatma (`await RAPIER.init()`), dünya oluştur/yok et, yardımcılar (kutu/küp/trimesh çarpıştırıcı), hata ayıklama çizimi (`F4`) |
| `audio.js` | `AudioListener` tek; oyuncu başına konumsal ses kaynakları; ana/efekt/müzik ses seviyesi; tarayıcı otomatik oynatma kilidi için lobide ilk etkileşimde `resume` |
| `particles.js` | GPU-dostu basit parçacık sistemi (duman, toz, kıvılcım) — instanced quad, havuzlu |
| `dispose.js` | Sahneyi gezip geometri/malzeme/doku serbest bırakma |

### 3. Kalite ön ayarları
| | Düşük | Orta (varsayılan) | Yüksek | Ultra |
|---|---|---|---|---|
| Çözünürlük ölçeği | 0.6 | 0.85 | 1.0 | 1.0 × min(DPR,1.5) |
| Gölge | yok | 1024 tek | CSM 3×2048 | CSM 4×2048 |
| AO | yok | yok | N8AO yarım çöz. | N8AO tam |
| Bloom | yok | var | var | var |
| Anizotropi | 2 | 4 | 8 | 16 |
| Bitki yoğunluğu | %30 | %60 | %100 | %100 |
- **Otomatik:** ilk açılışta 3 sn showroom benzeri ölçüm → ortalama kare süresine göre seviye. Sonuç `localStorage`.
- **Dinamik çözünürlük:** 2 sn ortalama kare süresi > 18 ms ise ölçeği 0.05 düşür (alt sınır ön ayarın %70'i), < 12 ms ise artır.
- Lobi ekranında ⚙: kalite seçimi + ses seviyeleri (klavye/fare ile; telefondan değil).

### 4. Bölünmüş ekran — `views.js`
```js
views.setPlayers([id1, id2, ...])   // 1–4
views.getCamera(id)                 // her oyuncunun PerspectiveCamera'sı
views.setOverlay(id, element)       // görünüm üstüne HTML HUD (konumu otomatik)
views.render(scene, composer)       // tüm görünümleri çizer
```
| Oyuncu | Düzen (16:9 ekran) |
|---|---|
| 1 | tam ekran |
| 2 | üst / alt yarı (her biri 16:4.5 — geniş görüş, yarış için doğru seçim) |
| 3 | 2×2 ızgara; 4. çeyrekte oyunun verdiği "bilgi görünümü" (yarışta mini harita + sıralama) |
| 4 | 2×2 ızgara |
- Görünümler arasında 4 px koyu ayraç; her görünümün köşesinde oyuncu rengi şerit + isim.
- Son işleme: tüm görünümler önce **tek render hedefine** scissor ile çizilir, sonra son işleme tüm kareye bir kez uygulanır (4 kat maliyetten kaçın). N8AO görünüm başına kamera gerektirir — Yüksek/Ultra'da görünüm başına uygulanabiliyorsa uygula, olmuyorsa AO'yu bölünmüş ekranda kapat ve raporla.
- HUD'lar HTML/CSS katmanı (canvas üstünde), görünüm dikdörtgenine göre konumlanır.

### 5. Platform taşıma
- Faz 1–2'de yazılmış lobi/menü/sonuç/oda kodu ES modüllerine taşınır; **davranış birebir aynı** kalır.
- Lobi arka planı: yavaş dönen kamera ile showroom sahnesi (HDRI + araba) — "vitrin" etkisi. Kalite Düşük'te statik görüntü.
- Oyun sözleşmesi genişler: `create(api)` içinde `api.engine` (Engine, views, assets, physics, audio, particles, quality) gelir.
  Oyun ayrıca `async preload(api)` tanımlayabilir → platform yükleme ekranı gösterir.
- Kayıt alanlarına eklenenler: `maxPlayers` (3D oyunlarda 4), `splitScreen: true/false`, `assets: [...]` (preload listesi).

### 6. Showroom test sahnesi (`src/games/showroom/`)
- Poly Haven HDRI + asfalt/çim zemin (PBR, tekrarlı doku, anizotropi).
- Ortada `car_01.glb`, her oyuncu kendi renginde bir araba; telefon `steer` ile arabayı kendi ekseninde döndürür, `gas` ile kamera yakınlaşır (sadece motor testi).
- `brake` → önüne fizikli 10 kutu düşer (Rapier).
- Oyuncu sayısına göre bölünmüş ekran, her görünüm kendi arabasına bakar.
- Klavye oyuncusu desteği (Faz 1 kısayolları).

## Kabul kriterleri
1. `npm run dev` ve `npm run build && npm start` ikisi de çalışır; telefon adresi ve kumanda akışı değişmedi.
2. Lobi, menü, sonuç ekranı ve 2D eski yarış Faz 2 sonundaki gibi çalışır (regresyon yok).
3. Showroom: HDRI ışığı, PBR zemin, gölge, bloom görünür; araba oyuncu renginde ve metalik/cilalı görünür.
4. 1, 2, 3, 4 oyunculu bölünmüş ekran doğru düzende; her görünüm kendi kamerasında; HUD doğru köşede.
5. Kalite ön ayarları çalışır, otomatik seçim yapılır, dinamik çözünürlük devrededir; `F3` FPS/kare süresi/draw call/üçgen gösterir.
6. Bir varlık dosyası silinince oyun çökmez, yer tutucu + tek uyarı.
7. Showroom'u 5 kez aç-kapa: `renderer.info.memory.geometries/textures` başlangıç değerine döner.
8. Rapier kutuları düşer ve zemine oturur; `F4` fizik hata ayıklama çizimi açılır.
9. Orta kalite, 4 oyuncu, showroom: geliştiricinin makinesinde ölçülen FPS raporlanır (hedef ≥ 60).
