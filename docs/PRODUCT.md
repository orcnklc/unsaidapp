# Unsaid — ürün tanımı

Kaynak: `v3` HTML demosu (uzay sürümü + yazma paneli). Bu doküman uygulamanın neyi, hangi kurallarla yaptığını anlatır; görsel ayrıntılar demodadır.

## Tek cümle

Söyleyemediğin şeyler için bir yer. Önce gizli, karar sonra.

## Sözlük

| Kavram | Anlamı |
|---|---|
| **Unsaid** | Yazılan her şey (yazı, fotoğraf, ses, çizim). Hiçbir yerde "kayıt" ya da "yazı" denmez. |
| **Evren** | Kullanıcının kendi Unsaid'leri. Her Unsaid bir yıldız. |
| **Gökyüzü** | Herkesin, adsız olarak bıraktığı Unsaid'ler. |
| **Gizli tut** | Yalnızca kullanıcıda kalır. Varsayılan. |
| **Mühürle** | Seçilen zamana kadar kullanıcı bile açamaz. Erken açılmaz, süre yalnızca uzatılır. Silinebilir. |
| **Birine gönder** | Bir kişiye; şimdi ulaşır (açılışı bekletilebilir) ya da sürpriz olarak o gün ulaşır. |
| **Gökyüzüne bırak** | Adsız olarak herkese; önce kontrol edilir. |
| **Unut** | Kalıcı olarak siler. "Bırak" asla silmek anlamında kullanılmaz. |
| **Anlıyorum** | Gökyüzündeki bir Unsaid'e bırakılan ışık. Sayı yok. |
| **Bende de** | Okuduğuna karşılık kendi Unsaid'ini yazmak; istersen adsız olarak ona da gösterilir. |
| **Not** | Kendi Unsaid'ine sonradan eklenen, orijinali değiştirmeyen satır. |

## Akış

1. **+** → alttan yazma paneli. Üstte yalnızca × ve **Bitti**. İpucu metni günün sorusu. Altta Fotoğraf · Ses · Çizim.
2. **Bitti** → yazılanlar bir yıldıza dönüşür → **karar ekranı**: Gizli tut · Mühürle · Birine gönder · Hatırlat · Taslak kalsın · Unut. Altında "Gökyüzüne de bırak" anahtarı (varsayılan kapalı; açıkken Mühürle, Taslak ve Unut devre dışı).
3. Karardan sonra kullanıcı **evrenine** döner, kamera yeni yıldıza odaklanır.

## Kurallar (değişmez)

- Mühürlü bir Unsaid'in içeriği hiçbir ekranda görünmez; düzenlenemez, gönderilemez, gökyüzüne bırakılamaz.
- Mühür erken açılmaz; açılış zamanı yalnızca ileri alınabilir.
- Orijinal hiç değişmez; düzenleme yeni sürüm oluşturur.
- Geçmiş bir zamana hatırlatma ya da mühür kurulamaz.
- Gökyüzünde sayı, beğeni, profil yok. Işıklar yazana ertesi sabah, sayısız ulaşır.
- Gökyüzüne giden yazıda kişisel bilgiler gizlenir; yalnızca yazı gider.
- Ağır bir an (risk ifadeleri) algılanırsa karar ekranında yalnızca kullanıcıya görünen bir destek notu çıkar.

## Sekmeler

- **Evren**: yıldız haritası, liste görünümü, arama.
- **Zaman**: *Sana dönecekler* (hazır mühürler, mühürlüler, hatırlatmalar) · *Başkalarına gidecekler* · *Geçmişten bir Unsaid*.
- **Gökyüzü**: bölgeler, okuma kartı (Anlıyorum · Bende de · sonraki), İzlerin.
- **Sen**: gizlilik (açılışta kilit), dışa aktarma, ayarlar.

## Aşamalar

1. **Gizli çekirdek** (bu depo şu an burada): yazma, karar, evren, zaman, kilit, cihazda veri. Sunucu yok.
2. Birine gönder (sunucu, alıcı web sayfası, teslim zamanlaması).
3. Gökyüzü — kapalı beta (kontrol, şikâyet/engelleme, kriz akışı; App Store 1.2).
4. Unsaid+ (şifreli yedekleme vb.).
