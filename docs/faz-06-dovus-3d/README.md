# Faz 6 — Dövüş 3D (2.5D Arena, Gerçekçi Karakterler)

**Önerilen model:** Opus · **Tahmini boyut:** büyük · **Bağımlı:** Faz 3 · **Varlıklar:** `ASSETS.md` → "Faz 6" (Mixamo karakterleri)

## Oyun
Gerçekçi 3D karakterler, 3D sahne; **oynanış yatay düzlemde (2.5D)** — Smash Bros'un çalıştığı yöntem.
Vurdukça rakibin **hasar yüzdesi** artar, yüzde yükseldikçe daha uzağa fırlar; sahne dışına uçan **can (stok)** kaybeder.
1–4 oyuncu, **tek ortak kamera** (bölünmüş ekran yok). Tek oyuncuda antrenman kuklası veya YZ rakip.
Kayıt: `id: 'fight3d'`, `name: 'Dövüş'`, `controller: 'gamepad'`, `minPlayers: 1`, `maxPlayers: 4`, `splitScreen: false`.

## Kapsam dışı
Karaktere özel hareket setleri (tüm karakterler aynı hareket tablosu, farklı görünüm), eşyalar, birden fazla sahne, çevrimiçi.

## Dokunma
`src/engine/`, platform, telefon (`gamepad` düzeni ve `onHud({labels})` Faz 1'de var — yoksa SOR), sunucu, diğer oyunlar.

## Teknik tasarım

### Dosyalar
```
src/games/fight3d/
  index.js             kayıt + FightGame3D
  sim/Simulation.js    sabit 60 Hz deterministik oyun mantığı (render'dan bağımsız, Node'da çalışır)
  sim/Fighter.js       durum makinesi + 2D fizik (x, y düzleminde)
  sim/moves.js         hareket tablosu (kare verisi) + TUNING
  sim/hitbox.js        isabet kutuları, knockback, hitstun, kalkan
  sim/rng.js           tohumlu rastgele
  sim/ai.js            YZ dövüşçü
  view/Stage.js        3D sahne: "Garaj" arenası (endüstriyel atölye, spot ışıklar), platformlar
  view/FighterView.js  Mixamo modeli, AnimationMixer, durum → animasyon eşleme, oyuncu rengi vurgu
  view/FightCamera.js  tüm dövüşçüleri kadraja alan dinamik kamera
  view/Fx.js           vuruş kıvılcımı, toz, ekran sarsıntısı, KO efekti, ağır çekim
  hud/Hud.js           alt şerit oyuncu kartları (% ve stok)
  audio/FightAudio.js
tests/sim-fight3d.js
```
**Ayrım kuralı:** `sim/` Three.js'e hiç dokunmaz (saf veri); `view/` sim durumunu okur ve çizer. Determinizm ve test için şart.

### Oynanış (sim)
- Sabit 60 Hz adım, kare başına en fazla 4 adım; girdiler adım başında okunur. `Math.random` yok, `rng.js`.
- Hareket: yer çekimi, yürü/koş, zıpla + çift zıpla, tek yönlü platformlar (aşağı ile in), kenara tutunma (ledge grab — basit: kenara yakın düşerken otomatik tutunur, A ile çıkar).
- Kontroller (`gamepad`): analog → hareket/yön; **A** Zıpla, **B** Vuruş (yön: nötr/yan/yukarı/aşağı + havada ayrı set), **C** Özel (basılı tut = güç toplar), **D** Kalkan (+ yön ile kaçınma/dodge).
- Hareket tablosu kare verisi: `startup/active/recovery/damage/baseKb/kbGrowth/angle/hitbox` (2D, karaktere göre yerel konum).
- Knockback = `baseKb + yüzde * kbGrowth * 3`; hitstun = `knockback * 0.04` kare; vuruşta **hitlag** (3–8 kare, hasara göre) iki tarafa.
- Kalkan: güç barı, kırılınca 2 sn sersem. Kaçınma: kısa dokunulmazlık kareleri.
- Stok 3 (ayar 1/3/5), süre 4 dk; süre bitiminde stok, eşitse düşük yüzde kazanır.
- Sahne sınırları: sınırı geçen KO olur; yeniden doğuş platformu 2 sn dokunulmaz.

### Görünüm (view)
- **Sahne "Garaj":** endüstriyel atölye içi — beton zemin (PBR), metal kirişler, asılı lambalar (bloom), arka planda arabalar/raflar (Faz 4 modelleri yeniden kullanılabilir), toz parçacıkları havada. İki yükseltilmiş platform (metal iskele). `arena.glb` varsa onu kullan, yoksa prosedürel kur.
- **Karakterler:** Mixamo `.glb` (animasyonlar tek dosyada, adlar `ASSETS.md`'de). Durum → animasyon: idle, walk, run, jump, fall(=jump son kareleri), punch/kick/uppercut (vuruş yönüne göre), block, hit, knockdown/getup, victory. Animasyon hızı hareketin kare süresine göre ölçeklenir (görsel vuruş anı ile `active` kareleri çakışsın). Crossfade 0.08–0.15 sn.
- Karakter derinlik (z) ekseninde sabit; yüzü yöne döner. Oyuncu rengi: zeminde renkli halka + isim etiketi + karakterde renkli giysi parçası (malzeme adı `Outfit` varsa boyanır).
- **Kamera:** tüm aktif dövüşçüleri kapsayan kutuya göre yumuşak takip ve yakınlaşma (min/max mesafe), hafif perspektif açı; sert vuruşta sarsıntı; son KO'da 0.6 sn ağır çekim + yakın plan.
- **Efektler:** vuruş noktasında kıvılcım/ışık patlaması (hasara orantılı), fırlatılan karakterin arkasında iz, KO'da sahne kenarında ışık patlaması, yerde toz.
- Kalite ayarlarına uyum (gölge, AO, bloom motor tarafından).

### HUD ve telefon
- Ekran alt şeridi: oyuncu kartları (isim, büyük **%** — beyazdan kırmızıya, stok ikonları).
- Telefon: oyun başında `setControllerHud(id, {labels: {a:'Zıpla', b:'Vur', c:'Özel', d:'Kalkan'}})`; HUD'da kendi yüzden + stok; isabette hasara orantılı titreşim.
- Girdi gecikmesi: butonlar `action` ile (kaçmaz), analog `input` ile. Faz 2 RTT değeri 80 ms üstündeyse lobide uyarı.

### YZ
Basit: mesafeye göre yaklaş/uzaklaş, menzildeyse yön uygun vuruş, düşük canda kalkan sıklığı artar, sahneden düşerken kenara dön. Zorluk 3 seviye.

## Kabul kriterleri
1. Menüde "Dövüş"; 1–4 oyuncu, telefonlar gamepad düzeninde doğru etiketlerle.
2. Gerçekçi görünüm: animasyonlu Mixamo karakterleri, Garaj sahnesi, ışık/gölge/bloom, vuruş efektleri (ekran görüntüleri).
3. Tüm hareketler çalışır: yürü, koş, zıpla, çift zıpla, platformdan in, kenara tutun, 4 yönlü vuruş + hava vuruşları, yüklemeli özel, kalkan, kaçınma.
4. Yüzde arttıkça fırlatma belirgin artar; sınırı geçen stok kaybeder; maç doğru biter.
5. Animasyonun vuruş anı ile isabet kareleri görsel olarak örtüşür (sen değerlendireceksin).
6. `tests/sim-fight3d.js`: aynı girdi dizisi + tohum ile iki çalıştırma **birebir aynı** sonuç (determinizm).
7. Playwright: hızlı 10 B basışının hepsi ekrana ulaşır (log).
8. Tek oyuncuda kukla ve YZ seçenekleri çalışır.
9. Orta kalite, 4 oyuncu FPS raporlanır (hedef ≥ 60); 5 kez aç-kapa bellek sabit.
