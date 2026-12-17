# Faz 4 — Yarış 3D (Gerçekçi, Bölünmüş Ekran)

**Önerilen model:** Opus · **Tahmini boyut:** büyük · **Bağımlı:** Faz 3 · **Varlıklar:** `ASSETS.md` → "Faz 4"

## Oyun
Telefonu direksiyon gibi eğerek sürülen, gerçekçi görünümlü pist yarışı. 1–4 oyuncu bölünmüş ekranda, her oyuncunun
arkadan takip kamerası. Pist boş kalmasın diye **yapay zekâ rakipler** (toplam 6 araca tamamlar, ayarlanabilir).
3 tur, F1 tarzı başlama ışıkları, sıralama, tur süreleri. Kayıt: `id: 'racing3d'`, `name: 'Yarış'`, `controller: 'drive'`,
`maxPlayers: 4`, `splitScreen: true`. Bu faz bitince 2D yarış menüden kaldırılır (kodu silinmez, kayıttan çıkar).

## Kapsam dışı
Birden fazla pist seçimi (veri yapısı hazır olur, tek pist yapılır), gece/yağmur, araç seçimi menüsü (araçlar oyuncu sırasına göre atanır), çevrimiçi.

## Dokunma
`src/engine/` (değişiklik gerekiyorsa önce sor), platform, telefon, sunucu.

## Teknik tasarım

### Dosyalar
```
src/games/racing3d/
  index.js          kayıt + RacingGame3D (yaşam döngüsü, faz makinesi)
  track/
    track_01.json   pist verisi
    TrackBuilder.js spline → yol, bordür, kaçış alanı, arazi, bariyer, ağaç, tribün, başlama portalı
  vehicle/
    Vehicle.js      Rapier ray-cast araç + görsel model eşleme
    tuning.js       tüm araç sabitleri (tek yer)
    ai.js           yapay zekâ sürücü
  race/
    RaceLogic.js    kontrol noktaları, tur, sıralama, ters yön, sonuç
    StartLights.js  5 kırmızı ışık geri sayımı
  fx/
    Skidmarks.js    havuzlu iz şeridi geometrisi
    CarFx.js        lastik dumanı, toz, fren lambası, kıvılcım
    CarAudio.js     motor sesi (devir/vites), kayma, çarpma
  camera/ChaseCamera.js
  hud/Hud.js        görünüm başına HUD + mini harita
tests/sim-racing3d.js
```

### Pist (`track_01.json` + `TrackBuilder.js`)
```json
{ "name": "Garaj Ring", "width": 12, "laps": 3,
  "points": [[x, y, z], ...],          // kapalı spline kontrol noktaları, y = yükseklik (hafif iniş-çıkış)
  "startIndex": 0, "hdri": "day_clear", "aiCount": 4 }
```
- Uzunluk ~1.6–2.2 km; en az 1 uzun düzlük, 1 firkete, 1 S virajı, hafif tepe. Ajan noktaları tasarlar, kuşbakışı görüntüsünü raporlar.
- **Yol:** Catmull-Rom (centripetal) spline → yol boyunca şerit mesh; UV uzunluk boyunca metre bazlı (doku kaymaz); asfalt PBR + hafif kirlilik çeşitliliği için ikinci doku katmanı ya da vertex renk.
- **Bordür:** eğriliği eşik üstü virajlarda iç ve dış kenarda kırmızı-beyaz, hafif yükseltili.
- **Kaçış alanı:** keskin virajların dışında çakıl (sürtünme yüksek, araç yavaşlar).
- **Arazi:** yolun çevresinde heightfield, yola yakın düzleşen gürültü; çim PBR, uzakta doku tekrarı gizleme (iki ölçekli karışım).
- **Kenar:** dış kenarlarda lastik yığını/beton bariyer (statik çarpıştırıcı), düzlükte tribün, başlangıçta portal + ışıklar, dama çizgisi.
- **Ağaçlar:** bariyer dışında, instanced, kalite ayarına göre yoğunluk; uzak ağaçlar için düşük detay (LOD veya billboard).
- Çarpıştırıcılar: yol+arazi tek trimesh/heightfield, bariyerler kutu dizisi.

### Araç fiziği (`Vehicle.js`, `tuning.js`)
- Rapier `DynamicRayCastVehicleController`: şasi gövdesi + 4 tekerlek (ön yönlü, arka çekişli varsayılan).
- Sabitler (başlangıç): kütle 1200 kg, süspansiyon yay 30 / sönüm 4.5, tekerlek sürtünmesi ön 2.2 arka 2.0, maks. motor kuvveti, fren.
- **Oynanabilirlik yardımları** (gerçekçi görünüp kolay sürülsün):
  - hıza göre azalan direksiyon açısı (100 km/s'de %45)
  - aşağı bastırma kuvveti (hızın karesiyle)
  - takla önleme: devrilme eğilimi düzeltici tork + ağırlık merkezi düşük
  - çekiş kontrolü (yüksek patinajda gaz kesilir) ve isteğe bağlı drift yardımı
  - ekranda da hafif direksiyon yumuşatma (telefon gürültüsüne karşı)
- **Otomatik kurtarma:** araç 2 sn ters/yan yatmışsa veya 4 sn pist dışında takılıysa → son geçilen kontrol noktasına yön doğru ışınlanır (kısa yanıp sönme).
- Görsel: modeldeki `wheel_FL/FR/RL/RR` düğümleri süspansiyon/dönüş/yönle hareket eder; gövde hafif yalpalar.
- `F5` ayar paneli (lil-gui): tuning.js değerlerini canlı değiştir + JSON kopyala. (lil-gui paketine izin var.)
- Hız: km/s göstergesi gerçek değer; tepe hız ~190 km/s.

### Yapay zekâ (`ai.js`)
- Pist spline'ından ideal hat (viraj iç kenarına kayık) + eğriliğe göre hedef hız.
- Önündeki noktaya bakarak direksiyon, hedef hıza göre gaz/fren; yan araçtan kaçınma (basit ışın testi).
- Zorluk: Kolay/Orta/Zor → hedef hız çarpanı 0.85/0.93/1.0 + hata gürültüsü. Varsayılan Orta. Lobi ayarı: rakip sayısı 0–5, zorluk.

### Yarış mantığı
- Kontrol noktaları spline boyunca ~her 20 m; tur sayımı 2D sürümdeki ilerleme mantığıyla (kestirme engelli).
- Sıralama: tur + spline ilerlemesi. Ters yön: 3 sn ters gidince HUD'da "TERS YÖN".
- Başlama: 5 kırmızı ışık 1'er sn yanar, 0.5–1.5 sn rastgele bekleme, söner = start. Erken gaz cezası yok (sadece motor sesi).
- Bitiş: ilk bitirenden sonra 30 sn veya tüm insan oyuncular bitirince. Biten oyuncunun görünümü sinematik yörünge kamerasına geçer.
- Sonuç: standart `results`, `label`: toplam süre + en iyi tur. Yapay zekâ araçları sonuç listesinde "(YZ)" etiketli.

### Kamera (`ChaseCamera.js`)
- Arkadan yay-sönümlü takip (mesafe 6.5 m, yükseklik 2.2 m), hıza göre FOV 60°→75°, virajda hafif dışa kayma, ileriye bakış.
- Çarpışma/çakılda hafif sarsıntı. Kamera duvar içine girerse öne çekilir (ışın testi).

### Efektler ve ses
- Kayma miktarına göre lastik dumanı + yerde iz (havuzlu, en fazla N segment, eskiler solarak silinir).
- Çakıl/çimde toz. Bariyere sert çarpmada kıvılcım + `crash` + telefona titreşim.
- Fren lambası: modelde `BrakeLight` malzemesi varsa emissive artır; yoksa arka tarafa küçük emissive yüzey ekle.
- Motor: simüle devir (6 vites, otomatik), `engine_loop` playbackRate devirle; vites geçişinde kısa düşüş. Kayma sesi kayma miktarıyla.
- Bölünmüş ekranda ses: her insan oyuncunun motoru kendi görünümünün ekran konumuna göre stereo panlanır; YZ araçları konumsal ve daha kısık.

### HUD (görünüm başına)
- Sol üst büyük sıra `2/6`, altında `TUR 2/3`; sağ alt hız göstergesi (dijital + yay çubuğu); tur süresi / en iyi tur; mini harita (tek oyuncuda köşe, 3 oyuncuda 4. çeyrek, 2/4 oyuncuda ekran ortası küçük ortak harita).
- Telefon HUD'u: sıra + tur (Faz 1 `setControllerHud`), çarpmada titreşim.

## Kabul kriterleri
1. Menüde "Yarış" (3D); 1–4 oyuncu ile bölünmüş ekran doğru, YZ araçlar yarışır.
2. Pist kuşbakışı ve araç içi görüntüleri gerçekçi: PBR asfalt, bordür, çakıl, çim, ağaç, bariyer, tribün, HDRI gökyüzü, gölgeler (ekran görüntüleri).
3. Telefonla eğerek sürüş kontrol edilebilir: 1 turu pistten çıkmadan tamamlamak acemi biri için mümkün (sen test edeceksin).
4. Araç devrildiğinde/takıldığında otomatik kurtarılır; bariyerlerden geçilemez.
5. Tur sayımı, sıralama, ters yön, başlama ışıkları, bitiş ve sonuç doğru; kestirme ile tur sayılmaz.
6. Motor sesi devirle değişir, kayma/çarpma sesleri ve duman/iz efektleri çalışır.
7. Orta kalite, 4 oyuncu + 2 YZ: ölçülen FPS raporlanır (hedef ≥ 60); Düşük kalitede zayıf makinede oynanabilir.
8. `tests/sim-racing3d.js`: tarayıcısız (Rapier Node'da çalışır) 6 YZ araç 3 tur bitirir, sonuç üretir, takılan araç kurtarılır.
9. 5 kez yarış aç-kapa sonrası bellek sabit; 2D yarış menüden kalktı.
