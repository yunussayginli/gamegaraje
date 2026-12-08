# Faz 3 — Oyun: Uçak Savaşı (İt Dalaşı)

**Önerilen model:** Opus · **Tahmini boyut:** büyük · **Bağımlı:** Faz 1 (kayıt, `flight` düzeni), Faz 2 (`GGSensors`)

## Oyun fikri
Ortak ekranda yukarıdan görünen, kenarları birbirine bağlı (sağdan çıkan soldan girer) bir gökyüzü arenası.
Uçaklar **hiç durmaz**; telefonu direksiyon gibi çevirerek dönersin, öne-arkaya yatırarak hız ayarlarsın,
ateş tuşuyla makineli tüfek, BOOST ile kısa hızlanma. En çok düşüren kazanır.

- Oyuncu: 1–8. 2'den az oyuncuda arenaya **bot uçaklar** eklenir (oyun tek başına da oynanabilsin).
- Maç: **3 dakika** veya **10 düşürme** (önce hangisi). Ayar: süre 2/3/5 dk, hedef 5/10/15.
- Kayıt: `id: 'planes'`, `name: 'Uçak Savaşı'`, `controller: 'flight'`.

## Kapsam dışı
Takım modu, farklı uçak tipleri, ses (ayrı faz), çevrimiçi oyun.

## Dokunma
Platform dosyaları (`screen.js`, `registry.js`, sunucu) — sadece oyunu kayıt etmek dışında. Diğer oyunlar.

## Teknik tasarım

### Dosyalar
```
public/screen/games/planes/
  planes.js        PlanesGame sınıfı + GG.registerGame (giriş noktası)
  world.js         arena, kenar sarma, bulutlar, kamera (sabit, tüm arena görünür)
  plane.js         uçak fiziği ve durumu
  weapons.js       mermi havuzu, isabet testi
  bots.js          basit yapay zekâ
  powerups.js      güçlendirmeler
  render.js        tüm çizimler (uçak, mermi, parçacık, HUD)
public/controller/layouts/flight.js   Faz 1 iskeleti doldurulur
tests/sim-planes.js
```
`screen/index.html`'e script etiketleri eklenir (sıra: registry → planes/* → planes.js en son).

### Dünya
- Mantıksal boyut 1920×1080, ekrana sığdırılır (yarıştaki `view` ölçekleme yaklaşımı).
- Kenar sarma: konum `x = (x + W) % W`. Uçak kenara yakınsa karşı kenarda da **hayalet kopyası** çizilir.
- Arka plan: gök mavisi gradyan + yavaş kayan, yarı saydam bulut katmanları (önceden çizilmiş canvas'lardan).

### Uçak fiziği (her kare, dt)
| Değer | Varsayılan |
|---|---|
| hız aralığı | 160 – 360 birim/sn (pitch ile), BOOST anında 520 |
| dönüş hızı | 2.6 rad/sn × roll; yüksek hızda %30 azalır |
| BOOST | 1.2 sn, yeniden dolma 4 sn |
| can | 100; mermi 9 hasar |
| yeniden doğma | 2.5 sn sonra, en uzak güvenli noktada, 1.5 sn dokunulmazlık (yanıp söner) |

- `roll` (-1..1) dönüşü, `pitch` (-1..1) hedef hızı belirler; hız hedefe yumuşak yaklaşır.
- Uçaklar birbirine çarparsa ikisi de 35 hasar alır, birbirinden itilir.

### Silahlar
- Mermi **havuzu** (ör. 600 adet, her karede yeni nesne yok). Atış hızı 9/sn, mermi hızı 900, ömür 0.7 sn, kenar sarmalı.
- Isabet: nokta–daire testi (uçak yarıçapı 18). Kendi mermisi kendine değmez.
- Hasar alınca telefona `vibrate` (40 ms), düşürülünce (300 ms); düşüren telefona HUD'da "+1 ✈".

### Güçlendirmeler (her 12 sn'de bir, arenada en fazla 2 tane)
| Tür | Etki | Süre |
|---|---|---|
| Hızlı ateş | atış hızı ×2 | 8 sn |
| Kalkan | ilk 3 isabeti yok sayar | 10 sn |
| Tamir | +50 can | anlık |
Üstünden geçince alınır; telefon HUD'unda simge + kalan süre.

### Botlar
- Durum makinesi: `avla` (en yakın düşmana yönel, açı < 12° ve mesafe < 500 ise ateş) / `kaç` (can < 30) / `gez`.
- Zorluk: dönüş tepkisine rastgele gecikme ve ±%15 hata. Bot adları "Bot-1"…, gri tonlarda renk.
- Gerçek oyuncu katılınca bot sayısı azalır (toplam en az 2 uçak).

### Çizim ve efektler
- Uçak: üstten bakış basit gövde + kanat + kuyruk, oyuncu rengi; isim etiketi + küçük can çubuğu.
- Duman izi: hasarlı uçak (can < 40) arkasında gri parçacık. Patlama: turuncu-sarı parçacık halkası.
- Parçacıklar da havuzdan (ör. 800).
- HUD: üstte kalan süre, sağda skor tablosu (düşürme / düşme), maç sonu 3-2-1 sayacı yok, direkt sonuç.

### Telefon `flight` düzeni
- Sol yarı: eğme göstergesi (yapay ufuk: roll ile dönen, pitch ile kayan çizgi). Dokunmatik modda sol yarı sanal analog (x=roll, y=pitch).
- Sağ: büyük **ATEŞ** (basılı tutunca sürekli ateş), üstünde küçük **BOOST** (dolum halkası).
- HUD: can çubuğu, skor, aktif güçlendirme simgesi, düşürülünce "2.5 sn sonra dönüyorsun".
- Girdi: `{ roll, pitch, fire, boost }`; `fire` sürekli eksen olarak gider (basılı durum), BOOST `action` olayı.

### Sonuçlar
`results`: düşürme sayısına göre sıralı, eşitlikte daha az düşen önde; `label: "7 düşürme · 2 düşme"`.

## Kabul kriterleri
1. Menüde "Uçak Savaşı" kartı ve thumbnail'i görünür; seçince telefonlar `flight` düzenine geçer.
2. Tek oyuncu + botlar oynanabilir; botlar ateş eder ve düşürülebilir.
3. 4 oyunculu (Playwright sanal telefonlar veya klavye + telefon) maçta 60 FPS'ye yakın (performans sekmesinde kare süresi < 16 ms ortalama).
4. Kenar sarma kusursuz: uçak ve mermi geçişinde zıplama yok, hayalet kopya görünür.
5. Süre veya hedef düşürmede maç biter, sonuç ekranı doğru sıralı.
6. Güçlendirmeler çıkar, alınır, telefon HUD'unda görünür ve süresi dolar.
7. `tests/sim-planes.js`: 2 bot + 2 rastgele girdili oyuncu, 3 dk simülasyon hatasız biter, sonuç üretir; havuz taşması olmaz.
8. Yarış ve diğer oyunlar etkilenmez.
