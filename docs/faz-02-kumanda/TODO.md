# Faz 2 — TODO

### Aşama A — Sensör modülü
- [x] `public/controller/sensors.js` (`GGSensors`): yerçekimi → ekran ekseni, roll + pitch, otomatik işaret
- [x] Düşük geçiren filtre + tepki eğrisi (README §2)
- [x] "Telefon düz" belirsizlik durumu ve uyarı bayrağı
- [x] `drive.js` ve `flight.js` düzenlerini `GGSensors` kullanacak şekilde güncelle; düzenlerde doğrudan `devicemotion` kalmasın
- [x] İzin isteği hâlâ "Garaja gir" dokunuşunda — kontrol et
- [x] `tests/sensors.test.js`: sahte ivme değerleriyle 4 ekran açısı × 2 işaret için roll yönü doğru mu (Node)

### Aşama B — Ayarlar ve kalibrasyon
- [x] Lobide ⚙ düğmesi → `settings.js` paneli
- [x] Canlı önizleme (roll çemberi, pitch çubuğu)
- [x] 3 adımlı kalibrasyon sihirbazı
- [x] Hassasiyet, ölü bölge, yumuşatma, ters çevirme, kontrol tipi, titreşim ayarları
- [x] `localStorage` (`gg_settings`) kaydet/yükle, try/catch
- [x] İzin reddi → dokunmatik mod + tek seferlik açıklama

### Aşama C — Gecikme
- [x] `server.js`: `gg:ping` ack (tek satır, başka değişiklik yok)
- [x] Telefon RTT ölçümü (2 sn), HUD sinyal noktası
- [x] `input.rtt` → ekranda oyuncu kartı sinyal ikonu

### Aşama D — Yön, uyanıklık, debug
- [x] Yatay çevir katmanı tüm düzenlerde
- [x] iOS "Ana ekrana ekle" tek seferlik ipucu
- [x] `public/controller/debug.html` (ham değerler, Hz, RTT)

### Aşama E — Test ve teslim
- [x] Playwright: sahte `devicemotion` olayları (`page.evaluate` ile `dispatchEvent`) göndererek direksiyonun ekrana ulaştığını doğrula
- [x] Gerçek cihaz test listesi yaz (kullanıcı için): Android + iPhone, iki yatay yön, kalibrasyon
- [x] Kök README'de "Kumanda ayarları" bölümü

## Önerilen ek işler
