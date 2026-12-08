# Faz 4 — Oyun: Dövüş (2D Arena)

**Önerilen model:** Opus · **Tahmini boyut:** büyük · **Bağımlı:** Faz 1 (`gamepad` düzeni)

## Oyun fikri
Yandan görünen, platformlu tek ekran arena (Smash Bros benzeri, sade). Rakibe vurdukça **hasar yüzdesi** artar,
yüzde arttıkça vuruşlar onu daha uzağa fırlatır; ekranın dışına uçan **can (stok)** kaybeder. Son kalan kazanır.

- Oyuncu: 2–4 (ekran okunabilirliği için üst sınır 4). Tek kişide 1 **antrenman kuklası** (vurulabilir, hareketsiz).
- Stok: 3 (ayar 1/3/5). Süre sınırı 4 dk; süre biterse en çok stoğu, eşitse en düşük yüzdesi olan kazanır.
- Kayıt: `id: 'fight'`, `name: 'Dövüş'`, `controller: 'gamepad'`, `minPlayers: 1`, `maxPlayers: 4`.

## Kapsam dışı
Farklı karakter setleri (tek iskelet, farklı renk), eşyalar, çoklu sahne, ses.

## Dokunma
Platform dosyaları, diğer oyunlar. `gamepad` düzeninin sözleşmesi (sadece görsel etiketler oyuna göre değişebilir).

## Teknik tasarım

### Dosyalar
```
public/screen/games/fight/
  fight.js        FightGame + GG.registerGame
  stage.js        sahne: ana zemin + 2 tek yönlü platform, ölüm sınırları
  fighter.js      karakter durum makinesi + fizik
  moves.js        hareket tablosu (kare verisi)
  hitbox.js       isabet kutuları, knockback hesabı
  render.js       çizim (karakter, efektler, HUD)
tests/sim-fight.js
```

### Sabit adımlı simülasyon
Dövüşte tutarlılık önemli: oyun mantığı **sabit 60 Hz adım** (birikimli zaman, kare başına en fazla 4 adım), çizim rAF ile.
Hareketler **kare** cinsinden tanımlanır.

### Kontroller (`gamepad` düzeni)
| Girdi | Eylem |
|---|---|
| Analog x | yürü / koş (|x| > 0.7) |
| Analog y aşağı (+, > 0.6) | çömel; platformdayken hızlı ikinci kez → platformdan in |
| **A** | Zıpla (havada 1 kez daha — çift zıplama) |
| **B** | Normal vuruş (yön: analog yönüne göre yan / yukarı / aşağı) |
| **C** | Özel vuruş (yükle-bırak: basılı tut = güç toplar, 1 sn'ye kadar) |
| **D** | Kalkan (basılı) — kalkan gücü azalır, kırılırsa 2 sn sersemleme |
Buton bas/bırak olayları `action` ile gelir (kaçırılmaz); analog `input` ile.
Telefon ekranında butonların üstünde oyuna özel etiket: Zıpla / Vur / Özel / Kalkan (Faz 1 düzeni `onHud`'dan etiket alabilmeli; yoksa sor).

### Karakter durum makinesi
`idle, walk, run, jump, fall, attack, special_charge, special, shield, hitstun, stunned, ko, respawn`
- Yer çekimi 2200, maks. düşüş 1100, yürü 260, koş 420, zıplama 760, çift zıplama 680 (birim/sn).
- Tek yönlü platform: aşağıdan geçilir, yukarıdan basılır; analog aşağı ile inilir.

### Hareket tablosu (`moves.js`) — kare verisi örneği
```js
jab:     { startup: 4,  active: 3, recovery: 10, damage: 4,  baseKb: 120, kbGrowth: 0.9, angle: 30,
           hitbox: { x: 28, y: -38, w: 34, h: 18 } },
upAttack:{ startup: 6,  active: 4, recovery: 14, damage: 7,  baseKb: 160, kbGrowth: 1.1, angle: 85, ... },
downAir: { ... angle: -70 },
special: { startup: 10, active: 5, recovery: 22, damage: 10..22 (yüke göre), baseKb: 220, kbGrowth: 1.4, angle: 40 },
```
- **Knockback** = `baseKb + damagePercent * kbGrowth * 3` (birim/sn); açı vuranın yönüne göre aynalanır.
- **Hitstun** kareleri = `knockback * 0.04`. Vurulan aynı saldırının aktif karelerinde ikinci kez vurulmaz.
- Kalkan isabeti: hasar kalkan gücünden düşer, itme yarıya iner.

### Sahne
- Mantıksal 1920×1080; ana zemin ortada, iki yanda boşluk; üstte iki küçük platform.
- Ölüm sınırları: ekran dışı + 200 birim pay. Fırlatılan karakter sınırı geçince patlama efekti, stok −1.
- Yeniden doğma: üstte beliren platformda 2 sn dokunulmaz, harekete geçince platform kaybolur.

### Çizim
- Karakter: blok/geometrik, oyuncu renginde; durumlara göre basit poz (gövde eğimi, kol uzanması). Sprite gerekmez.
- Vuruş anı: kısa beyaz flaş + ekran sarsıntısı (hasara orantılı, ≤ 8 px) + 3 karelik "hitlag" (iki taraf da donar).
- HUD: alt şeritte oyuncu kartları — isim, **% hasar** (arttıkça renk beyaz → kırmızı), stok ikonları.

### Telefon
- HUD: kendi % hasarın büyük, stoklar, vurulunca titreşim (hasara orantılı 20–120 ms).

### Sonuçlar
Sıra = elenme sırasının tersi; `label: "2 stok kaldı · %38"` veya `"3. sırada elendi"`.

## Kabul kriterleri
1. Menüde "Dövüş" kartı; 1–4 oyuncu ile seçilebilir, telefonlar `gamepad` düzenine ve dövüş etiketlerine geçer.
2. Yürü, koş, zıpla, çift zıpla, platformdan in, vuruş (3 yön), özel vuruş (yüklemeli), kalkan çalışır.
3. Yüzde arttıkça aynı vuruş belirgin şekilde daha uzağa fırlatır; sınırı geçen stok kaybeder.
4. Sabit adım: `tests/sim-fight.js` aynı girdi dizisi + aynı rastgele tohum ile iki kez çalıştırıldığında **aynı** sonucu verir (determinizm).
5. Buton olayı kaçmaz: Playwright'ta hızlı art arda 10 B basışı 10 vuruş denemesi üretir (recovery'ye takılanlar sıraya alınmaz, ama olay ekrana ulaşmış olmalı — log ile doğrula).
6. Tek oyuncu + kukla ile antrenman yapılabilir.
7. Diğer oyunlar etkilenmez, konsolda hata yok.
