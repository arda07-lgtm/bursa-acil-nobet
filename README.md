# Bursa Hastanesi Acil: Nöbet Planlama ve Yoğunluk Tahmin Paneli

Acil serviste nöbet planlayan sorumlu hekim (Dr. Aslı) için saatlik hasta yoğunluğunu tahmin eden **karar destek aracı**.

**Canlı site:** https://arda07-lgtm.github.io/bursa-acil-nobet/

## Özellikler
- 24 saatlik hasta sayısı tahmini
- %80, %90 veya %95 güven aralığı
- Az tahmini fazla tahminden daha pahalı sayan planlama hedefi
- Saat saat önerilen hekim sayısı
- CSV veri yükleme ve planı CSV olarak indirme

## Kullanım
1. Siteyi tarayıcıda açın (internet bağlantısı gerekir).
2. Gün, sıcaklık ve maç durumunu seçin.
3. Az/fazla tahmin maliyetini ve hekim kapasitesini ayarlayın.
4. Tabloda bir saate tıklayıp "neden" analizini inceleyin.

## Model
- **Tahmin:** Ridge regresyon. Girdiler: saat, hafta sonu, cuma, sıcaklık, maç bilgisi.
- **Güven aralığı:** tahmin ± z × σ (σ: modelin standart hatası; hatalar normal dağılmış varsayılır).
- **Planlama hedefi:** q* = C_az / (C_az + C_fazla). Varsayılan 4 ve 1 ile q* = 0,80 olur.
- **Hekim sayısı:** hedef hasta sayısı / hekim kapasitesi, yukarı yuvarlanır.

## Veri
Site varsayılan olarak 14 günlük (336 saat) **sentetik** veriyle çalışır. Gerçek hasta verisi değildir.

CSV sütunları (en az 10 satır):

```
zaman,gun,sicaklik,mac_var,hasta
2026-03-02 20:00,Pzt,8,0,34
2026-03-07 23:00,Cmt,12,1,51
```

## Neden karar destek aracı, karar verici değil?
Model yalnızca geçmiş veriden ve birkaç değişkenden öğrenir. Kaza, salgın veya afet gibi olağan dışı durumları öngöremez. Az tahmin, hekim yetersizliğine ve hastaların geç müdahale görmesine yol açabilir. Bu yüzden son karar her zaman sorumlu hekime aittir.

## Sınırlamalar
- Hata, kapsama ve maliyet değerleri eğitimde kullanılan veri üzerinde hesaplanır; gerçek başarıyı olduğundan iyi gösterebilir.
- Varsayılan "1 hekim saatte 8 hasta" değeri doğrulanmamış bir varsayımdır.
- Sonuçlar gerçek nöbet planlamasında doğrulanmadan kullanılmamalıdır.
