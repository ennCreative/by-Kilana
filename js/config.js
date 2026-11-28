// ===== Pengaturan toko — ubah sesuai kebutuhan =====
const STORE_CONFIG = {
  name: "e-Commerce by Kilana",
  brand: "Kilana",
  // Nomor WhatsApp penerima pesanan, format internasional tanpa "+" atau "0" di depan
  whatsapp: "6281234567890",
  instagram: "https://instagram.com/kilana",
  currency: "IDR",
  freeShippingMin: 300000, // gratis ongkir mulai nominal ini
  shippingOptions: [
    { id: "reguler", label: "Reguler (3–5 hari)", cost: 15000 },
    { id: "express", label: "Express (1–2 hari)", cost: 30000 },
    { id: "ambil", label: "Ambil di toko", cost: 0 }
  ],
  vouchers: {
    KILANA10: { type: "percent", value: 10, label: "Diskon 10%" },
    HEMAT25: { type: "fixed", value: 25000, label: "Potongan Rp 25.000" }
  }
};
