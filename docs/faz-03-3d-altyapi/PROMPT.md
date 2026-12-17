# Faz 3 — Ajan Prompt'u

**Önerilen model:** Opus · Yeni, temiz oturum · Başlamadan önce `docs/ASSETS.md` "Faz 3 en az gerekenler" dosyalarını `screen/public/assets/` altına koy.

---

## Ajana yapıştır

```
GameGaraje projesinde çalışıyorsun: AirConsole tarzı yerel oyun platformu. Node.js + Socket.IO sunucu,
bilgisayar tarayıcısında ortak oyun ekranı, telefonlar kumanda. Faz 1 (platform: oyun kaydı, menü,
kumanda düzenleri) ve Faz 2 (sensör, kalibrasyon, gecikme) bitti. Şu an oyunlar 2D Canvas.

GÖREVİN: Faz 3 — oyun ekranını gerçekçi 3D'ye taşıyacak ortak motor katmanı. Vite + Three.js + Rapier +
pmndrs postprocessing. HDRI ışık, PBR, gölge, son işleme, kalite ön ayarları, 1–4 bölünmüş ekran,
varlık yükleyici, ses, parçacık. Oyun YAZMIYORSUN; teslim: platform yeni yapıda + "showroom" test sahnesi.

ÖNCE ŞUNLARI OKU (başka dosya okuma):
1. docs/AJAN-KURALLARI.md  (özellikle "3D kuralları")
2. docs/ROADMAP.md  (3D kararları + hedef mimari)
3. docs/ASSETS.md  (varlık klasör yapısı ve adlar)
4. docs/faz-03-3d-altyapi/README.md ve TODO.md
5. Mevcut ekran kodu: public/screen/ altındaki tüm dosyalar (platform mantığını taşıyacaksın)
6. server.js — sadece statik dosya sunumu ve express kurulumu kısmı

SONRA:
- Mevcut ekran kodunu okuduktan sonra, README ile çelişen bir şey görürsen (Faz 1–2'de farklı yapılmış olabilir)
  listele. Planını Aşama A–F olarak yaz ve ONAYIMI BEKLE.
- TODO.md'yi sırayla uygula, maddeleri [x] yap, her Aşama sonunda dur ve rapor ver.

KESİN SINIRLAR:
- public/controller/ altında HİÇBİR dosyayı değiştirme. Telefon tarafı aynı kalacak.
- server.js'de socket olayları, HTTPS/sertifika ve token akışı değişmez; sadece statik sunum (screen/dist) değişir.
- Paketler: three, @dimforge/rapier3d-compat, postprocessing, n8ao, vite — sabit sürüm. Başkası için SOR.
- TypeScript, React veya başka UI framework yok.
- Tek WebGLRenderer; son işleme bölünmüş ekranda tüm kareye bir kez uygulanır.
- Varlıklar yoksa çökme yok: yer tutucu + tek uyarı. Varlık İNDİRMEYE çalışma; eksikleri listele, ben indiririm.
- Lobi/menü/sonuç davranışı ve 2D yarış birebir aynı çalışmalı (regresyon testi zorunlu).

BİTİŞ: 9 kabul kriterini ✔/✘ raporla; Orta ve Ultra kalitede showroom ekran görüntüsü al;
4 oyuncuda ölçülen FPS'i ve bellek testi sonucunu yaz; çalıştırma komutlarını 5 adımda ver.
```

---

## Notlar (sana)
- Bu faz büyük. Aşama A sonunda **mutlaka** telefonla eski 2D yarışı dene: taşıma sırasında bir şey kırıldıysa burada yakalanır.
- Aşama C ekran görüntülerine dikkatle bak: "gerçekçi" hissi burada belirlenir (ışık, tonlama, gölge). Beğenmediğin şeyi şimdi söyle; Faz 4–6 bu ayarları miras alır.
- Ekran kartın zayıfsa otomatik kalite Düşük/Orta seçer; bu normal.
