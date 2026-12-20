# Sky Combat M6 ölçümleri

## M6.6 · Ses çıkışı

17 Aralık 2026 · Başsız Chrome 159, yerel ekran ve HTTPS kumandalar. Geçici test kopyasında ortak sıkıştırıcı çıkışından 48 kHz tek kanallı PCM kaydedildi. Aşağıdaki değerler tam ölçeğe göre mutlak örnek tepesidir. İki kayıtta da kırpılma saptanmadı.

| Pilot | Deneme | Süre | Tepe |
|---|---|---|---|
| 2 | Geri sayım, kilit, füze, karşı tedbir, ateş, imha, yeniden doğuş, sonuç | 13,74 sn | 0,625 |
| 8 | Ortak motor, düşük gazdan art yakıcıya geçiş, eşzamanlı ateş | 6,57 sn | 0,635 |

İki pilotta silahlar tarayıcı kumandası ve maç girdisiyle çalıştırıldı. Yeniden doğuştan sonra sonuç ekranı için maç saati ileri alındı. Sekiz pilotta aynı anda verilen gazla türbin oynatma hızı 0,82× → 1,31× oldu. Dört Ogg toplam 267.863 bayt, her maçta dosya başına tek istek. Sessizde ve duraklatmada ölçülen çıkış sıfırdı. Dört dosyaya da bozuk veri verildiğinde sentez yedeği duyulabilir düzeyde sinyal üretti.

Beş ardışık iki pilotlu maçta her açılışta 46 geometri ve 16 doku görüldü. Lobiye her dönüşte `AudioContext.state` kapalıydı ve WebGL bağlamı bırakıldı. Eski çizicinin sayaçları 0 geometri ve 1 dokuda kaldı, maçlar arasında artmadı.

Kayıtlar dinlendi. Kritik hasar ve yenilgi ezgisi ayrıca test durumuyla dinlendi. Fiziksel hoparlör, TV ve uzun süreli döngü değerlendirmesi yapılmadı. [Otomatik test](../tests/sky-audio.test.js) olay sırasını, ses sınırını ve zamanlamayı sınar. Dinleme için iki pilotla sesi açıp kilit sonrası füze ve karşı tedbiri tetikle, ateşle imhayı ve yeniden doğuşu izle. Ses düzeylerini ayrı ayrı sıfırla, lobiye dön ve yeniden gir.

## M6.5 · Uçuş ve çatışma efektleri

17 Aralık 2026 · Başsız Chrome, Yüksek, 1600×900, sessiz, yerel HTTPS kumandalar. [Ölçüm betiği](../tools/profile-sky.js) her oyuncu sayısında bölünmüş ekranda 3,2 saniye çalıştı. İlk iki sütun grubu girdi olmadan, geri sayımdan 700 ms sonra aynı rotada yapılan iki koşuyu karşılaştırır. Her koşuda 2, 4, 6 ve 8 pilot için ayrı maç açılıp lobiye dönüldü.

| Pilot · iç çözünürlük | M6.4 FPS (`916ac74`) | M6.5 FPS | Yük altında FPS | Ort. kare / p95 ms | Ort. GPU ms | Çizim / parçacık |
|---|---|---|---|---|---|---|
| 2 · 1600×900 | 69,34 | 67,63 | 64,04 | 15,62 / 20,9 | 10,48 | 100 / 94 |
| 4 · 1600×900 | 59,22 | 56,23 | 53,11 | 18,83 / 27,8 | 12,47 | 197 / 162 |
| 6 · 1536×864 | 53,92 | 52,17 | 46,03 | 21,72 / 27,9 | 12,78 | 226 / 208 |
| 8 · 1440×810 | 52,99 | 53,61 | 43,01 | 23,25 / 27,9 | 12,50 | 279 / 375 |

Son dört sütun ayrı bir yük koşusuna aittir. Geçici test kopyasında tüm uçaklar 2450 m'de, 166 m/sn hızda, 110 m aralıkla aynı yöne yerleştirildi. Her 80 ms'de tam gaz, HIZ, 0,86 yatış, ATEŞ ve karşı tedbir girdisi verildi. İlk 700 ms ve ekran yakalama sonrasında 138–205 kare ölçüldü. Çizim ve parçacık sayıları son gösterge örneğidir. Görülen arazi ve uçaklar değiştiği için FPS farkından yalnız efekt maliyeti çıkarılamaz. Kısa koşularda 6–8 görünümde 60 FPS korunamadı.

## M6.4 · Atmosfer, bulutlar ve ışık

14 Aralık 2026 · M6.3 (`2aaa67d`) → M6.4. İki ayrı geçici kopyada art arda aynı [ölçüm betiği](../tools/profile-sky.js) çalıştırıldı. Başsız Chrome 158, 1600×900, Yüksek, sessiz. Yerel HTTPS kumandalar sırayla eklendi. İki pilotta ortak kamera görüntüsünden sonra bölünmüş görünüme dönüldü. Her satırda geri sayımın bitiminden 700 ms sonra 3,2 saniye, girdi olmadan 178 kare ölçüldü.

| Pilot · iç çözünürlük | FPS | Ort. kare ms | Kare p95 ms | Ort. GPU ms | Çizim | Açılış sn |
|---|---|---|---|---|---|---|
| 2 · 1600×900 | 55,36 → 55,36 | 18,06 → 18,06 | 18,6 → 18,6 | 6,07 → 5,45 | 92 → 92 | 2,10 → 2,47 |
| 4 · 1600×900 | 55,38 → 55,36 | 18,06 → 18,06 | 18,6 → 18,8 | 5,96 → 6,41 | 181 → 181 | 0,67 → 0,61 |
| 6 · 1536×864 | 55,43 → 55,47 | 18,04 → 18,03 | 18,6 → 18,5 | 3,16 → 5,66 | 242 → 242 | 0,71 → 0,81 |
| 8 · 1440×810 | 55,43 → 55,33 | 18,04 → 18,07 | 18,5 → 18,6 | 4,88 → 5,10 | 302 → 302 | 0,77 → 0,71 |

Son F3 örneklerinde 15 → 16 doku, M6.4'te sırasıyla 359.941 / 731.775 / 973.221 / 1.213.991 üçgen görüldü. Dört çıkışta WebGL bağlamı kapandı. Eş kamera pozunda tek ve çift görünüm aynı sayıda uçak gölge çizimi yaptı. Ekran yarıları arasında kanal başına 5/255'i aşan fark görülmedi.

Kare aralıkları 18 ms civarında toplandı. Bu kısa koşu 60 FPS'yi veya uzun maç performansını doğrulamaz. 13 Aralık'ta Intel UHD ile ayrı bir denemede hem M6.3 hem ara sürüm sekiz pilotta yaklaşık 6,9 FPS'ye kadar düştü. Nedeni kesinleşmedi. Farklı oturumlar arasındaki değerler doğrudan kıyaslanamaz.

### Bulut ve gölge maliyeti

[Atmosfer ölçümünü](../tools/profile-sky-atmosphere.js) açık lobide Chrome DevTools Snippets üzerinden üç kez çalıştır. İki sabit açı, aynı uçaklar, 1600×900, Yüksek. Her ayarda 20 ısınma ve 90 ölçüm karesi. Aşağıdaki değerler üç koşunun ortalama GPU sürelerinin ortancası ve aralığıdır. Tekrar koşularında Chrome, NVIDIA GeForce RTX 3050 Ti Laptop GPU ve ANGLE D3D11 bildirdi.

| Bulut örneği | Gölge | Ortanca ms | En düşük–yüksek ms |
|---:|---:|---:|---:|
| 0 | 1024² | 3,73 | 3,30–3,98 |
| 3 | 1024² | 4,95 | 4,18–5,10 |
| 5 | 1024² | 5,73 | 4,95–5,78 |
| 7 | 1024² | 5,08 | 5,00–6,19 |
| 9 | 1024² | 5,27 | 5,06–5,91 |
| 16 | 1024² | 5,58 | 5,00–7,08 |
| 9 | Kapalı | 6,15 | 6,12–6,53 |
| 9 | 512² | 4,06 | 3,96–4,26 |
| 9 | 2048² | 6,00 | 5,05–6,01 |

Sıfır örnek yalnız gökteki bulut çizimini kapatır. Yüzey gölgesi ve HDR yansıması kalır. 1024² haritada 9 örneğin ölçülen farkı +1,54 ms. Yüksek ayarda yakın bulut ayrıntısı için 9, Ultra'da 16 örnek seçildi. Bölünmüş ekranda 3–4 görünümde 7, daha fazlasında 5 örnekle iş sınırlandı. Küçük farklar koşular arası değişkenlik içinde kalıyor. 512² harita iki karede bir yenilenir. Tek bir ayarın her koşulda daha hızlı olduğu sonucu çıkarılamaz. İlk Düşük geçişinde F3 anlık 5,2 FPS gösterdi. Tekrarda 55,1 FPS görüldü.

## M6.3 · Mountain Valley

13 Aralık 2026 · M6.2 → M6.3. Yerel başsız Chrome, 1600×900 ekran, Yüksek, ses kapalı. Aynı bilgisayarda 2/4/6/8 sanal kumanda sırayla bağlandı. İki pilotta önce V ile ortak görüntü alınıp bölünmüş görünüme dönüldü. Her satırda geri sayımdan 700 ms sonra [3,2 saniyelik ölçüm](../tools/profile-sky.js) bir kez yapıldı. Girdi yoktu. Süreler tüm sahneye, çizimler ve üçgenler son F3 örneğine ait.

| Pilot · iç çözünürlük | FPS | Ort. kare ms | Kare p95 ms | Ort. GPU ms | Çizim | Üçgen | Açılış sn |
|---|---|---|---|---|---|---|---|
| 2 · 1600×900 | 66,5 → 70,3 | 15,03 → 14,23 | 20,9 → 20,8 | 10,97 → 10,05 | 79 → 92 | 823.013 → 359.961 | 1,27 → 1,63 |
| 4 · 1600×900 | 60,3 → 56,6 | 16,59 → 17,67 | 20,9 → 20,9 | 12,27 → 12,80 | 166 → 181 | 1.552.059 → 731.699 | 0,49 → 0,71 |
| 6 · 1536×864 | 54,4 → 48,3 | 18,40 → 20,70 | 27,7 → 27,8 | 12,36 → 13,30 | 223 → 243 | 1.771.153 → 976.453 | 0,48 → 0,63 |
| 8 · 1440×810 | 57,0 → 53,1 | 17,53 → 18,83 | 27,7 → 27,8 | 12,33 → 12,53 | 294 → 302 | 2.110.255 → 1.213.895 | 0,45 → 0,65 |

Açılış menü seçiminden hazır ekrana kadar geçen süredir. İlk satır soğuk başlangıcı içerir. Yeni sürümde JS yığını sırasıyla 30,4 / 35,3 / 43,7 / 42,2 MiB. Her maçta tek GLB ve iki JPEG gözlendi. Ayrı beş açılışta aynı an ve iki kamerada 46 geometri ve 15 doku görüldü. Her çıkışta WebGL bağlamı kapandı. Bunlar GPU belleği veya uzun oturum sızıntı ölçümü değildir.

Sabit kamera ile yalnız vadi çizildiğinde (59°, 16:9) alçak batı uçuşunda 391.246 → 134.586, yüksekten 388.082 → 160.054, dağa yaklaşırken 417.842 → 149.938, doğuya bakarken 401.282 → 153.850 üçgen görüldü. Sırasıyla kamera ve hedef koordinatları (x, y, z) metre cinsindendir.

```text
(800, 220, 2530)    → (-1800, 160, 2360)
(-2450, 2690, 3030) → (800, 320, -1200)
(-2180, 1220, 500)  → (500, 1450, -850)
(-1550, 890, 2330)  → (1700, 560, 2470)
```

Üçgen yükü azaldı. Daha çok çizim çağrısı ve ek yüzey örneklemesiyle 4–8 pilotta ortalama hız geriledi. Bu kısa örnekler yoğun maç performansını göstermez.

## M6.2 · Uçak karşılaştırması

13 Aralık 2026 · Intel UHD Graphics, Chrome başsız, Yüksek, 1600×900, yerel sanal telefonlar. İlk satırda ortak kameranın görüntüsü alındıktan sonra bölünmüş görünüme dönüldü. İkinci satırda iç çözünürlük 1440×810. Geri sayımdan 700 ms sonra [ölçüm betiği](../tools/profile-sky.js) 3,2 saniye çalıştı. Ateş ve yön girdisi yoktu. Solda önceki Mk II, sağda [Tevy uyarlaması](ASSET_LICENSES.md) var.

| Pilot | FPS | Kare p95 ms | Ort. GPU ms | Çizim | Üçgen | Açılış sn |
|---:|---|---|---|---|---|---|
| 2 | 80,3 → 73,2 | 14,1 → 20,9 | 8,94 → 9,99 | 85 → 79 | 713.676 → 822.133 | 0,99 → 1,17 |
| 8 | 59,0 → 54,4 | 27,8 → 27,8 | 11,18 → 12,62 | 429 → 294 | 1.768.184 → 2.110.375 | 0,46 → 0,50 |

Maç başına tek GLB isteği 382.888 bayttan 1.730.732 bayta çıktı. Yakında 39.821, uzakta 3.088 üçgen çizilir. Üç uçak haritası RGBA8 ve mip düzeyleriyle yaklaşık 32 MiB tutar, tüm pilotlar bunları paylaşır. Beş maçlık ayrı açılış testinde iki kamera için her seferinde 40 geometri ve 13 doku görüldü. Kare başına çizim çağrıları azalırken geometri yükü arttı. Sekiz pilotta 60 FPS sağlanmadı. Diğer bölümlerdeki ölçümler farklı çözünürlük ve oyun koşullarına aittir.

## İlk M6 karşılaştırması

13 Aralık 2026 · Windows, Intel UHD Graphics 0x9A60, ANGLE D3D11, başsız Chrome 158.0.8127.109, 1920×1080, DPR 1. Karşılaştırma M5'in son gösterge düzeni ile M6 Yüksek arasında yapıldı. Her iki sürümde de tek ekran, bölünmüş kameralar ve aynı makinede Playwright ile yönetilen ayrı telefon sayfaları kullanıldı. Ses kapalıydı.

## Aynı senaryonun sonuçları

Okun solunda M5, sağında M6 var. Kare süresi, ardışık `requestAnimationFrame` zaman damgaları arasındaki farktır. `tick` simülasyon, gösterge ve çizim komutlarının eşzamanlı tarayıcı çağrı süresidir.

| Pilot | İç çözünürlük | FPS | Ort. kare ms | p95 ms | Ort. tick ms | Hazır olma sn |
|---:|---|---|---|---|---|---|
| 2 | 1920×1080 | 32,0 → 32,0 | 31,25 → 31,25 | 31,7 → 31,7 | 1,47 → 1,85 | 0,97 → 1,28 |
| 4 | 1728×972 | 32,0 → 32,0 | 31,25 → 31,25 | 31,7 → 31,7 | 1,49 → 1,82 | 0,50 → 0,60 |
| 6 | 1536×864 | 32,0 → 32,0 | 31,25 → 31,25 | 31,7 → 31,7 | 1,62 → 2,18 | 0,50 → 0,64 |
| 8 | 1440×810 | 31,7 → 32,0 | 31,56 → 31,25 | 31,7 → 31,6 | 1,88 → 2,45 | 0,50 → 0,68 |

| Pilot | Çizim | Üçgen | JS yığını MiB | M6 parçacık | M6 GPU ort. / p95 ms |
|---:|---|---|---|---:|---|
| 2 | 20 → 42 | 892 444 → 705 692 | 23 → 36 | 64 | 13,14 / 14,84 |
| 4 | 65 → 95 | 2 064 000 → 1 314 072 | 34 → 35 | 292 | 13,18 / 14,52 |
| 6 | 78 → 124 | 2 243 572 → 1 432 420 | 31 → 30 | 374 | 11,68 / 13,14 |
| 8 | 107 → 163 | 2 574 856 → 1 659 952 | 58 → 26 | 176 | 11,97 / 13,40 |

F3 değerleri son örneğe aittir. Kamera yönü ve elenme anı sayıları etkiler. Geometri sayısı 14'ten 43–46'ya, doku sayısı 4'ten 13'e çıktı. M5'te parçacık sayacı yoktu. JS yığını `performance.memory` anlık tahminidir. Çöp toplama nedeniyle bellek kazancı çıkarılamaz. Beş ayrı maç çıkışında beş WebGL bağlamı kapandı.

GPU süreleri ayrı bir M6 tekrarında `EXT_disjoint_timer_query_webgl2` ile uçuş karesi çevresinde ölçüldü. Her düzen için yaklaşık 3,9 saniyede 126 geçerli örnek alındı. M5 için GPU ölçümü yok. Sekiz kamerada üçgen sayısı %35,5 azaldı, çizim çağrısı %52,3 arttı. Kare sunumu yaklaşık 32 FPS'de kaldı. **60 FPS doğrulanmadı.** Chrome'un kare sınırlamasını kaldıran ek denemelerde oyun WebGL bağlamı açamadı (`OES_packed_depth_stencil`). Bu koşular tabloya alınmadı.

## İlk yük ve bellek

- İlk turda seçimden sahnenin hazır işaretine kadar geçen süreye yerel ağ, modül yükleme ve sahne kurulumu dahildir. Sonraki turlar aynı ekran sayfasındadır. İlk çizimin GPU derlemesi ayrıca sürebilir.
- İlk M6 yükünde Sky Combat, WebGL motoru, Three.js ve varlık isteklerinin `encodedBodySize` toplamı yaklaşık 4,50 MiB. Mk II 382 888 bayt, iki JPEG 927 082 ve 1 146 788 bayt. Yalnız bu üç dosya 2,34 MiB. Önceki model 165 656 bayt. Başarılı açılışta yedek indirilmez. Yerel M6 tekrarında model 10,1 ms, dokular 11,3 ve 26,4 ms sürdü. İstekler paralel.
- İki 1024² kaya ve üç 512² uçak haritası RGBA8 ve mip seviyeleriyle yaklaşık 14,7 MiB tutar. Bu hesap gölge, sahne, yansıma, MSAA ve sürücü tahsislerini içermez. Toplam GPU belleği ölçülmedi.

## Dört profilin maliyeti

1280×720 ve iki kamera ile her profilde yeni maç açıldı. Geri sayımda 450 ms beklendi, ardından 1,8 saniye ölçüldü. Aynı açıdaki sahnede profil yükseldikçe GPU işi arttı. Kare sunumundaki değişkenlik nedeniyle bu testte profiller GPU süresi üzerinden karşılaştırıldı.

| Profil | İç çözünürlük | Çizim | Üçgen | GPU ort. / p95 ms |
|---|---|---:|---:|---|
| Düşük | 870×490 | 63 | 262 956 | 3,42 / 4,07 |
| Orta | 1062×598 | 83 | 475 876 | 5,45 / 5,84 |
| Yüksek | 1280×720 | 87 | 733 436 | 7,80 / 8,48 |
| Ultra | 1536×864 | 87 | 826 396 | 9,61 / 10,95 |

## Tekrarlama

1. Node 22 ile `npm test`, ardından `npm start` çalıştır. Aynı tarayıcı sürümünü, pencere boyutunu ve donanım hızlandırmasını kullan. Her ölçümde 2, 4, 6 veya 8 ayrı telefon oturumu bağla.
2. Yüksek profili, bölünmüş görünümü ve F3'ü aç. Başlangıç yönünü koru. Geri sayım bitince tüm pilotlarda ATEŞ tuşunu basılı tut. 700 ms sonra 3,2 saniye ölç. Karşılıklı elemeler örneğe dahildir. Görsel karşılaştırmada iki pilotlu ortak görünümde geri sayımın ilk saniyesini kullan.
3. Manuel tekrar için [ölçüm betiğini](../tools/profile-sky.js) ekran sekmesinde Chrome DevTools → Sources → Snippets altında çalıştır. Betik 3,2 saniye boyunca kareleri ve uçuş döngüsünü izler, sonunda eski zamanlayıcıyı geri yükler. GPU uzantısı yoksa `gpu` boş döner. Sayaçları ve ağ sekmesindeki ilk yükü ayrıca kaydet.
4. Profil testi için betikteki 3200 ms değerini 1800 yap ve her profilde aynı uçuşu yeni maçla başlat. MSAA ayarı yeni WebGL bağlamı açıldığında değişir.

Bu kısa örnekler uzun oturum, fiziksel telefon gecikmesi veya 60 Hz televizyon kabul testinin yerini tutmaz.
