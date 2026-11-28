// ===== Pengaturan toko — ubah sesuai kebutuhan =====
const STORE_CONFIG = {
  name: "by Kilana",
  brand: "Kilana",

  // ---- Backend Supabase ----
  // Isi dari Supabase Dashboard → Project Settings → API.
  // Selama dua nilai ini kosong, website berjalan di MODE DEMO (data hanya tersimpan di browser).
  // "anon public key" memang aman ditaruh di frontend; keamanan data dijaga oleh aturan RLS di supabase/schema.sql.
  // JANGAN pernah menaruh "service_role key" di sini.
  supabaseUrl: "https://vicpnrixaxbleaiqkbps.supabase.co",
  supabaseAnonKey: "sb_publishable_KpHg6OFBCLHmGfvrJB--mw_SToSyRR4",

  // Nomor WhatsApp admin, format internasional tanpa "+" atau "0" di depan
  whatsapp: "6281339800335",
  instagram: "https://www.instagram.com/bykilana",

  // ---- Pembayaran ----
  qrisImage: "assets/qris-bykilana.png",   // QRIS statis toko
  qrisMerchant: "BY KILANA CO",
  freeShippingMin: 300000, // gratis ongkir reguler mulai nominal ini (samakan dengan schema.sql)
  shippingOptions: [       // biaya harus sama dengan fungsi place_order di schema.sql
    { id: "reguler", label: "Reguler (3–5 hari)", cost: 15000 },
    { id: "express", label: "Express (1–2 hari)", cost: 30000 },
    { id: "ambil", label: "Ambil di toko", cost: 0 }
  ],
  paymentMethods: ["QRIS", "Transfer Bank", "E-Wallet (OVO / DANA / GoPay)", "COD (bayar di tempat)"],

  // Voucher untuk MODE DEMO saja. Di mode Supabase, voucher diatur di tabel `vouchers`.
  demoVouchers: {
    KILANA10: { type: "percent", value: 10, label: "Diskon 10%" },
    HEMAT25: { type: "fixed", value: 25000, label: "Potongan Rp 25.000" }
  },
  // Akun admin bawaan MODE DEMO
  demoAdmin: { email: "admin@kilana.id", password: "admin123" }
};
