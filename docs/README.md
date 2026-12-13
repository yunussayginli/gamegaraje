# GameGaraje — Geliştirme Dokümanları

Bu klasör, GameGaraje'yi **kodlama ajanlarına** (Claude Code, Antigravity vb.) parça parça yaptırmak için hazırlanmıştır.
Her faz kendi klasöründe üç dosya içerir:

| Dosya | Kimin için | Ne işe yarar |
|---|---|---|
| `README.md` | Sen + ajan | Fazın amacı, kapsamı, teknik tasarım, kabul kriterleri |
| `TODO.md` | Ajan | Sıralı, işaretlenebilir görev listesi. Ajan bitirdikçe `[x]` yapar |
| `PROMPT.md` | Sen → ajana yapıştır | Ajanı başlatan hazır prompt (kurallar + bağlam + görev) |

Tüm fazlarda geçerli ortak kurallar: [`AJAN-KURALLARI.md`](AJAN-KURALLARI.md). Faz sırası: [`ROADMAP.md`](ROADMAP.md).
3D fazlar için indirmen gereken modeller, dokular ve sesler: [`ASSETS.md`](ASSETS.md) — her fazdan önce o fazın listesine bak.

## İş akışı

1. `ROADMAP.md`'den sıradaki fazı seç (bağımlılıklarına bak).
2. Ajana yeni bir oturum aç, proje klasörünü göster.
3. O fazın `PROMPT.md` içindeki **"Ajana yapıştır"** bloğunu kopyala-yapıştır.
4. Ajan önce planını yazar ve senden onay bekler → onayla.
5. Ajan `TODO.md`'yi işaretleyerek ilerler; her alt aşama sonunda durup rapor verir.
6. Faz bitince README'deki **Kabul kriterleri**'ni kendin gerçek telefonla dene.
7. Sorun varsa ajana sadece hatayı ve ilgili kriteri yaz; yeni bir faz başlatma.
8. Kabul edilince `git commit` + `ROADMAP.md`'de fazı ✅ yap.

## Model önerisi

- **Opus**: Mimari değişiklik içeren fazlar (Faz 1 platform), fizik/çarpışma ağırlıklı oyun çekirdeği.
- **Sonnet**: Arayüz, kumanda düzenleri, ayar ekranları, hata düzeltme, küçük eklemeler.
- Her fazın README'sinde önerilen model yazıyor.

## Token tasarrufu ipuçları

- Ajana tüm projeyi okutma; PROMPT'larda **okunacak dosyalar** listesi var.
- Bir oturumda tek faz. Faz bitince oturumu kapat, yeni fazda temiz oturum aç.
- Hata bildirirken konsol çıktısını ve hangi cihazda olduğunu yaz, uzun açıklama gerekmez.
