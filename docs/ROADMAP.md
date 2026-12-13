# GameGaraje — Yol Haritası (3D)

**Önerilen sıra** 0–2 → hazırlık → 3 → **5 (Sky Combat)** → 4 → 6. Numaralar mevcut faz klasörlerinin kimliğidir. Faz 5’in teknik önkoşulu Faz 3’tür. Daha önce yarışa bırakılan kamera, HUD ve ses altyapısı Faz 3’te doğrulanır.

Durum göstergeleri ⬜ başlanmadı · 🟨 sürüyor · ✅ tamamlanmış temel kapsam. Geçmiş faz işaretleri tüm kabul maddelerinin yeniden sınandığı anlamına gelmez.

| # | Faz | Bağımlı | Model | Durum |
|---|---|---|---|---|
| 0 | v0.1 — Sunucu, oda kodu, QR, telefon kumandası, 2D yarış | — | — | ✅ |
| 1 | Platform: oyun kaydı, menü, kumanda düzenleri | 0 | Opus | ✅ |
| 2 | Kumanda: sensör modülü, kalibrasyon, gecikme | 1 | Sonnet | ✅ |
| Hazırlık | Oturum güvenilirliği ve uçuş kumandası için ayrı değişiklikler | 2 | — | ⬜ |
| 3 | [Ortak 3D altyapı, görüntü hattı, bölünmüş ekran, ses](faz-03-3d-altyapi/README.md) | Hazırlık | Opus | ⬜ |
| 5 | [Sky Combat — M1–M8](SKY_COMBAT.md) | M1 mevcut platform, M2 için 3D altyapı | Opus | 🟨 |
| 4 | [Yarış 3D: gerçekçi araçlar, prosedürel pist, bölünmüş ekran (1–4)](faz-04-yaris-3d/README.md) | 3 | Opus | ⬜ |
| 6 | [Dövüş 3D: 2.5D arena, Mixamo karakterleri](faz-06-dovus-3d/README.md) | 3 | Opus | ⬜ |

## Aşama kabul ölçütleri

1. **Hazırlık.** İki telefon ve bir ekranla oda açma, yetki devri, kopma, dönüş ve oda kapanışı için otomatik test ekle. [Riskler](ARCHITECTURE.md) kapsamındaki kimlik, girdi, kapasite ve durum eşitleme açıklarını gider. İzin reddinde uçuşu dokunmatik olarak gerçek cihazda doğrula. Sunucu ve telefon değişikliklerini 3D taşımasından ayrı tut.
2. **Faz 3.** [Varlık listesi](ASSETS.md) ve lisans kayıtlarını kontrol et. [Teknik önerileri](DECISIONS.md) faz taslağıyla uzlaştır. Eski oyunlar çalışırken geliştirme ve üretim yollarında 3D test sahnesini 1–4 görünümle doğrula. Donanım ve çözünürlüğü kaydet. Orta kalitede dört görünümle 60 FPS hedefini, kare süresi dağılımını ve beş aç/kapat turunda bellek kullanımını raporla.
3. **Faz 5.** [Sky Combat şartnamesindeki](SKY_COMBAT.md) kabul ölçütlerini uygula. [Eski faz taslağındaki](faz-05-ucak-3d/README.md) oyuncu sınırı ve harita planı güncelliğini yitirdi.
4. **Faz 4 ve 6.** Yarış aynı takip kamerası ve bölünmüş görünüm hizmetlerini kullansın. Dövüşte tek ortak kamera ile 2.5D sahneyi doğrula. Oyunlar arasında geçişte girişler, sesler ve kaynaklar önceki oturumdan taşınmamalı.

## Sonra düşünülecekler
- Birden fazla pist ve pist seçimi, hava/gece-gündüz
- Oyuncu profili, kalıcı skor tablosu
- Tablet kumanda düzeni
- Uzaktan oynama (internet) — en sona
