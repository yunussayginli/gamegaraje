# Varlık (Asset) Rehberi — Gerçekçi 3D İçin

## Etkin yükleyici

[Motor](../public/screen/engine/assets.mjs) dosyaları `/assets/` altında sunulan yerel URL'lerden yükler. Her yeni dosyayı ve varsa glTF yan dosyalarını [sunucunun](../server.js) izin listesine ve [lisans kaydına](ASSET_LICENSES.md) ekle.

| `screen/public/assets/` alt dizini | `engine.assets` kullanımı |
|---|---|
| `models/planes/`, `models/vegetation/` | `model(url)` glTF veya GLB sahnesini döndürür. Görünümler için kopyala. |
| `textures/terrain/`, `textures/vfx/` | `texture(url, true)` sRGB renk, `texture(url)` normal, AO, metalik ve pürüzlülük verisidir. |
| `hdri/` | `environment(url)` Radiance HDR dosyasını doğrusal yarım duyarlıklı yansıma haritasına çevirir. |
| `audio/sky-combat/` | `audio(url, context)` etkin Web Audio bağlamıyla [motor ve çatışma kayıtlarını](ASSET_LICENSES.md#m66-ses) çözer. |

[Sky Combat örneği](../public/screen/games/sky-combat/preview.mjs) `batch` ile paralel işler, yedekler ve ilerleme bildirimi kullanır. Paylaşılan kaynakları pilot bazında serbest bırakma. Motor kapanışta temizler. Aşağıdaki satın alma veya indirme önerileri ve örnek dosya adları envanter değildir.

## Kaynaklar ve lisanslar
| Kaynak | Ne için | Lisans | Not |
|---|---|---|---|
| [Poly Haven](https://polyhaven.com) | HDRI gökyüzü, asfalt/çim/beton/kaya dokuları, bazı modeller (kaya, bitki, eşya) | CC0 | En güvenli kaynak, kaynak gösterme gerekmez |
| [ambientCG](https://ambientcg.com) | PBR dokular | CC0 | Poly Haven'da olmayan dokular için |
| [Sketchfab](https://sketchfab.com) | Arabalar, uçaklar, ağaçlar, pist eşyaları | Modele göre değişir | Filtre: **Downloadable** + lisans **CC0 / CC BY**. CC BY ise `CREDITS.md`'ye yaz |
| [Mixamo](https://www.mixamo.com) | İnsan karakterleri + animasyonlar (yumruk, tekme, blok, düşme) | Adobe hesabı ile ücretsiz, oyunlarda kullanılabilir | FBX iner, Blender ile `.glb`'ye çevrilir |
| [Kenney Audio](https://kenney.nl/assets?q=audio) / [freesound](https://freesound.org) | Ses efektleri | CC0 / modele göre | freesound'da lisansı kontrol et |

> Lisans her sitede **model başına** yazar; indirmeden önce bak. Projeyi ileride yayınlarsan gerçek marka logolu araç/uçak modellerinden kaçın (marka hakları); kurgusal veya logosuz modeller seç.
> Her indirdiğini `screen/public/assets/CREDITS.md`'ye ekle: dosya adı, kaynak link, yazar, lisans.

## Teknik şartlar (indirirken bunlara bak)
- **Biçim:** `.glb` tercih. `.fbx/.obj/.blend` gelirse Blender'da aç → *File → Export → glTF 2.0 (.glb)*.
- **Ölçek:** 1 birim = 1 metre. Araba ~4.5 m uzunluk, Blender'da kontrol et (*Apply → All Transforms*).
- **Yön:** araç/uçak burnu **-Z** yönüne baksın (Three.js ileri yönü), yukarı **+Y**.
- **Üçgen bütçesi:** araba ≤ 80k, uçak ≤ 60k, karakter ≤ 40k, pist eşyası ≤ 5k. Sketchfab sayfasında "Triangles" yazar.
- **Dokular:** en fazla 2K (2048 px). 4K indirirsen sıkıştırma adımında küçültülür.
- **Araba modelinde tekerlekler ayrı parça olmalı** (dönmeleri ve yön vermeleri için). Adları: `wheel_FL`, `wheel_FR`, `wheel_RL`, `wheel_RR`. Farklıysa Blender'da yeniden adlandır.
- **Uçakta** (varsa) pervane `propeller`, kanatçıklar `aileron_L/R`, irtifa dümeni `elevator` adlı ayrı parçalar — yoksa da çalışır.

## Sıkıştırma

Şimdilik çözücü gerektirmeyen glTF 2.0 ve GLB kullan. Meshopt, Draco ve KTX2 etkin değil. [Karar kaydı](DECISIONS.md) değerlendirme ölçütlerini içerir.

## Klasör ve dosya adları (ajanlar bu adları bekler)
```
screen/public/assets/
  CREDITS.md
  hdri/
    day_clear.hdr            Poly Haven, açık gökyüzü, 2K .hdr (ör. "kloofendal_48d_partly_cloudy")
    sunset.hdr               Poly Haven, gün batımı, 2K
  textures/                  her doku seti klasör: <ad>/albedo.jpg, normal.jpg, roughness.jpg (+ ao.jpg varsa)
    asphalt/                 Poly Haven "asphalt_02" vb.
    grass/                   Poly Haven "aerial_grass_rock" / "sparse_grass"
    curb/                    kırmızı-beyaz bordür yoksa ajan prosedürel üretir — opsiyonel
    concrete/                bariyerler için
    gravel/                  kaçış alanı
  models/
    cars/car_01.glb … car_04.glb      4 farklı araç (oyuncu rengine boyanacak gövde malzemesi: adı "Body" olsun)
    track/tree_01.glb, tree_02.glb    ağaçlar (instanced kullanılacak, ≤ 5k üçgen)
    track/barrier.glb, tire_stack.glb, cone.glb, grandstand.glb
    planes/plane_01.glb … plane_04.glb (gövde malzemesi adı "Body")
    planes/cloud_*.glb  (yoksa ajan prosedürel bulut yapar)
    fight/character_01.glb … 04.glb    Mixamo karakter + animasyonlar tek dosyada (aşağıya bak)
    fight/arena.glb                    dövüş sahnesi (opsiyonel; yoksa ajan prosedürel sahne kurar)
  audio/
    engine_loop.ogg, skid.ogg, crash.ogg, countdown.ogg, ui_click.ogg, music_menu.ogg
    plane_engine.ogg, gunfire.ogg, explosion.ogg
    punch.ogg, kick.ogg, block.ogg, ko.ogg
```

## Mixamo karakterleri → tek .glb (Faz 6 için)
1. Mixamo'da bir karakter seç, **T-pose, With Skin** olarak FBX indir.
2. Aynı karakterle animasyonları **Without Skin**, "In Place" işaretli indir:
   `Idle, Walking, Running, Jump, Punching, Kicking, Uppercut, Block, Hit Reaction, Knocked Down, Getting Up, Victory`.
3. Blender'da karakteri aç, animasyonları içe aktar, her aksiyonu NLA'da adlandır: `idle, walk, run, jump, punch, kick, uppercut, block, hit, knockdown, getup, victory`.
4. *Export → glTF (.glb)*, "Animation → NLA Tracks" seçili. Sonra yukarıdaki `optimize` komutu.
Bu adım zahmetliyse Faz 6'ya kadar bekleyebilir; ajan o zamana kadar yer tutucu karakter kullanır.

## Faz bazında en az gerekenler
| Faz | Mutlaka | Olursa iyi |
|---|---|---|
| 3 Altyapı | 1 HDRI, asphalt + grass dokuları, 1 araba | ses dosyaları |
| 4 Yarış | 4 araba, 2 ağaç, barrier, tire_stack, cone, `engine_loop`, `skid`, `crash` | grandstand, sunset HDRI, menü müziği |
| 5 Uçak | 2–4 uçak, `plane_engine`, `gunfire`, `explosion` | bulut modelleri |
| 6 Dövüş | 2–4 Mixamo karakteri (animasyonlu) | arena modeli, vuruş sesleri |
