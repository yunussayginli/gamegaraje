# Faz 5 — Uçak Savaşı 3D (İt Dalaşı, Bölünmüş Ekran)

**Önerilen model:** Opus · **Tahmini boyut:** büyük · **Bağımlı:** Faz 3 (Faz 4 önerilir: bölünmüş ekran HUD ve ses kalıpları) · **Varlıklar:** `ASSETS.md` → "Faz 5"

## Oyun
Dağlık bir ada ve deniz üzerinde arcade it dalaşı. Telefonu **sağa-sola yatırınca uçak yatarak döner**, **öne-arkaya
yatırınca dalış/tırmanış** yapar; ATEŞ ile makineli tüfek, BOOST ile kısa hızlanma. 1–4 oyuncu bölünmüş ekran,
her oyuncuya arkadan takip kamerası; arenayı **YZ uçaklar** doldurur (toplam 6, ayarlanabilir).
Maç: 3 dk veya 10 düşürme (ayar: 2/3/5 dk, 5/10/15). Kayıt: `id: 'planes3d'`, `name: 'Uçak Savaşı'`,
`controller: 'flight'`, `maxPlayers: 4`, `splitScreen: true`.

## Kapsam dışı
Takım modu, uçak seçimi menüsü, gerçek uçuş simülasyonu (bu bir arcade oyun), çevrimiçi.

## Dokunma
`src/engine/`, platform, telefon (`flight` düzeni Faz 1–2'de var; eksik görürsen SOR), sunucu, diğer oyunlar.

## Teknik tasarım

### Dosyalar
```
src/games/planes3d/
  index.js            kayıt + PlanesGame3D
  world/World.js      ada araziisi (heightfield + PBR kaya/çim/kum karışımı), deniz, bulutlar, arena sınırı
  plane/Plane.js      arcade uçuş modeli + görsel (kanatçık/pervane animasyonu)
  plane/tuning.js
  combat/Guns.js      mermi havuzu (instanced iz mermi), isabet
  combat/Missiles.js  güdümlü füze (güçlendirme), kilit
  combat/Damage.js    can, duman/ateş, patlama, enkaz, yeniden doğma
  ai/Pilot.js         YZ pilot
  powerups/Powerups.js
  camera/ChaseCam.js
  hud/Hud.js          nişangâh, ekran dışı düşman okları, radar, can, skor
  audio/PlaneAudio.js
tests/sim-planes3d.js
```

### Dünya
- 4×4 km arena: ortada dağlık ada (heightfield, Rapier çarpıştırıcı), çevresi deniz (yansımalı/dalgalı su — `Water` eklentisi veya basit normal haritalı düzlem; kaliteye bağlı).
- Gökyüzü HDRI (gün batımı varsa onu kullan), ışık ve sis ufka doğru; bulutlar: yarı saydam billboard kümeleri, içinden geçilebilir, görüşü kapatır (taktiksel).
- **Arena sınırı:** sınıra 300 m kala HUD uyarısı, sınırı geçince otomatik geri dönüş (oyuncu kontrolü 2 sn kısıtlı). Tavan 1200 m.
- Yere/denize çarpma = düşme (intihar sayılır, puan −1 değil, sadece ölüm).

### Uçuş modeli (arcade)
- Sürekli ileri hareket; hız 160–320 km/s (taban), BOOST 420 km/s, 1.5 sn, dolum 5 sn.
- `roll` → yatış açısı (en fazla 75°) ve yatışa bağlı otomatik dönüş (koordineli dönüş); `pitch` → burun yukarı/aşağı (en fazla 1.6 rad/sn).
- Tırmanışta hız azalır, dalışta artar (enerji hissi). Kendiliğinden yatay uçuşa dönmeye hafif eğilim (telefon düz tutulunca düz uçsun).
- Fizik Rapier'de dinamik gövde değil: kinematik + kendi hesap; çarpışmalar ışın/küre testleriyle (arazi, uçak–uçak).
- Görsel: kanatçıklar/irtifa dümeni girdiye göre döner, pervane döner (model parça adları `ASSETS.md`'de; yoksa atla).

### Silahlar ve hasar
- Makineli tüfek: 12 atış/sn, iz mermisi (parlak, instanced), mermi hızı 900 m/s, menzil 900 m, hafif **nişan yardımı** (namlu yönüne 3° içindeki hedefe mermi hafif yönelir — telefonla nişan zor).
- Can 100, mermi 6 hasar. Can < 50 duman, < 25 ateş. Düşünce patlama + düşen enkaz + duman izi; 3 sn sonra arena kenarında yeniden doğma, 2 sn dokunulmazlık.
- Uçak–uçak çarpışması: ikisi de düşer.
- Güçlendirmeler (havada dönen halkalar, her 15 sn, en fazla 3): **Füze** (2 adet güdümlü füze; ateşe 0.6 sn basılı tut → kilit → bırak), **Kalkan** (10 sn, 3 isabet), **Tamir** (+50).

### Yapay zekâ
- Durumlar: av (hedefin arkasına geç, açı < 10° ve < 700 m ise ateş), kaçış (can < 30 veya arkasında düşman → sert manevra/ bulut), toplama (yakındaki güçlendirme), devriye.
- Arazi kaçınma: ileriye 3 ışın, alçalınca tırman. Zorluk: Kolay/Orta/Zor (tepki gecikmesi, nişan hatası).

### Kamera ve HUD
- Arkadan takip, yatışın bir kısmını izler (ufuk hafif eğilir), BOOST'ta FOV artar + hafif titreşim; hasar alınca kısa sarsıntı + kırmızı kenar.
- HUD (görünüm başına): orta nişangâh, öndeki hedefte kutu + mesafe, ekran dışı düşmanlar için kenar okları, sağ altta radar (2D üstten), can çubuğu, BOOST halkası, skor, kalan süre, füze kilidi göstergesi.
- Telefon HUD'u: can, skor, güçlendirme, yeniden doğma sayacı; isabet/düşmede titreşim.

### Ses
Pervane/motor döngüsü hızla perde değiştirir; ateş, isabet, patlama, füze kilit bip'i; uzak uçaklar konumsal.

### Sonuçlar
Düşürmeye göre sıralı, eşitlikte az ölen önde; `label: "7 düşürme · 2 ölüm"`; YZ "(YZ)" etiketli.

## Kabul kriterleri
1. Menüde "Uçak Savaşı"; 1–4 oyuncu bölünmüş ekran, YZ uçaklar savaşır.
2. Görüntü gerçekçi: ada arazisi, deniz, bulutlar, HDRI gökyüzü, gölgeler, duman/ateş/patlama efektleri (ekran görüntüleri).
3. Telefonla uçuş kontrol edilebilir: düz tutunca düz uçar, yatırınca döner, dalış/tırmanış doğru yönde (`invertPitch` ayarı Faz 2'de var).
4. Ateş, isabet, nişan yardımı, düşme, yeniden doğma, güçlendirmeler (füze kilidi dahil) çalışır.
5. Arena sınırı ve tavan çalışır; araziye/denize çarpınca düşülür.
6. Maç süre veya hedefle biter, sonuç doğru sıralı.
7. Orta kalite, 4 oyuncu + 2 YZ FPS raporlanır (hedef ≥ 60).
8. `tests/sim-planes3d.js`: 6 YZ 3 dk tarayıcısız simülasyon hatasız biter, sonuç üretir, havuz taşmaz.
9. 5 kez aç-kapa bellek sabit; diğer oyunlar etkilenmez.
