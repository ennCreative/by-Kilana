# e-Commerce by Kilana

Toko online pakaian (clothing) berbasis web statis: HTML, CSS, dan JavaScript murni, tanpa framework dan tanpa build. Bisa langsung di-deploy ke **GitHub Pages**.

## Fitur
- Beranda dengan hero, kategori, produk terlaris, dan produk baru
- Katalog dengan filter kategori, jenis, dan harga, pencarian, serta pengurutan
- Halaman detail produk: pilih warna (gambar ikut berubah), ukuran, dan jumlah
- Keranjang tersimpan di browser (localStorage), voucher diskon, dan progress gratis ongkir
- Wishlist
- Checkout: data penerima, pilihan ongkir dan pembayaran, lalu pesanan dikirim ke **WhatsApp admin**
- Responsif untuk mobile

## Struktur
```
index.html          # kerangka halaman
css/style.css       # tampilan
js/config.js        # pengaturan toko (nomor WA, ongkir, voucher)
js/products.js      # data produk
js/app.js           # logika aplikasi (router, keranjang, checkout)
assets/             # favicon & foto produk
```

## Kustomisasi cepat
1. **Nomor WhatsApp**: ubah `whatsapp` di `js/config.js` (format `628xxxxxxxxxx`).
2. **Produk**: edit `js/products.js`. Untuk memakai foto asli, simpan di `assets/products/` lalu isi `image: "assets/products/nama-file.jpg"`.
3. **Voucher & ongkir**: atur `vouchers` dan `shippingOptions` di `js/config.js`.

Voucher contoh: `KILANA10` (diskon 10%) dan `HEMAT25` (potongan Rp 25.000).

## Menjalankan di komputer
Buka `index.html` langsung di browser, atau jalankan server lokal:
```bash
python3 -m http.server 8000
# buka http://localhost:8000
```

## Deploy ke GitHub Pages
```bash
git init
git add .
git commit -m "Initial commit: e-Commerce by Kilana"
git branch -M main
git remote add origin https://github.com/<username>/<nama-repo>.git
git push -u origin main
```
Lalu di GitHub buka **Settings → Pages → Build and deployment**, pilih **Deploy from a branch**, branch `main`, folder `/ (root)`, lalu Save. Situs akan aktif di `https://<username>.github.io/<nama-repo>/`.

## Catatan
Ini versi frontend (tanpa backend). Pesanan diteruskan lewat WhatsApp. Jika nanti pindah ke hosting dengan backend, bagian `placeOrder()` di `js/app.js` bisa diganti dengan pemanggilan API atau payment gateway (misalnya Midtrans atau Xendit).
