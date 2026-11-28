// ===== Pengaturan toko — ubah sesuai kebutuhan =====
const STORE_CONFIG = {
  name: "e-Commerce by Kilana",
  brand: "Kilana",

  // ---- Backend Supabase ----
  // Isi dari Supabase Dashboard → Project Settings → API.
  // Selama dua nilai ini kosong, website berjalan di MODE DEMO (data hanya tersimpan di browser).
  // "anon public key" memang aman ditaruh di frontend; keamanan data dijaga oleh aturan RLS di supabase/schema.sql.
  // JANGAN pernah menaruh "service_role key" di sini.
  supabaseUrl: "",       // contoh: "https://abcdefghijkl.supabase.co"
  supabaseAnonKey: "",   // contoh: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...."

  // Nomor WhatsApp admin, format internasional tanpa "+" atau "0" di depan
  whatsapp: "6281234567890",
  instagram: "https://instagram.com/kilana",
  freeShippingMin: 300000, // gratis ongkir reguler mulai nominal ini (samakan dengan schema.sql)
  shippingOptions: [       // biaya harus sama dengan fungsi place_order di schema.sql
    { id: "reguler", label: "Reguler (3–5 hari)", cost: 15000 },
    { id: "express", label: "Express (1–2 hari)", cost: 30000 },
    { id: "ambil", label: "Ambil di toko", cost: 0 }
  ],
  paymentMethods: ["Transfer Bank", "E-Wallet (OVO / DANA / GoPay)", "QRIS", "COD (bayar di tempat)"],

  // Voucher untuk MODE DEMO saja. Di mode Supabase, voucher diatur di tabel `vouchers`.
  demoVouchers: {
    KILANA10: { type: "percent", value: 10, label: "Diskon 10%" },
    HEMAT25: { type: "fixed", value: 25000, label: "Potongan Rp 25.000" }
  },
  // Akun admin bawaan MODE DEMO
  demoAdmin: { email: "admin@kilana.id", password: "admin123" }
};
