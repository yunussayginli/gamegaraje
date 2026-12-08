# Ajan Kuralları (tüm fazlar için geçerli)

Bu dosya her PROMPT'ta referans verilir. Ajan işe başlamadan önce okumalıdır.

## Çalışma şekli
1. **Önce oku, sonra planla.** Sadece PROMPT'ta listelenen dosyaları oku. Planını madde madde yaz ve **onay bekle**.
2. **TODO.md'yi kaynak al.** Sırayı değiştirme; bir maddeyi bitirince `[x]` yap. Kapsam dışı bir ihtiyaç görürsen TODO'nun sonuna `## Önerilen ek işler` altında yaz, kendin yapma.
3. **Alt aşama sonunda dur.** Her `### Aşama` bitince: ne yaptın, nasıl test ettin, sıradaki ne — kısa rapor ver.
4. **Belirsizlikte sor.** Tasarım README'de yoksa varsayım yapma, tek soru sor.

## Kod kuralları
- Saf JavaScript (ES2020+), **build adımı yok**, framework yok. Tarayıcı dosyaları `<script>` ile yüklenir.
- Sunucu: Node.js 18+, CommonJS (`require`). Yeni npm paketi eklemek için **izin iste**.
- Arayüz metinleri ve kod yorumları **Türkçe**; değişken/fonksiyon adları İngilizce.
- Mevcut stile uy: 2 boşluk girinti, tek tırnak, noktalı virgül.
- Renkler `public/shared/theme.css` değişkenlerinden (`--hazard`, `--asphalt`, ...). Yeni sabit renk yazma.
- Dosya başına tek sorumluluk; bir dosya ~600 satırı geçecekse böl.

## Dokunma (izin almadan değiştirme)
- `server.js` içindeki HTTPS/sertifika kurulumu ve port mantığı.
- `controller:join` yeniden bağlanma (token) akışı.
- Faz README'sinde "dokunma" diye listelenen her şey.

## Performans
- Ekran 60 FPS hedefler; oyun döngüsünde `requestAnimationFrame`, sabit `dt` üst sınırı (0.05 sn).
- Telefon → sunucu girdisi en fazla ~30 Hz, `volatile` ile. Oyun durumu telefona **sadece değişince** gönderilir.
- Oyun her karede yeni nesne/dizi üretmemeli (çöp toplayıcı takılması).

## Test (her aşamada zorunlu)
- `npm start` hatasız açılmalı, tarayıcı konsolunda hata olmamalı.
- Telefonsuz test yolu korunmalı: ekranda `K` (klavye oyuncusu), `Enter` (başlat), `Esc` (lobiye dön).
- Mümkünse Playwright ile iki sanal telefon (`devices['iPhone 13 landscape']`, `ignoreHTTPSErrors: true`) bağlayıp akışı dene.
- Oyun mantığı için tarayıcısız (Node) bir simülasyon testi yaz: `tests/` klasörü.

## Teslim
- Faz sonunda: değişen dosyalar listesi, nasıl denenir (3–5 adım), bilinen eksikler.
- Proje kökündeki `README.md`'yi yeni özelliklerle güncelle.
