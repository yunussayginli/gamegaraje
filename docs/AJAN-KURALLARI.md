# Ajan Kuralları (tüm fazlar için geçerli)

Bu dosya her PROMPT'ta referans verilir. Ajan işe başlamadan önce okumalıdır.

## Çalışma şekli
1. **Önce oku, sonra planla.** Sadece PROMPT'ta listelenen dosyaları oku. Planını madde madde yaz ve **onay bekle**.
2. **TODO.md'yi kaynak al.** Sırayı değiştirme; bir maddeyi bitirince `[x]` yap. Kapsam dışı bir ihtiyaç görürsen TODO'nun sonuna `## Önerilen ek işler` altında yaz, kendin yapma.
3. **Alt aşama sonunda dur.** Her `### Aşama` bitince: ne yaptın, nasıl test ettin, sıradaki ne — kısa rapor ver.
4. **Belirsizlikte sor.** Tasarım README'de yoksa varsayım yapma, tek soru sor.

## Kod kuralları
- **Telefon (`public/controller/`):** saf JavaScript, build adımı yok, `<script>` ile yüklenir (değişmez).
- **Oyun ekranı (`screen/`, Faz 3'ten itibaren):** Vite + ES modülleri, saf JavaScript (TypeScript yok), UI framework yok.
  İzinli paketler: `three`, `@dimforge/rapier3d-compat`, `postprocessing`, `n8ao`, `vite`. Sürümler `package.json`'da **sabit** (^ yok).
  Bunların dışında paket için **izin iste**.
- Three.js eklentileri `three/addons/...` yolundan alınır (GLTFLoader, RGBELoader, KTX2Loader, DRACOLoader, CSM vb.).
- Sunucu: Node.js 18+, CommonJS (`require`). Yeni npm paketi eklemek için **izin iste**.
- Arayüz metinleri ve kod yorumları **Türkçe**; değişken/fonksiyon adları İngilizce.
- Mevcut stile uy: 2 boşluk girinti, tek tırnak, noktalı virgül.
- Renkler `public/shared/theme.css` değişkenlerinden (`--hazard`, `--asphalt`, ...). Yeni sabit renk yazma.
- Dosya başına tek sorumluluk; bir dosya ~600 satırı geçecekse böl.

## Dokunma (izin almadan değiştirme)
- `server.js` içindeki HTTPS/sertifika kurulumu ve port mantığı.
- `controller:join` yeniden bağlanma (token) akışı.
- Faz README'sinde "dokunma" diye listelenen her şey.

## 3D kuralları (Faz 3+)
- Tek `WebGLRenderer`; bölünmüş ekran `setViewport/setScissor` ile. Her oyun kendi renderer'ını açmaz, `api.engine`'i kullanır.
- Varlıklar sadece `screen/public/assets/` altından ve `engine.assets` yükleyicisiyle; aynı model iki kez yüklenmez (önbellek).
- Eksik varlık oyunu çökertmez: yer tutucu (gri kutu / düz renk malzeme) + konsolda tek uyarı. Varlık listesi `ASSETS.md`'de.
- Çok tekrar eden nesneler (ağaç, bariyer, mermi, parçacık) `InstancedMesh` ile.
- Oyun bitince/menüye dönünce `dispose()`: geometri, malzeme, doku, fizik dünyası temizlenir — bellek sızıntısı testi yap (oyunu 5 kez aç-kapa, `renderer.info.memory` sabit kalmalı).
- Fizik sabit adım (60 Hz), çizim rAF; ikisi arasında enterpolasyon.

## Performans
- Ekran 60 FPS hedefler; oyun döngüsünde `requestAnimationFrame`, sabit `dt` üst sınırı (0.05 sn).
- 3D'de hedef: **Orta** kalite + 4'lü bölünmüş ekranda orta seviye ekran kartında 60 FPS. Ağır efektler kalite ön ayarına bağlı olmalı.
- Telefon → sunucu girdisi en fazla ~30 Hz, `volatile` ile. Oyun durumu telefona **sadece değişince** gönderilir.
- Oyun her karede yeni nesne/dizi üretmemeli (çöp toplayıcı takılması).

## Test (her aşamada zorunlu)
- `npm start` hatasız açılmalı, tarayıcı konsolunda hata olmamalı.
- Telefonsuz test yolu korunmalı: ekranda `K` (klavye oyuncusu), `Enter` (başlat), `Esc` (lobiye dön).
- 3D'de: `F3` performans katmanı (FPS, kare süresi, draw call, üçgen, bellek) her zaman çalışmalı; raporlarda bu değerleri ver.
- Mümkünse Playwright ile iki sanal telefon (`devices['iPhone 13 landscape']`, `ignoreHTTPSErrors: true`) bağlayıp akışı dene.
- Oyun mantığı için tarayıcısız (Node) bir simülasyon testi yaz: `tests/` klasörü.

## Teslim
- Faz sonunda: değişen dosyalar listesi, nasıl denenir (3–5 adım), bilinen eksikler.
- Proje kökündeki `README.md`'yi yeni özelliklerle güncelle.
