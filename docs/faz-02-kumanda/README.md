# Faz 2 — Kumanda: Sensör, Kalibrasyon, Gecikme

**Önerilen model:** Sonnet · **Tahmini boyut:** orta · **Bağımlı:** Faz 1 (düzen sistemi)

## Amaç
Telefonun gerçek cihazlarda (Android Chrome + iPhone Safari) **güvenilir ve akıcı** bir kumanda olması.
Eğme ile sürüş/uçuş hissinin iyi olması, ayarların kişiye göre yapılabilmesi ve gecikmenin ölçülebilmesi.

## Kapsam dışı
Yeni oyun, sunucu mimarisi, ekran tarafı oyun mantığı (sadece gecikme göstergesi eklenir).

## Dokunma
- iOS `DeviceMotionEvent.requestPermission()` çağrısı **kullanıcı dokunuşu içinde** kalmalı ("Garaja gir").
- Faz 1 düzen sözleşmesi (`mount/unmount/readInput/onHud`).

## Teknik tasarım

### 1. Ortak sensör modülü — `public/controller/sensors.js`
Tüm düzenler sensöre bu modülden erişir; `devicemotion`/`deviceorientation` dinleyicisi tek yerde olur.
```js
GGSensors.start()            // izin + dinleyici (dokunuş içinde çağrılır)
GGSensors.available          // bool — 1.5 sn içinde veri geldi mi
GGSensors.roll  // derece, direksiyon ekseni (yatay tutuşta sağa çevir = +)
GGSensors.pitch // derece, öne/arkaya yatırma (ekranı kendinden uzaklaştır = +)
GGSensors.calibrate()        // mevcut duruşu sıfır kabul et (roll ve pitch)
GGSensors.settings           // { sensitivity, deadzone, smoothing, invertRoll, invertPitch }
```
- Kaynak: `accelerationIncludingGravity` (yerçekimi vektörü), ekran yönüne göre döndürülür (v0.1'deki `screenAngle()` mantığı).
- iOS/Android eksen işareti farkı: v0.1'deki otomatik işaret tespiti korunur, ayrıca ayarlardan elle ters çevirme.
- **Yumuşatma:** üstel düşük geçiren filtre, `smoothing` 0–0.9 (varsayılan 0.35). Gecikme eklememesi için 0.6 üstü önerilmez.
- Telefon tamamen düz yatırılınca (yerçekimi ekran düzlemine dik) roll belirsizleşir: son geçerli değeri tut, HUD'da "Telefonu biraz dik tut" uyarısı.
- `deviceorientation` (gyro) varsa roll için onu tercih etme seçeneği: ayarlarda "Kaynak: İvmeölçer / Jiroskop". Varsayılan ivmeölçer (sürüklenme yok).

### 2. Tepki eğrisi
`çıktı = sign(d) * ((|d| - ölü bölge) / (maxAçı - ölü bölge)) ^ üs`, sonra [-1, 1]'e kırp.
- `sensitivity` → maxAçı: Düşük 45°, Orta 35° (varsayılan), Yüksek 25°.
- Üs 1.0–1.6 (varsayılan 1.25): küçük eğimlerde hassas, büyüklerde hızlı.

### 3. Ayarlar ekranı — `public/controller/settings.js`
Lobide ⚙ düğmesi ile açılır, oyun sırasında açılmaz.
- Canlı önizleme: direksiyon çemberi + yatay çubuk (roll), dikey çubuk (pitch)
- **Kalibrasyon sihirbazı:** 1) "Telefonu rahat tuttuğun gibi tut" → 3 sn sabit bekle, ortala 2) "Sonuna kadar sağa çevir" → maksimum açıyı önerir 3) Kaydet
- Hassasiyet (3 seviye), ölü bölge (0–10°), yumuşatma, ters çevirme anahtarları, kontrol tipi (Eğme / Dokunmatik)
- Titreşim aç/kapa (iOS'ta "Bu cihaz desteklemiyor" yazısı)
- Tüm ayarlar `localStorage`'da (`gg_settings`), try/catch ile

### 4. Gecikme ölçümü
- Telefon her 2 sn sunucuya `gg:ping` (ack ile) gönderir, RTT hesaplar.
- Sunucuda `socket.on('gg:ping', (t, ack) => ack(t))` — **tek eklenen sunucu kodu**.
- Telefon HUD köşesinde küçük nokta: yeşil < 40 ms, sarı < 90 ms, kırmızı üstü. Dokununca ms değeri.
- Ekrana oyuncu başına RTT bildirimi (`input` içinde `rtt` alanı, 2 sn'de bir) → lobide oyuncu kartında sinyal ikonu.

### 5. Ekran yönü ve uyanık tutma
- Android: tam ekran + `screen.orientation.lock('landscape')` (v0.1'de var) — hatalar yutulur.
- iOS: kilit yok; dikey tutulunca tam ekran "Telefonu yatay çevir" katmanı (v0.1'de var) tüm oyun düzenlerinde çalışmalı.
- `wakeLock` — sayfa görünür olunca yeniden iste (v0.1'de var), iOS 16.4+ destekler.
- "Ana ekrana ekle" ipucu (iOS'ta adres çubuğu gizlenir): lobide bir kez gösterilen kapatılabilir not.

### 6. Hata ayıklama sayfası — `public/controller/debug.html`
Ham ivme x/y/z, ekran açısı, hesaplanan roll/pitch, filtreli çıktı, örnekleme hızı (Hz), RTT. Gerçek cihazda sorun bildirmek için ekran görüntüsü alınacak sayfa.

## Kabul kriterleri
1. Android Chrome ve iPhone Safari'de eğme ile direksiyon doğru yönde çalışır (sağa çevir = sağa döner), her iki yatay yönde (şarj girişi solda/sağda).
2. Kalibrasyon sihirbazı sonrası düz tutulan telefonda araç düz gider (|steer| < 0.03).
3. Ayarlar sayfa yenilense de korunur.
4. Sensör izni reddedilirse dokunmatik moda düşülür ve kullanıcıya bir kez açıklanır.
5. RTT göstergesi çalışır; ekrandaki lobide oyuncu sinyal ikonu görünür.
6. `debug.html` gerçek cihazda değerleri ≥ 50 Hz günceller.
7. Faz 1'in tüm kabul kriterleri hâlâ geçer.
