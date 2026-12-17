# GameGaraje geliştirme kuralları

- Önce [güncel durumu](docs/PROGRESS.md) ve [yol haritasını](docs/ROADMAP.md) kontrol et. [Mimari](docs/ARCHITECTURE.md) çalışan sistemi, [karar kaydı](docs/DECISIONS.md) önerilerin gerekçelerini açıklar. Çelişki varsa ilgili kaynak kodu doğrula.
- Onaylı işin sınırında kal. Faz görevlerinde [ortak kuralları](docs/AJAN-KURALLARI.md) ve ilgili fazın README, TODO ve PROMPT dosyalarını kullan. Taslakları ve örnek komutları uygulanmış sayma.
- Önce `git status --short` ile kullanıcı değişikliklerini belirle. Yalnız ilgili kaynakları incele. Bağımlılık, derleme, sertifika ve ikili varlık dizinlerini tarama. Kullanıcının çalışmalarını koru. Açık izin olmadan push, dağıtım veya yıkıcı Git işlemi yapma.
- Mevcut çalışan oyunları, telefon düzenlerini ve Socket.IO sözleşmesini koru. Oyun kurallarını kendi modülünde tut. Ortak hizmetleri platform API’sinden al. Bağımlılık eklemeden önce maliyetini, lisansını ve mevcut araçlarla çözüm olanağını değerlendir.
- Depo stilini sürdür. Saf JavaScript, iki boşluk, tek tırnak, noktalı virgül ve İngilizce tanımlayıcılar kullan. Arayüz, yorum ve proje belgelerini Türkçe yaz.
- İstemci verisini doğrula. Kimlik ve yetkiyi sunucudaki oturumdan al. Anahtar, token veya sertifika içeriğini kayda, belgelere ve depoya koyma.
- Yalnız kullanım hakkı doğrulanmış varlıkları ekle. Dosya, özgün kaynak URL’si, üretici, lisans ve gerekli atfı [CREDITS.md](screen/public/assets/CREDITS.md) içinde kaydet.
- Çalışır bir özellik ve tekrarlanabilir test teslim et. Eksik işlevleri kullanıcıya hazır gösterme. Değişiklikten sonra ilgili testleri çalıştır, sonuçları ve denenemeyen cihaz veya senaryoları ayrı bildir. Yalnız değişen bilgiyi ait olduğu belgede güncelle.
