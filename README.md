# e-Commerce by Kilana

Toko online pakaian berbasis web statis (HTML, CSS, JavaScript murni), dengan backend **Supabase** untuk login pembeli, upload produk oleh admin, dan penyimpanan pesanan. Bisa di-deploy ke **GitHub Pages**.

## Fitur
**Pembeli**
- Daftar & masuk akun (wajib login untuk belanja/checkout), lupa password
- Katalog dengan filter, pencarian, urutan; detail produk dengan warna, ukuran, stok
- Keranjang, voucher, wishlist, gratis ongkir
- Checkout → pesanan tersimpan di database, lalu detailnya dikirim ke WhatsApp admin
- Halaman **Akun**: riwayat & status pesanan, simpan alamat

**Admin** (`#/admin`)
- Upload produk baru dengan foto (otomatis dikecilkan), harga, harga coret, stok, ukuran, warna
- Edit, aktif/nonaktifkan, hapus produk
- Kelola pesanan: ubah status (Menunggu Pembayaran → Diproses → Dikirim → Selesai / Dibatalkan), hubungi pembeli via WhatsApp

**Keamanan (di database, bukan cuma di tampilan)**
- Hanya admin yang bisa menambah/mengubah produk dan upload foto (Row Level Security)
- Pembeli tidak bisa menjadikan dirinya admin
- Harga, diskon, ongkir, dan stok dihitung di server (`place_order`), jadi tidak bisa dimanipulasi dari browser
- Pembeli hanya bisa melihat pesanannya sendiri

## Struktur
```
index.html            kerangka halaman
css/style.css         tampilan
js/config.js          pengaturan toko + kunci Supabase
js/products.js        kategori, jenis, & produk contoh
js/api.js             koneksi backend (Supabase / mode demo)
js/app.js             halaman & logika aplikasi
supabase/schema.sql   tabel, keamanan, fungsi pesanan, storage foto
supabase/seed.sql     produk & voucher contoh (opsional)
```

## Mode demo
Selama `supabaseUrl` dan `supabaseAnonKey` di `js/config.js` masih kosong, website berjalan di **mode demo**: semua data (akun, produk, pesanan) hanya tersimpan di browser yang sedang dipakai. Cocok untuk mencoba.
Akun admin demo: `admin@kilana.id` / `admin123`.

## Menghubungkan Supabase (sekali saja)
1. Daftar di <https://supabase.com> → **New project** (pilih region Singapore).
2. Buka **SQL Editor** → tempel isi `supabase/schema.sql` → **Run**. Lalu (opsional) jalankan `supabase/seed.sql` untuk produk contoh.
3. Buka **Project Settings → API**, salin **Project URL** dan **anon public key**, tempel ke `js/config.js`:
   ```js
   supabaseUrl: "https://xxxx.supabase.co",
   supabaseAnonKey: "eyJ...",
   ```
   ⚠️ Jangan pernah memakai **service_role key** di website.
4. Buka **Authentication → URL Configuration**:
   - **Site URL**: `https://<username>.github.io/<nama-repo>/`
   - **Redirect URLs**: tambahkan URL yang sama (dan `http://localhost:8000/` untuk tes lokal).
5. Daftar akun kamu lewat halaman **Daftar** di website, verifikasi email, lalu jadikan admin di SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'emailkamu@gmail.com';
   ```
   Login ulang → menu **Admin** muncul.

Catatan: secara bawaan Supabase mewajibkan verifikasi email saat daftar. Bisa dimatikan di **Authentication → Providers → Email → Confirm email** jika ingin pembeli langsung bisa login.

## Pengaturan lain (`js/config.js`)
- `whatsapp`: nomor admin penerima pesanan (format `628xxxxxxxxxx`)
- `shippingOptions` & `freeShippingMin`: jika diubah, ubah juga angka yang sama di fungsi `place_order` pada `schema.sql`
- Voucher di mode Supabase diatur di tabel `vouchers` (Table Editor)

## Menjalankan di komputer
```bash
python3 -m http.server 8000
# buka http://localhost:8000
```

## Deploy ke GitHub Pages
```bash
git init
git add .
git commit -m "e-Commerce by Kilana"
git branch -M main
git remote add origin https://github.com/<username>/<nama-repo>.git
git push -u origin main
```
GitHub → **Settings → Pages** → *Deploy from a branch* → `main` / `(root)` → Save.
