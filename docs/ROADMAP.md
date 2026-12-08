# GameGaraje — Yol Haritası

Durum: ⬜ başlanmadı · 🟨 sürüyor · ✅ bitti

| # | Faz | Bağımlı | Model | Durum |
|---|---|---|---|---|
| 0 | v0.1 — Sunucu, oda kodu, QR, telefon kumandası, araba yarışı | — | — | ✅ |
| 1 | [Platform: oyun kütüphanesi, oyun seçme menüsü, genel kumanda düzenleri](faz-01-platform/README.md) | 0 | Opus | ✅ |
| 2 | [Kumanda: gerçek cihazda jiroskop ayarı, kalibrasyon ekranı, gecikme ölçümü](faz-02-kumanda/README.md) | 1 | Sonnet | ✅ |
| 3 | [Oyun: Uçak Savaşı (it dalaşı)](faz-03-ucak-savasi/README.md) | 1, 2 | Opus | ⬜ |
| 4 | [Oyun: Dövüş (2D arena)](faz-04-dovus/README.md) | 1 | Opus | ⬜ |

## Sonra düşünülecekler (henüz faz yok)
- Ses efektleri ve müzik (ekranda), ses seviyesi ayarı
- Yarışta birden fazla pist + pist seçimi, power-up'lar
- Oyuncu profili / avatar, oturumlar arası skor tablosu
- Tablet için büyük kumanda düzeni
- Uzaktan oynama (internet üzerinden) — mimari değişiklik gerektirir, en sona

## Mevcut mimari özeti (Faz 1 sonrası)

```
server.js                      Express + Socket.IO; HTTP :3000 (ekran), HTTPS :3443 (telefon), 10 sn kopma zamanlayıcısı
public/screen/index.html       Oyun ekranı: lobi + oyun kartları, duraklatma katmanı, sonuç paneli, <canvas id="game">
public/screen/screen.js        Ekran kabuğu: room / ui / bgAnim / flow durum makinesi, klavye testi (K / oklar / Space / Enter / P / Esc)
public/screen/games/           registry.js (GG.registerGame) + racing.js + demo-tap.js
public/controller/controller.js  Telefon kabuğu: bağlantı, sensör köprüsü, GGC düzen yöneticisi, ortak HUD ve host ⏸
public/controller/layouts/     menu.js, drive.js, gamepad.js, flight.js (iskelet)
public/shared/theme.css        Ortak renkler (--hazard sarı, --asphalt koyu), fontlar
tests/                         Node simülasyon testleri (run.js, sim-racing.js, sim-demo-tap.js)
```

**Socket olayları:** `screen:create`, `screen:state {state, game, layout}`, `screen:toPlayer {playerId, event, payload}`,
`screen:broadcast`, `controller:join {code, name, token}` → `{player, token, state, game, layout}`,
`input` (volatile, ~30 Hz), `action` (güvenilir: `menu:*`, `pause`, `resume`, `replay`, `button`),
sunucudan/ekrandan: `room:players`, `player:you`, `player:joined`, `player:left`, `player:removed`, `room:state`, `room:closed`, `hud:update`, `menu:list`, `game:paused`, `game:results`.

**Oyun modülü sözleşmesi (Faz 1):** `GG.registerGame({ id, name, description, minPlayers, maxPlayers, controller, options, create, drawThumbnail })`;
sınıf: `new Game(canvas, api, opts)`, `addPlayer(p)`, `removePlayer(id)`, `setConnected(id, bool)`, `onInput(id, input)`, `onAction(id, action)`, `start()`, `pause()`, `resume()`, `destroy()`;
`api.sendTo(id, event, payload)`, `api.broadcast(event, payload)`, `api.setControllerHud(id, data)`, `api.finished(results)` (`[{ id, name, color, rank, score?, time?, label? }]`).
