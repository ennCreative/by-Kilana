-- Data awal (opsional). Jalankan SETELAH schema.sql.
-- Produk contoh tanpa foto: website menampilkan ilustrasi otomatis sampai kamu upload foto lewat halaman Admin.

insert into public.products (id, name, type, category, price, compare_at, colors, sizes, description, stock, is_new, featured, rating, sold) values
  ('kaos-basic-oversize', 'Kaos Basic Oversize', 'kaos', 'unisex', 129000, 159000, '[{"name":"Hitam","hex":"#22211f"},{"name":"Putih Tulang","hex":"#efe9dd"},{"name":"Sage","hex":"#9aa98c"}]'::jsonb, '{S,M,L,XL,XXL}'::text[], 'Kaos oversize dari cotton combed 24s yang adem dan tidak menerawang. Potongan bahu turun untuk tampilan santai.', 50, false, true, 4.8, 1240),
  ('kemeja-linen-relaxed', 'Kemeja Linen Relaxed', 'kemeja', 'pria', 249000, null, '[{"name":"Krem","hex":"#e3d6bf"},{"name":"Biru Muda","hex":"#a9bfd3"}]'::jsonb, '{M,L,XL}'::text[], 'Kemeja linen campuran katun, ringan dan mudah menyerap keringat. Cocok untuk kerja maupun akhir pekan.', 50, true, true, 4.7, 530),
  ('hoodie-fleece-everyday', 'Hoodie Fleece Everyday', 'hoodie', 'unisex', 299000, 349000, '[{"name":"Abu Misty","hex":"#b7b4ae"},{"name":"Navy","hex":"#2d3a52"},{"name":"Coklat Kopi","hex":"#6b4e3d"}]'::jsonb, '{S,M,L,XL}'::text[], 'Hoodie fleece lembut di bagian dalam dengan kantong kanguru dan tali hoodie yang bisa disesuaikan.', 50, false, true, 4.9, 880),
  ('celana-chino-slim', 'Celana Chino Slim', 'celana', 'pria', 219000, null, '[{"name":"Khaki","hex":"#c2ad86"},{"name":"Hitam","hex":"#22211f"},{"name":"Olive","hex":"#6c6f4b"}]'::jsonb, '{28,30,32,34,36}'::text[], 'Chino slim fit berbahan twill stretch, nyaman dipakai seharian tanpa kehilangan bentuk.', 50, false, false, 4.6, 640),
  ('dress-midi-floral', 'Dress Midi Floral', 'dress', 'wanita', 279000, null, '[{"name":"Terracotta","hex":"#b5532d"},{"name":"Dusty Pink","hex":"#d6a7a0"}]'::jsonb, '{S,M,L}'::text[], 'Dress midi rayon dengan motif bunga kecil, kerut di pinggang dan kancing depan. Busui friendly.', 50, true, true, 4.8, 410),
  ('jaket-denim-classic', 'Jaket Denim Classic', 'jaket', 'unisex', 359000, null, '[{"name":"Light Wash","hex":"#8ea6c2"},{"name":"Dark Wash","hex":"#34466a"}]'::jsonb, '{S,M,L,XL}'::text[], 'Jaket denim 12oz dengan kancing besi dan dua saku dada. Makin bagus seiring waktu.', 50, false, true, 4.7, 300),
  ('blouse-katun-puff', 'Blouse Katun Puff Sleeve', 'kemeja', 'wanita', 189000, null, '[{"name":"Putih","hex":"#f4f1ea"},{"name":"Butter","hex":"#ecd9a4"}]'::jsonb, '{S,M,L,XL}'::text[], 'Blouse katun dengan lengan puff lembut, kerah bulat, dan kancing belakang.', 50, true, false, 4.6, 270),
  ('kaos-polo-knit', 'Polo Knit Premium', 'kaos', 'pria', 199000, null, '[{"name":"Navy","hex":"#2d3a52"},{"name":"Maroon","hex":"#6e2b31"},{"name":"Putih","hex":"#f4f1ea"}]'::jsonb, '{M,L,XL,XXL}'::text[], 'Polo rajut tekstur halus yang tetap rapi. Pilihan aman untuk acara semi-formal.', 50, false, false, 4.5, 350),
  ('kulot-wide-leg', 'Celana Kulot Wide Leg', 'celana', 'wanita', 179000, 209000, '[{"name":"Mocca","hex":"#a68a6d"},{"name":"Hitam","hex":"#22211f"}]'::jsonb, '{S,M,L,XL}'::text[], 'Kulot pinggang karet dengan bahan crepe jatuh. Kaki terlihat lebih jenjang.', 50, false, false, 4.7, 720),
  ('dress-slip-satin', 'Slip Dress Satin', 'dress', 'wanita', 239000, null, '[{"name":"Champagne","hex":"#d9c4a0"},{"name":"Emerald","hex":"#2f5d50"}]'::jsonb, '{S,M,L}'::text[], 'Slip dress satin dengan tali yang bisa diatur. Dipakai sendiri atau dilapis kemeja.', 50, true, false, 4.6, 190),
  ('jaket-bomber-nylon', 'Jaket Bomber Nylon', 'jaket', 'pria', 329000, null, '[{"name":"Olive","hex":"#5d6346"},{"name":"Hitam","hex":"#22211f"}]'::jsonb, '{M,L,XL}'::text[], 'Bomber nylon tahan angin dengan lapisan dalam lembut dan rib di leher, lengan, serta pinggang.', 50, false, false, 4.5, 220),
  ('hoodie-crop-wanita', 'Hoodie Crop', 'hoodie', 'wanita', 249000, null, '[{"name":"Lilac","hex":"#b9a9c9"},{"name":"Krem","hex":"#e3d6bf"}]'::jsonb, '{S,M,L}'::text[], 'Hoodie crop fleece ringan dengan potongan boxy, pas dipadukan celana high-waist.', 50, true, false, 4.7, 330)
on conflict (id) do nothing;

insert into public.vouchers (code, type, value, label) values
  ('KILANA10', 'percent', 10, 'Diskon 10%'),
  ('HEMAT25', 'fixed', 25000, 'Potongan Rp 25.000')
on conflict (code) do nothing;
