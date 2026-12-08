# Faz 1 — Ajan Prompt'u

**Önerilen model:** Opus · Yeni, temiz bir oturumda başlat.

---

## Ajana yapıştır

```
GameGaraje projesinde çalışıyorsun: AirConsole tarzı yerel oyun platformu. Bilgisayarda Node.js sunucusu,
tarayıcıda oyun ekranı; telefonlar Socket.IO ile bağlanan kumandalar. v0.1 çalışıyor (araba yarışı).

GÖREVİN: Faz 1 — platformlaştırma. Oyun kayıt sistemi, telefondan oyun seçme menüsü, oyuna göre değişen
kumanda düzenleri, tekrar/menü/duraklatma akışı. Yeni oyun YAZMIYORSUN (sadece küçük bir demo-tap örneği).

ÖNCE ŞUNLARI OKU (başka dosya okuma):
1. docs/AJAN-KURALLARI.md        — uyman gereken kurallar
2. docs/faz-01-platform/README.md — tasarım ve kabul kriterleri
3. docs/faz-01-platform/TODO.md   — görev listesi
4. server.js, public/screen/screen.js, public/controller/controller.js
5. public/screen/games/racing.js  — sadece sınıfın public metotları ve sonundaki window ataması;
                                     fizik/çizim kısımlarını değiştirmeyeceksin

SONRA:
- Planını Aşama A–E başlıklarıyla, değişecek/oluşacak dosya listesiyle birlikte yaz ve ONAYIMI BEKLE.
- Onaydan sonra TODO.md'yi sırayla uygula, bitirdiğin maddeyi [x] yap.
- Her Aşama sonunda dur: ne değişti, nasıl test ettin (komut + sonuç), sıradaki aşama. Onayımla devam et.

KESİN SINIRLAR:
- Build aracı / framework / yeni npm paketi yok (gerekirse sor).
- server.js'deki HTTPS-sertifika-port kodu ve controller:join token akışı değişmez.
- Yarışın sürüş hissi değişmemeli: racing.js fizik sabitleri ve physics() aynı kalır.
- Kapsam dışı fikirleri TODO.md "Önerilen ek işler" bölümüne yaz, uygulama.
- Belirsiz bir tasarım kararında varsayım yapma, bana tek soru sor.

BİTİŞ: README'deki 8 kabul kriterini tek tek "✔ / ✘ + açıklama" olarak raporla,
değişen dosyaları listele ve gerçek telefonla nasıl deneyeceğimi 5 adımda yaz.
```

---

## Notlar (sana)
- Ajan Aşama C'de `controller.js`'i bölerken iOS sensör izninin hâlâ **"Garaja gir" dokunuşunda** istendiğini kontrol et; bu kayarsa iPhone'da eğme çalışmaz.
- Aşama B sonunda ekranı `http://localhost:3000`'de aç, `K` + oklar + `Enter` ile telefonsuz dene.
- Sonuç kötü giderse: `git diff --stat` ile değişiklik boyutuna bak; racing.js'te fizik satırları değiştiyse geri al.
