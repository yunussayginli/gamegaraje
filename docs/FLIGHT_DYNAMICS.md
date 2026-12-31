# Sky Combat uçuş dinamiği

**31 Aralık 2026** · 1–8 pilot. [Kararlar](DECISIONS.md) · [Lisanslar ve dağıtım](ASSET_LICENSES.md) · [Telefon kabulü](SKY_COMBAT.md#telefonda-kabul-testi)

## FDM.0 · Kaynaktan WASM deneyi

**31 Aralık 2026 · Kabul geçti.** `development` üzerindeki `1b78361` sürümünde Euler açıları, skaler hız ve konum doğrudan güncelleniyor. Stall için 50/61 eşikleri ve otomatik uçuş için doğrudan rota kullanılıyordu. Çalışma ağacında görevden önce [flight.mjs](../public/screen/games/sky-combat/flight.mjs) ve [engine.mjs](../public/screen/games/sky-combat/fdm/engine.mjs) zaten JSBSim kullanıyordu. Rota artık başlangıç ve kılavuzluk sağlıyor. Mevcut Swift, npm ikilisi ve oyun davranışı korundu. Aşağıdaki Mera deneyi ayrı çalışır.

### Yeniden üretme

Windows 11 Pro x64 (26300), Git 2.51.0.windows.2, Node 22.16.0, npm 10.9.2, Python 3.13.2, pip 25.3, Windows tar ve curl kullanıldı. WSL 2.6.1.0 kurulu ama kullanılmadı. Başlangıç PATH'inde CMake, Ninja, MSVC, GCC, Clang veya Emscripten yoktu. PowerShell'de proje kökünde çalıştır.

```powershell
npm.cmd run fdm:setup
npm.cmd run fdm:build
npm.cmd run fdm:test
npm.cmd run fdm:bench
npm.cmd run fdm:serve
```

[Deney sayfasında](http://127.0.0.1:4780/) **Başlat** seç. Eksenleri ve gazı değiştir, durdur, sıfırla. **Sıfırla ve ölç** mevcut uçuşu siler ve dört filo boyutunu ölçer. Sunucuyu Ctrl+C ile kapat. Başka port için `npm.cmd run fdm:serve -- 4781` kullanılabilir. [Sunucu](../tools/fdm/serve.mjs) yalnız 127.0.0.1 ve izin listesindeki dosyaları açar.

Chrome ve Python Playwright 1.61.0 kuruluysa `npm.cmd run fdm:browser` kendi geçici portunu açar ve `.fdm/flight.png` ile `.fdm/chrome.png` üretir. Playwright eksikse isteğe bağlı olarak `python -m pip install --target .fdm/browser playwright==1.61.0` çalıştırıp o kabukta `$env:PYTHONPATH = (Resolve-Path .fdm/browser).Path` ayarla. Oyun testleri için mevcut bağımlılıklarla `npm.cmd test` çalışır.

### Derleme ve uyumluluk

- [Kurulum](../tools/fdm/setup.py) resmi [JSBSim v1.2.4](https://github.com/JSBSim-Team/jsbsim/tree/v1.2.4) ve [emsdk 4.0.21](https://emscripten.org/docs/getting_started/downloads.html) arşivlerinin SHA-256 değerlerini kontrol eder. İlk SDK aktarımı `WinError 10053` ile kesildi. Aynı sürüm yeniden indirildi. Kaynak, araç ve ara çıktılar Git dışında `.fdm/` altında kalır. Python paketleri CMake 3.31.6, Ninja 1.11.1.4, yerel JSBSim 1.2.4 ve NumPy 2.3.1. Sistem geneline kurulum yok.
- [Derleme](../tools/fdm/build.ps1) emcc ve em++ 4.0.21 ile [CMake](../tools/fdm/CMakeLists.txt) üzerinden upstream `src/libJSBSim` hedefini statik bağlar. C++17, Release, istisnalar, tek iş parçacığı, yerleşik Expat ve GeographicLib kullanılır. Komut satırı uygulaması, Python bağlayıcısı, testler, belgeler ve ağ hizmetleri çalıştırılmaz. [CMake alt dizini](https://cmake.org/cmake/help/latest/command/add_subdirectory.html) ile yalnız gerekli hedefler seçilir.
- İlk çekirdek derlemesinde `FGfdmSocket.cpp` için `unknown type name 'fd_set'` ve `FD_SETSIZE` hataları yalnız bu dosyaya `sys/select.h` eklenerek çözüldü. `strutils.cxx` içindeki GNU `strerror_r` dalı musl'ın int sonucunu dizeye çeviremiyordu. Genel `-U_GNU_SOURCE` denemesi libc++ içinde `vasprintf` bildirimini kaybettirdi. Üretilen kopyada iki koşul da POSIX dalını seçer. Arşiv değişmez. Expat `xmlparse.c:8132` hata ayıklama çıktısında `ptrdiff_t` biçim uyarısı kaldı.
- [WebAssembly](https://webassembly.org/) çıktısı `.fdm/dist/fdm.wasm` **2.200.826 bayt** ve `fdm.mjs` **128.611 bayt**. İki farklı derleme dizininde `FGJSBBase` derleme saati arşiv zamanına sabitlendikten sonra her iki dosyanın SHA-256 değerleri eşleşti. WASM özeti `f2df156307d1695d65cc76a9aa2e7e1106f67b9d7989b501291fb8cd461bb0ea`. Farklı bilgisayarlarda bit eşitliği denenmedi. [Dağıtım koşulları](ASSET_LICENSES.md#fdm0--mera).

### Motor ve veri sözleşmesi

[C++ köprüsü](../tools/fdm/bridge.cpp) [Embind](https://emscripten.org/docs/porting/connecting_cpp_and_javascript/embind.html) ile bağımsız `FGFDMExec` örnekleri oluşturur. [Yükleyici](../tools/fdm/runtime.mjs) her modül için dört XML'i bir kez [MEMFS](https://emscripten.org/docs/api_reference/Filesystem-API.html) içine koyar. `LoadModel` gövdeyi, piston motorunu, pervaneyi ve kumanda sistemini açar. Özellikler oluşturmadan aranır. `Setdt(1/60)`, `RunIC` ve `propulsion/set-running = -1` sonrasında motor durumu doğrulanır. Her adım bir `Run()`. Sıfırlama yeni yürütücü kurar. `destroy()` Embind nesnesini siler. Eksik kaynakta alternatif uçak yok.

[Mera](../tools/fdm/data/aircraft/mera/mera.xml) eğlence amaçlı kurmaca sivil eğitim uçağıdır. 16,2 m² kanat, 10,8 m açıklık, 895 kg boş kütle, 120 lb yakıt ve 145 hp piston motoru kullanır. [JSBSim başvuru kılavuzu](https://jsbsim-team.github.io/jsbsim-reference-manual/) ve [NASA kaldırma bağıntısı](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/lift-equation/) yöntem referansıdır. Katsayılar, atalet ve pervane tabloları tasarım varsayımlarıdır. Gerçek uçak performansı, yerde hareket veya sertifikalı eğitim için doğrulanmadı.

Başlangıç 39° kuzey, 32° doğu, 3.000 ft ASL, 165 ft/s, α 0,034 rad, uçuş yolu açısı 0. `fcs/{aileron,elevator,rudder}-cmd-norm` değerleri −1…1, `fcs/throttle-cmd-norm` 0…1 (ilk 0,65). Hatalı komutun tamamı reddedilir. Ham değerler dönüştürülmeden gösterilir.

| JSBSim 1.2.4 özelliği | Birim ve eksen |
|---|---|
| `simulation/sim-time-sec` | Simülasyon saniyesi |
| `position/{lat-geod-deg,long-gc-deg,h-sl-ft}` | Jeodezik enlem ve boylam derece, deniz seviyesinden irtifa ft |
| `attitude/{phi,theta,psi}-rad` | Yatış, yunuslama, baş açısı rad |
| `velocities/{u,v,w}-fps` ve `{p,q,r}-rad_sec` | Gövde ileri, sağ, aşağı ft/s ve bu eksenler çevresinde rad/s |
| `velocities/{vt,h-dot}-fps` | Gerçek hava hızı ve yukarı pozitif tırmanma ft/s |
| `aero/{alpha,beta}-rad` | Hücum ve kayma açıları rad |
| `propulsion/engine/{set-running,engine-rpm,thrust-lbs}` | Motor çalışıyor 1/0, dev/dk, itki lbf |

### Ölçümler ve sınamalar

[300 adımlık profil](../tools/fdm/smoke.mjs) ve [yerel Windows referansı](../tools/fdm/native.py) aynı dört XML'i ve başlangıç koşullarını kullanır. 1, 2, 4 ve 5. saniyelerdeki 20'şer değerin her biri için ham birimde mutlak sapma sınırı 10⁻⁶, en büyük sapma 9,095 × 10⁻¹³. Bu karşılaştırma iki motor çalıştırmasının sayısal tutarlılığını ölçer.

| s | İrtifa ft | Hız ft/s | Yatış rad | dev/dk |
|---:|---:|---:|---:|---:|
| 1 | 2.999,986 | 165,944 | −0,01779 | 2.430,09 |
| 2 | 3.002,400 | 164,675 | 0,16149 | 2.408,35 |
| 4 | 3.012,335 | 160,560 | −0,11246 | 1.867,89 |
| 5 | 3.009,550 | 159,076 | −0,12436 | 1.880,15 |

[Ölçüm](../tools/fdm/bench.mjs) Intel Core i7-11800H, Windows 11, Node 22.16.0 ve başsız Chrome 159.0.8154.113 üzerinde alındı. Bir modül, 60 Hz, nötr yüzeyler, 0,65 gaz. Her filoda 180 ısınma ve 1.200 ölçüm adımı. Her süre bütün filonun tek adımıdır. Başlatma, XML'ler bellekteyken tüm uçakların kurulmasıdır. Modül ve XML yüklemesi ayrıca Node'da 18,11 ms, Chrome'da 28,92 ms sürdü.

| Ortam | Uçak | Kurulum ms | Ortalama ms | P95 ms | Ek WASM tahsisi (bayt) |
|---|---:|---:|---:|---:|---:|
| Node | 1 | 6,738 | 0,01861 | 0,02500 | 177.232 |
| Node | 2 | 13,489 | 0,02550 | 0,04150 | 354.944 |
| Node | 4 | 19,888 | 0,04284 | 0,06650 | 710.296 |
| Node | 8 | 32,266 | 0,07408 | 0,08380 | 1.421.008 |
| Chrome Worker | 1 | 4,880 | 0,01295 | 0,02000 | 177.064 |
| Chrome Worker | 2 | 8,010 | 0,01796 | 0,02500 | 354.800 |
| Chrome Worker | 4 | 16,815 | 0,03433 | 0,04500 | 710.000 |
| Chrome Worker | 8 | 26,940 | 0,06569 | 0,07500 | 1.420.656 |

Doğrusal WASM belleği 18.022.400 bayt kaldı. `mallinfo().uordblks` farkı her filo kapatıldığında sıfıra indi. Node'da 12 × 8 yaşam döngüsünün her birinden sonra 12.920 baytlık ortak taban korundu. Ölçüme tarayıcı işlem belleği, telemetri aktarımı, ağ, görüntü ve ses dahil değil. Tek koşunun süreleri JIT ve sistem yüküne duyarlı, oyun FPS'i çıkarılamaz.

[Tarayıcı sınaması](../tools/fdm/browser.py) başlatma, duraklama, sıfırlama, ters kanatçık komutları (+0,397342 / −0,420444 rad), tek WASM ve dört XML isteği ile WASM ve motor XML'i 404 hallerini geçti. Node ayrıca her XML'in yokluğunu, dört girişin ayrı etkisini, sonlu değerleri, geçersiz girdileri, bağımsızlığı ve kapatmayı sınadı. Fiziksel telefonlar ve diğer tarayıcılar bu deneyde denenmedi.

## Swift ve oyun sürümünü çalıştırma

Temiz kurulumda Node 20+ ve `npm ci` kullan. Mevcut çalışma kopyasında eksik paket için `npm install` yeterli. Ekran modülleri doğrudan sunulur.

| Komut | Doğrulama |
|---|---|
| `npm run flight:lab` | [Tek uçak](http://localhost:3000/flight-lab/) · W/S burun, A/D yatış, Q/E sol/sağ tono, ↑/↓ gaz, Shift ek itki, R sıfırlama. Düz zemin temasında durur. Worker başına bir uçak ve en çok bir bekleyen istek. |
| `npm start` | [Ortak ekran](http://localhost:3000/) · Telefonda QR ile katıl, Sky Combat seç. Tek pilotla uçuş, iki veya daha fazla pilotla maç. Deneme sayfası bu komutta kapalı. |
| `npm test` | [Motor](../tests/sky-dynamics.test.js), [oyun adaptörü](../tests/sky-flight.test.js), vadi, ağ, maç ve diğer oyunlar. |
| `npm run flight:bench` | Node sabit adım, kurulum süresi ve 20 açma/kapatma çevrimi. |
| `npm run flight:sources` | Dağıtımda ikilinin yanında sunulacak kaynakları doğrular. |

İki sunucuyu aynı portta eşzamanlı çalıştırma. WASM'ın npm sürümü `1.2.4-beta.4`, içindeki JSBSim sürüm bildirimi `1.2.5.dev1`. Chrome 159'da `WebAssembly.compileStreaming` ve Worker içinde, Node 22.16'da aynı paketle gerçek `FGFDMExec` çalıştı. İkili 1.588.236 bayt, yükleyici 122.471 bayt.

**Yükleme hatası testi** · Yeni sekmede, ilk uçuş öncesinde Chrome ağ araçlarında `*jsbsim_wasm.mjs*` isteğini engelle. Sky Combat'ı başlat. Uçuş motoru uyarısı çıkmalı. Engeli kaldırıp **Tekrar dene** seç. Oda ve pilot aynı kalmalı, gaz kumandası yanıt vermeli. Başarıdan sonra yeni maçta yükleyici tekrar istenmemeli. Sunucu güncellemesinden önce açılmış eski sekmede düğme yoksa sayfayı yenile ve yeni QR ile bağlan.

Kaynak derlemesi için ayrı dizinde [bağlayıcının](https://github.com/0x62/jsbsim-wasm/tree/6c09d246ac31a6aa6643608c611a5cdb24231d44) aşağıdaki adımları kullanılabilir. Bash, Git, CMake, etkin [Emscripten SDK](https://emscripten.org/docs/getting_started/downloads.html) ve Node gerekir. `build:wasm` alt modülü hazırlar ve yamaları uygular. Çıktı `dist/wasm/` altındaki iki dosyadır. Uyumlu ikisini birlikte değiştir. Bu npm paketinin C++ derlemesi ve bit eşleşmesi FDM.0 kapsamı dışındadır.

```sh
git clone https://github.com/0x62/jsbsim-wasm.git
cd jsbsim-wasm
git checkout 6c09d246ac31a6aa6643608c611a5cdb24231d44
git submodule update --init --recursive vendor/jsbsim
npm ci
npm run generate:bindings
npm run build:wasm
```

## Durumun sahibi ve model

Önceki `1b78361` sürümünde `flight.mjs:97–126` çubuğu hedef Euler açılarına yaklaştırıyor, hız 50/61 m/sn eşiklerini geçince tutunmayı değiştiriyor, yönü sabit bir çarpanla ve konumu skaler hızla ilerletiyordu. Tek kişilik otomatik rota her adımda poz yazıyordu. F3 çizim maliyetini gösteriyor, fizik maliyetini ayırmıyordu.

- [FlightGear'daki model ayrımı](https://wiki.flightgear.org/Flight_Dynamics_Model) ve [wasm-flight-lab](https://github.com/jFriedli/wasm-flight-lab) örneğindeki referans çerçeveleri temel alındı. [Telefon ve ağ](ARCHITECTURE.md) değişmedi. [Flight](../public/screen/games/sky-combat/flight.mjs) doğrulanmış son girdiyi, 650 ms zaman aşımını, kısa HIZ darbesini ve temasları yönetir. Tek kişide ilk etkin girdiye kadar dört saniye ilerideki rota noktasına yönelir.
- [Yardımcı](../public/screen/games/sky-combat/fdm/assist.mjs) yatış ve uçuş yolu talebini açısal hız, kayış, enerji ve dinamik basınçla kanatçık, irtifa ve yön dümeni komutuna çevirir. Pozu yazmaz. Tam talepte hedef yatış en fazla 1,363 rad, yol açısı 0,58 rad. Dinamik basınç azaldıkça yatış sınırı, tavana yaklaşırken tırmanış talebi düşer. Yüksek hücum açısı burun indirme komutu üretir.
- [Adaptör](../public/screen/games/sky-combat/fdm/engine.mjs) [FGFDMExec](https://github.com/JSBSim-Team/jsbsim/blob/1a2e114d79af2430db02a4f7a4a85328cdc5d403/src/FGFDMExec.cpp) üzerinden XML'i yükler, başlangıçta `RunIC`, canlı pilot başına 1/60 sn'de tek `Run` çağırır. [JSBSim'in durum sözleşmesi](https://jsbsim-team.github.io/jsbsim-reference-manual/formulation/state-propagation-contract/) gereği konum, hız ve yönelim [FGPropagate](https://github.com/JSBSim-Team/jsbsim/blob/1a2e114d79af2430db02a4f7a4a85328cdc5d403/src/models/FGPropagate.cpp) çıktısından alınır. Dünya merkezi ekvator. Boylam × 6378137, deniz seviyesi irtifası, −jeodezik enlem × 6335439,327 yerel x/y/z değerlerini verir. Bu, küçük haritanın yerel yaklaşımıdır.
- Hız doğu/yukarı/−kuzey, ft × 0,3048 → m. Yönelim YXZ sırasıyla −ψ, θ, −φ. [Sahne](../public/screen/games/sky-combat/scene.mjs) konumu doğrusal, birim quaternion'u SLERP ile ara değerler. Yüzeyler yardımcının çıktısını izler. `flight.state` ayrıca p/q/r (rad/sn), α/β (rad), Nz (g), yoğunluk (kg/m³), itki, kaldırma ve sürükleme (N) içerir.
- [Deathmatch](../public/screen/games/sky-combat/deathmatch.mjs) aynı saatle çalışır. Vadi sorgusu gövdenin 5 m payı, iki kanat ucu, burun ve kuyruk noktalarını su veya araziyle karşılaştırır. Yatay sınırlar 5500/6700 m. Örnekleme ayrık, sürekli gövde çarpışması yok. Doğuşta önceki ve yeni poz eşitlenir. Hasar, kilit, mühimmat ve skor kuralları korunur.

### Swift varsayımları

[Swift](../public/screen/games/sky-combat/fdm/swift.xml) kurmaca spor uçağıdır. [AeroMatic++ Performance](https://github.com/JSBSim-Team/jsbsim/blob/1a2e114d79af2430db02a4f7a4a85328cdc5d403/utils/aeromatic%2B%2B/AeroHighPerformance.cpp) verisinden CL₀ 0,17, CLα yaklaşık 4,5/rad, CLmax 1,20, CD₀ 0,020 ve temel yatış, yunuslama, sapma türevleri kullanıldı. Yüzey türevleri 0,45/0,32/0,35 rad ile ölçeklendi. [NASA kaldırma](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/lift-equation/) ve [sürükleme](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/drag-equation/) bağıntılarıyla kuvvetler q̄SC, momentler ek açıklık veya veter çarpanıyla hesaplanır. JSBSim atmosferi, yerçekimini ve altı serbestlik derecesini çözer.

Oyun varsayımları 2750 kg sabit kütle, 24 m² alan, 11,7 m açıklık, 2,2 m veter, 5200/10400/14500 kg·m² atalet, 0,07 indüklenmiş sürükleme katsayısı, yan kuvvet ve stall sonrası eğrilerdir. İtki ağırlık merkezinde gövdeye uygulanır. Hedef lbf olarak 60 + 1400 × gaz + HIZ açıkken 850, yükselme ve düşme zaman sabitleri 0,75/0,50 sn. Yakıt tüketimi, ayrıntılı motor çevrimi, iniş takımı, rüzgâr ve gerçek uçak kalibrasyonu yok.

## Keskin dönüş ve tono · 21 Aralık 2026

[Uçuş testleri](../tests/sky-maneuvers.test.js) 1360 m, 111 m/sn, %62 gaz ve nötr yunuslamayla başlar. Kanatçık tam sapması 0,30 → 0,45 rad oldu. Yatış hızı geri bildirimi karşı komutta kanatçıkları frenler. Yük talebi yatış ve mevcut kaldırmayla sınırlanır.

| Tam sağ komut | İlk JSBSim | Yeni ayar |
|---|---:|---:|
| 90° yön değişimi | 9,02 sn | 3,68 sn |
| 90° anında başlangıç doğrultusundan yanal uzaklık | 560,64 m | 188,29 m |
| 180° yön değişimi | 17,28 sn | 7,57 sn |
| 3 sn sonraki yatış / yön değişimi | 64,46° / 26,15° | 78,22° / 72,34° |
| 3 sn sonraki hız | 110,26 m/sn | 103,65 m/sn |
| 3. saniyede tam sola geçişten −60° yatışa kadar | 1,60 sn | 0,88 sn |

**Tono** · Düğmeye bir kez dokun. Başlangıç için en az 70 m/sn (252 km/sa) ve |α| < 0,23 rad gerekir. Yardımcı işaretli yatış farklarını ±π geçişlerinde açar, turu tamamlayınca olağan kumandaya döner. 4 sn emniyet sınırı vardır. Düz başlangıçta 70 / 111 / 175 m/sn için sağ tono 2,77 / 1,82 / 1,27 sn sürdü. İrtifa değişebilir. Temas, hedefleme ve hasar kuralları sürer. Uçuş duraklatıldığında, pilot ayrıldığında veya girdi 650 ms eskidiğinde manevra iptal edilir.

## Ölçülen davranış

Her satır bağımsız başlangıçtan gelir. 1360 m, 111 m/sn, düz kuzey, gaz %62, yardım açık. Aynı 60 Hz komut dizisi eski ve yeni `Flight` üzerinde uygulandı.

| Komut | Eski arcade | Güncel JSBSim |
|---|---:|---:|
| Tam yukarı 1 sn · burun / irtifa farkı | 43,49° / +53,85 m | 19,23° / +8,21 m |
| Tam sağ 1 sn · yatış / sağa dönüş | 73,91° / 13,79° | 78,04° / 17,07° |
| Tam sağ 3 sn · irtifa farkı | −29,23 m | −3,77 m |
| Tam yukarı 3 sn · irtifa / hız farkı | +198,15 m / −12,78 m/sn | +90,72 m / −10,89 m/sn |
| Tam aşağı 3 sn · irtifa / hız farkı | −225,01 m / +12,35 m/sn | −82,47 m / +6,47 m/sn |
| 6 sn boşta / tam gaz / tam gaz + HIZ | 62,06 / 135,88 / 167,59 m/sn | 103,79 / 115,21 / 121,93 m/sn |
| Nötr 20 sn · irtifa farkı | 0 m | +0,38 m |

Seyirde 26,97 kN kaldırma yaklaşık ağırlığa, 4,13 kN sürükleme itkiye yakın. Bu başlangıç için test sınırı 20 sn'de 1 m ve 0,2 m/sn sapma. 50 m/sn'de α 0,23 → 0,32 rad olunca kaldırma 38,62 → 27,52 kN. 45 m/sn ve α 0,30 rad başlangıcında tam gazla 6 sn sonra 59,3 m/sn, α yaklaşık 0,095 rad, yaklaşık 43 m kayıp.

[JOSS makalesindeki](https://joss.theoj.org/papers/10.21105/joss.11129.pdf) bağımsız çalıştırma yaklaşımıyla aynı XML'i [Python betiğinde](../tools/reference-flight.py) kullandık. Ayrı Python ortamında `python -m pip install jsbsim==1.2.4`, sonra `python tools/reference-flight.py`. [Dört örneği](../tests/swift-reference.json) üretir. 600 adım, 61–110 kanatçık +0,25, 121–200 irtifa dümeni −0,12, diğer komutlar nötr, sabit 928 lbf. Yerel ve WASM çıktıları arasındaki en büyük irtifa farkı 1,14×10⁻⁹ m. Testte platform yuvarlamaları için metre ve m/sn değerlerine 10⁻⁵, açı ve Nz'ye 10⁻⁷ tolerans ayrıldı. Karşılaştırma yalnız bu senaryonun taşınmasını doğrular.

## İlk JSBSim entegrasyonunun maliyeti

Windows, i7-11800H, Intel UHD, Chrome 159.0.8154.60 başsız, Node 22.16. [Ölçüm](../tools/flight-lab/bench.mjs) filo başına 300 ısınma + 1200 adım, 2540 m, sinüzoidal komutlar, vadi sorgusu dahil. Tarayıcıda `npm run flight:lab` açıkken boş [lobi](http://localhost:3000/screen/) konsolunda `await (await import('/flight-lab/bench.mjs')).browser()` çalıştır. Eski Node koşusunda `1b78361` hareketi aynı başlangıca yerleştirildi. Eski süreler ölçüm çözünürlüğüne çok yakın.

| Pilot | Node eski ms | Node yeni ort. / p95 ms | Chrome yeni ort. / p95 ms | Oyun FPS eski → yeni | Yeni kare ort. / p95 ms |
|---:|---:|---:|---:|---:|---:|
| 1 | 0,0021 | 0,0341 / 0,0516 | 0,0262 / 0,1 | 37,2 → 41,9 | 23,9 / 27,9 |
| 2 | 0,0026 | 0,0539 / 0,0846 | 0,0369 / 0,1 | 34,4 → 34,8 | 28,8 / 41,6 |
| 4 | 0,0020 | 0,0870 / 0,0966 | 0,0672 / 0,2 | 25,1 → 36,2 | 27,7 / 34,8 |
| 6 | 0,0019 | 0,1221 / 0,1369 | 0,1017 / 0,2 | 35,5 → 37,3 | 26,8 / 41,6 |
| 8 | 0,0026 | 0,1506 / 0,1830 | 0,1269 / 0,2 | 37,9 → 37,8 | 26,5 / 41,5 |

- Oyun sütunları ayrı çalıştırmadır. Gerçek lobi, sanal telefonlar, 1920×1080 DPR 1, varsayılan profil, komutsuz uçuş, [3,2 sn örnek](../tools/profile-sky.js). İç çözünürlük 1/2 pilotta 1920×1080, 4'te 1728×972, 6'da 1536×864, 8'de 1440×810. Yeni ortalama GPU 17,1–20,2 ms. Uçuş rotası, görünür geometri ve GPU süreleri değişti. Tek kısa koşudan hızlanma veya sabit 60 FPS sonucu çıkarılamaz.
- Tek uçak laboratuvarında 1280×720, dört kısa telemetri penceresinde Worker gidiş dönüşü eksi iş süresi 0,20–0,32 ms. Sırada bekleme dahil. Sekizli Node çevrimlerinde GC sonrası 1. → 20. çevrim JS öbeği 11,0 → 11,0 MiB, dış bellek 18,7 → 18,7 MiB, RSS 100,8 → 101,2 MiB. Ara RSS örneği 118,2 MiB. Bunlar süreç göstergeleridir.
- Chrome'da iki kumandayla sentetik 90°/270° yön, izin ve ret, eksen tersleme, ortalama, joystick, ayrı yatış, füze, karşı önlem, hasar, imha, doğuş ve duraklatırken yeniden bağlanma geçti. Sekiz sanal kumandayla iki açılışta %20–90 gaz, ortak simülasyon zamanı, sekiz bağımsız itki ve lobiye dönüşte sekiz yürütücünün silinmesi doğrulandı. Fiziksel iPhone, Android ve TV kabulü açık.
