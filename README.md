# Unsaid

Söyleyemediğin şeyler için bir yer. Önce gizli, karar sonra.

Expo (SDK 58) + TypeScript + Expo Router. Ürün tanımı: [`docs/PRODUCT.md`](docs/PRODUCT.md).

## Şu an neler var (Aşama 1 · gizli çekirdek — başlangıç)

- Alttan açılan yazma paneli: × ve **Bitti**, ipucu metni günün sorusu.
- Karar ekranı: Gizli tut · Mühürle (1/7/30 gün) · Hatırlat · Taslak kalsın · Unut. Zor an notu.
- Evren: her Unsaid bir ışık noktası.
- Unsaid ekranı: mühürlüyken içerik görünmez; zamanı gelince açılır.
- Zaman: *Sana dönecekler*.
- Veriler cihazda: iOS/Android'de SQLite, web'de tarayıcı depolaması. Sunucu yok.

## Kurallar katmanı

`src/domain/rules.ts` saf TypeScript; ekranlardan bağımsız ve testli:

```bash
npm test          # kurallar (mühür erken açılmaz, orijinal değişmez, ...)
npm run typecheck
```

## Çalıştırma

```bash
npm install
npx expo start          # geliştirme sunucusu
npx expo export --platform web   # paylaşılabilir web sürümü (dist/)
```

Telefonda deneme ve paylaşma için EAS kullanılacak (`eas build`, `eas update`); kurulum adımları eklenecek.

## Yapı

```
src/app/        ekranlar (Expo Router: her dosya bir ekran)
src/domain/     ürün kuralları ve tipler (test edilir)
src/data/       cihazda saklama (repo.native.ts = SQLite, repo.ts = web)
src/state/      uygulama durumu
src/ui/         tema ve ortak bileşenler
docs/           ürün tanımı
```

## Sıradaki

- Düzenleme (yeni sürüm), notlar, fotoğraf/ses/çizim ekleri
- Yıldıza dönüşme ve evren animasyonları (Skia + Reanimated)
- Mühür ve hatırlatma bildirimleri, açılışta Face ID kilidi
- EAS: development build, TestFlight, telefona güncelleme
