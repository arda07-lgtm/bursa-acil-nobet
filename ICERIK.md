# Bursa Hastanesi Acil: Nöbet Planlama ve Yoğunluk Tahmin Paneli

Acil serviste nöbet planlayan sorumlu hekim (Dr. Aslı) için saatlik hasta yoğunluğunu tahmin eden ve önerilen hekim sayısını hesaplayan tarayıcı tabanlı karar destek aracı.

Canlı site: https://arda07-lgtm.github.io/bursa-acil-nobet/

## Proje Hikâyesi ve Amaç

Acil serviste hasta yoğunluğu saate, güne, hava sıcaklığına ve şehirdeki maç gibi etkinliklere göre hızlı değişir. Eksik hekim planlaması hastaların geç müdahale görmesine yol açarken, gereğinden fazla hekim planlamak kaynak israfına neden olur. Bu panel, geçmiş veriden saatlik yoğunluk tahmini çıkararak sorumlu hekime şeffaf ve düzenlenebilir bir ön plan sunar.

## Özellikler

- 24 saatlik saatlik hasta sayısı tahmini
- %80, %90 veya %95 güven aralığı seçimi
- Az tahmini fazla tahminden daha pahalı sayan asimetrik planlama hedefi (`q*`)
- Saat saat önerilen hekim sayısı ve günlük toplam hekim-saat özeti
- Tabloda satıra veya grafikte saate tıklayarak “Neden?” katkı analizini inceleme
- Hazır örnek senaryo butonları (`2 Mar Pzt, 8°C` ve `7 Mar Cmt Maçlı, 12°C`)
- Özel CSV veri yükleme ve oluşturulan nöbet planını CSV olarak indirme

## Kullanım

1. Siteyi tarayıcıda açın (arayüz yazı tipinin yüklenmesi için internet bağlantısı gerekir).
2. Nöbet gününü, hava sıcaklığını ve şehirde maç olup olmadığını seçin.
3. Güven aralığını, az/fazla tahmin maliyetini (`C_az`, `C_fazla`) ve hekim kapasitesini ayarlayın.
4. Tabloda bir satıra veya grafikte bir saate tıklayıp “Neden?” analizinden hangi faktörün tahmini ne kadar etkilediğini inceleyin.
5. İsterseniz kendi CSV verinizi yükleyin ve oluşan saatlik planı CSV olarak indirin.

## Model Mantığı

- **Tahmin:** Ridge regresyon (sabit terim cezalandırılmaz). Girdiler: saat (`sin`/`cos` bileşenleri), hafta sonu, cuma, hava sıcaklığı ve maç bilgisi.
- **Güven aralığı:** `tahmin ± z × σ` (`σ`: modelin standart hatası; hataların normal dağıldığı varsayılır).
- **Planlama hedefi:** `q* = C_az / (C_az + C_fazla)`. Varsayılan `4` ve `1` değerleriyle `q* = 0,80` olur.
- **Hekim sayısı:** `hedef hasta sayısı / hekim kapasitesi`, yukarı yuvarlanır (en az 1 hekim).

## Veri Formatı

Site varsayılan olarak 14 günlük (336 saat) sentetik veriyle çalışır; gerçek hasta verisi içermez. Kendi CSV dosyanızı yüklemek isterseniz başlık satırı dahil en az 10 veri satırı ve aşağıdaki sütunlar bulunmalıdır:

```csv
zaman,gun,sicaklik,mac_var,hasta
2026-03-02 20:00,Pzt,8,0,34
2026-03-07 23:00,Cmt,12,1,51
```

## Dosya Yapısı ve Ekip Görev Dağılımı

| Dosya            | Sorumlu Rol | Görev Özeti                                                                                      |
| ---------------- | ----------- | ------------------------------------------------------------------------------------------------ |
| `duzen.css`      | Tasarımcı 1 | Renk paleti, yazı tipi, sayfa ızgarası, başlık ve mobil yerleşim                                 |
| `bilesenler.css` | Tasarımcı 2 | Form alanları, butonlar, KPI kartları, grafik alanı, tablo ve analiz kartı stilleri              |
| `app.js`         | Kodcu       | Sentetik veri üretimi, Ridge regresyon modeli, `q*` hesabı, grafik çizimi ve CSV işlemleri       |
| `README.md`      | İçerikçi    | Proje tanıtımı, kullanım rehberi, model ve veri açıklamaları, karar destek metni ve sınırlamalar |
| `index.html`     | Ortak       | Tüm dosya ve bileşenleri birbirine bağlayan ana sayfa iskeleti                                   |

## Neden karar destek aracı, karar verici değil?

Model yalnızca geçmiş veriden ve sınırlı sayıdaki değişkenden öğrenir. Trafik kazası, salgın veya afet gibi olağan dışı durumları öngöremez. Az tahmin, hekim yetersizliğine ve hastaların geç müdahale görmesine yol açabilir. Bu nedenle nihai nöbet kararı her zaman sorumlu hekime aittir.

## Sınırlamalar

- Hata (`MAE`, `RMSE`, `σ`), kapsama ve maliyet metrikleri eğitimde kullanılan veri üzerinde hesaplanır; gerçek performansı olduğundan iyi gösterebilir.
- Varsayılan “1 hekim saatte 8 hasta” kapasite değeri doğrulanmamış bir varsayımdır.
- Varsayılan veri seti sentetiktir; sonuçlar gerçek hastane verisiyle doğrulanmadan kullanılmamalıdır.
