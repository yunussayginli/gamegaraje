# Sky Combat · M6.8 kabul kaydı

**20 Aralık 2026 · Koşullu kabul.** M6.1–M6.7 uygulamaları ve iki gösterge düzeltmesi Chrome'da denetlendi. Fiziksel telefon ve TV doğrulaması açık. [Kare süreleri, yükleme ve bellek](M6_PERFORMANCE.md) sürekli 60 FPS göstermiyor. M7 başlatılmadı.

## Görüntü ve ses

| Paket | Gözlem ve sınır |
|---|---|
| M6.1 · Varlıklar | Bozuk ana GLB ve JPEG'lerde M2 yedeği ve dokusuz arazi açıldı. İki GLB de bozukken hazır durumu gösterilmedi. Hata ekranından lobiye dönüldü. [Kaynak denetimi](ASSET_LICENSES.md) tamamlandı. |
| M6.2 · Uçak | Arşivde önden, üstten, yandan ve arkadan önce/sonra görünümleri, güncel uçuşta takip kamerası incelendi. İnce kanatlar, çift egzoz, panel ayrımı ve koyu metal yüzey seçiliyor. Kanopi koyu, iç kabin yok. Manevrada kanatçık, dümen ve irtifa yüzeyi dönüşleri ölçüldü. Ana model yüklendiğinde eski basit uçak kullanılmıyor. |
| M6.3 · Vadi | Alçak göl geçişi, orman yaklaşması ve zirvelerde geniş sırtlar, kar-kaya geçişi ve ağaç kümeleri seçiliyor. Belirgin ızgara görülmedi. Bazı yamaçlarda benzer kaya desenleri, yakında basit ağaç siluetleri var. |
| M6.4 · Atmosfer | Alçak ve yüksek bakışta sis, bulut parlaklığı ve uzak dağ katmanları uyumlu. İncelenen karelerde ağır gölge lekesi görülmedi. Yakın dinamik gölge ilk pilotu izliyor. Her açı ve uzun uçuş için titreşimsizlik doğrulanmadı. |
| M6.5 · Efektler | Sabit test konumlarında art yakıcı ve beyaz izler, canlı maçta füze izi, isabet, imha parlaması ve parçalar görüldü. Kamera değişimi ve iki bölmede çatışma tutarlı. Isı etkisi yaklaşık. Patlama kısa, karelerden uzun süreli duman gerçekçiliği çıkarılamaz. |
| M6.6 · Ses | İki pilotun Web Audio kompresör çıkışından kaydedilen çatışma, %85 gaz ve maç sonu dinlendi. Gaz geçişi akıcı, motor sentetik tınılı. 13,9 sn örnekte belirgin ek yeri duyulmadı. Atış, imha ve sonuç ayırt edildi. Yakın zamanlı uyarılar karışabiliyor. Örneklenen tepe 0,650, kırpılma ve çift patlama gözlenmedi. TV hoparlörü, stereo alan ve sekiz insanla uyarı anlaşılırlığı açık. |
| M6.7 · Profiller | Dört profil farklı iç çözünürlük ve GPU süreleri verdi. 641×359 tuvalde 1–8 görünüm, dört profil ve Düşük'e dönüş için 40 piksel denetimi geçti. Sekiz pilotta küçük yazılar TV mesafesinde ayrıca ölçülmeli. |

## Regresyon kanıtı

- `npm test` ile 18 dosya geçti. Sabit adım uçuş, yüzey ve çarpışma, hedefleme, hasar, karşı tedbir, eşzamanlı eleme, süre, sıralama, ses önceliği, olay tekrarları, kaynak ömrü ve profil bağımsızlığı kapsandı. Gerçek Socket.IO testi iki odayı ve sekiz pilotu içeriyor.
- Yerel ekranda iki ayrı HTTPS Chrome kumandasıyla 180 sn maç oynandı. Füze uyarısı fişekle kalktı. Ateşte can 100 → 40 → 0, tek eleme, dönüşte 100 ve ikinci yaşam görüldü. Duraklatma sırasında kumanda yenilenip katıldı. Süre, pilot, yaşam ve puan korundu. Sonuç sıraları iki telefonda eşleşti. Rövanş tam can ve sıfır skorla açıldı. Düzeltmeden sonra imha ve dönüş tekrar sınandı.
- Sentetik sensörle izin kabulü, ret ve izin istemeyen yol, 90°/270° yönleri, ortalama, iki tersleme ve diğer telefonda eşzamanlı joystick ile %94 gaz denendi. Hızlı Parmak, Araba Yarışı ve Uçak Savaşı açıldı, duraklatıldı ve lobiye dönüldü. Bu üç oyun için tam maç testi yapılmadı.
- Kullanıcı etkileşimine kadar ses bağlamı açılmadı. Sessiz mod ve sıfır genel ses çıkışı, yeniden açma, üç ses ayarının saklanması ve dört kez maç temizliği doğrulandı. Ses birleştirme ve öncelik ayrıca [otomatik testte](../tests/sky-audio.test.js) denetlendi.

## Bulgular ve kalan kabul

- **Kritik / yüksek** · Denenen koşullarda doğrulanmış açık hata yok.
- **Orta** · İlk dönüş karesinde eski %0 can ve DÖNÜŞ uyarısı kalıyordu. [Sahne testi](../tests/sky-scene.test.js) ve tarayıcıda %100 can ile KORUMA doğrulandı. Lobi katılım bildiriminin sekizli ekranda alt göstergeleri örtmesi giderildi. Tekrar için son pilot katılır katılmaz maçı aç. İlk 850 ms sonunda bildirimin kalktığını kontrol et.
- **Orta** · Three.js modüllerinin lisans metni için erişim eklendi. Yoğun çizim yükündeki kare süresi riski sürüyor. Bu makinede Orta önerilir.
- **Düşük** · Yukarıdaki uzaklık, malzeme, ses ve küçük metin sınırlamaları sürüyor.
- **Açık** · [Fiziksel cihaz listesi](SKY_COMBAT.md#telefonda-kabul-testi) ile iPhone Safari, Android Chrome ve hedef TV'de kontrol et. Bu denetim saha kabulünün yerini tutmaz.
