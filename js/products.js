// ===== Data produk =====
// Produk contoh. Dipakai sebagai data awal di mode demo dan untuk seed database (supabase/seed.sql).
// Setelah Supabase terhubung, kelola produk lewat halaman Admin (#/admin).
// Jika `image` kosong, gambar ilustrasi otomatis dibuat dari `type` + warna pertama.
const SEED_PRODUCTS = [
  { id: "kaos-basic-oversize", name: "Kaos Basic Oversize", type: "kaos", category: "unisex", price: 129000, compareAt: 159000,
    colors: [{ name: "Hitam", hex: "#22211f" }, { name: "Putih Tulang", hex: "#efe9dd" }, { name: "Sage", hex: "#9aa98c" }],
    sizes: ["S", "M", "L", "XL", "XXL"], rating: 4.8, sold: 1240, isNew: false, featured: true,
    description: "Kaos oversize dari cotton combed 24s yang adem dan tidak menerawang. Potongan bahu turun untuk tampilan santai." },
  { id: "kemeja-linen-relaxed", name: "Kemeja Linen Relaxed", type: "kemeja", category: "pria", price: 249000,
    colors: [{ name: "Krem", hex: "#e3d6bf" }, { name: "Biru Muda", hex: "#a9bfd3" }],
    sizes: ["M", "L", "XL"], rating: 4.7, sold: 530, isNew: true, featured: true,
    description: "Kemeja linen campuran katun, ringan dan mudah menyerap keringat. Cocok untuk kerja maupun akhir pekan." },
  { id: "hoodie-fleece-everyday", name: "Hoodie Fleece Everyday", type: "hoodie", category: "unisex", price: 299000, compareAt: 349000,
    colors: [{ name: "Abu Misty", hex: "#b7b4ae" }, { name: "Navy", hex: "#2d3a52" }, { name: "Coklat Kopi", hex: "#6b4e3d" }],
    sizes: ["S", "M", "L", "XL"], rating: 4.9, sold: 880, isNew: false, featured: true,
    description: "Hoodie fleece lembut di bagian dalam dengan kantong kanguru dan tali hoodie yang bisa disesuaikan." },
  { id: "celana-chino-slim", name: "Celana Chino Slim", type: "celana", category: "pria", price: 219000,
    colors: [{ name: "Khaki", hex: "#c2ad86" }, { name: "Hitam", hex: "#22211f" }, { name: "Olive", hex: "#6c6f4b" }],
    sizes: ["28", "30", "32", "34", "36"], rating: 4.6, sold: 640, isNew: false, featured: false,
    description: "Chino slim fit berbahan twill stretch, nyaman dipakai seharian tanpa kehilangan bentuk." },
  { id: "dress-midi-floral", name: "Dress Midi Floral", type: "dress", category: "wanita", price: 279000,
    colors: [{ name: "Terracotta", hex: "#b5532d" }, { name: "Dusty Pink", hex: "#d6a7a0" }],
    sizes: ["S", "M", "L"], rating: 4.8, sold: 410, isNew: true, featured: true,
    description: "Dress midi rayon dengan motif bunga kecil, kerut di pinggang dan kancing depan. Busui friendly." },
  { id: "jaket-denim-classic", name: "Jaket Denim Classic", type: "jaket", category: "unisex", price: 359000,
    colors: [{ name: "Light Wash", hex: "#8ea6c2" }, { name: "Dark Wash", hex: "#34466a" }],
    sizes: ["S", "M", "L", "XL"], rating: 4.7, sold: 300, isNew: false, featured: true,
    description: "Jaket denim 12oz dengan kancing besi dan dua saku dada. Makin bagus seiring waktu." },
  { id: "blouse-katun-puff", name: "Blouse Katun Puff Sleeve", type: "kemeja", category: "wanita", price: 189000,
    colors: [{ name: "Putih", hex: "#f4f1ea" }, { name: "Butter", hex: "#ecd9a4" }],
    sizes: ["S", "M", "L", "XL"], rating: 4.6, sold: 270, isNew: true, featured: false,
    description: "Blouse katun dengan lengan puff lembut, kerah bulat, dan kancing belakang." },
  { id: "kaos-polo-knit", name: "Polo Knit Premium", type: "kaos", category: "pria", price: 199000,
    colors: [{ name: "Navy", hex: "#2d3a52" }, { name: "Maroon", hex: "#6e2b31" }, { name: "Putih", hex: "#f4f1ea" }],
    sizes: ["M", "L", "XL", "XXL"], rating: 4.5, sold: 350, isNew: false, featured: false,
    description: "Polo rajut tekstur halus yang tetap rapi. Pilihan aman untuk acara semi-formal." },
  { id: "kulot-wide-leg", name: "Celana Kulot Wide Leg", type: "celana", category: "wanita", price: 179000, compareAt: 209000,
    colors: [{ name: "Mocca", hex: "#a68a6d" }, { name: "Hitam", hex: "#22211f" }],
    sizes: ["S", "M", "L", "XL"], rating: 4.7, sold: 720, isNew: false, featured: false,
    description: "Kulot pinggang karet dengan bahan crepe jatuh. Kaki terlihat lebih jenjang." },
  { id: "dress-slip-satin", name: "Slip Dress Satin", type: "dress", category: "wanita", price: 239000,
    colors: [{ name: "Champagne", hex: "#d9c4a0" }, { name: "Emerald", hex: "#2f5d50" }],
    sizes: ["S", "M", "L"], rating: 4.6, sold: 190, isNew: true, featured: false,
    description: "Slip dress satin dengan tali yang bisa diatur. Dipakai sendiri atau dilapis kemeja." },
  { id: "jaket-bomber-nylon", name: "Jaket Bomber Nylon", type: "jaket", category: "pria", price: 329000,
    colors: [{ name: "Olive", hex: "#5d6346" }, { name: "Hitam", hex: "#22211f" }],
    sizes: ["M", "L", "XL"], rating: 4.5, sold: 220, isNew: false, featured: false,
    description: "Bomber nylon tahan angin dengan lapisan dalam lembut dan rib di leher, lengan, serta pinggang." },
  { id: "hoodie-crop-wanita", name: "Hoodie Crop", type: "hoodie", category: "wanita", price: 249000,
    colors: [{ name: "Lilac", hex: "#b9a9c9" }, { name: "Krem", hex: "#e3d6bf" }],
    sizes: ["S", "M", "L"], rating: 4.7, sold: 330, isNew: true, featured: false,
    description: "Hoodie crop fleece ringan dengan potongan boxy, pas dipadukan celana high-waist." }
];

const CATEGORIES = [
  { id: "wanita", label: "Wanita" },
  { id: "pria", label: "Pria" },
  { id: "unisex", label: "Unisex" }
];

const TYPES = [
  { id: "kaos", label: "Kaos" },
  { id: "kemeja", label: "Kemeja & Blouse" },
  { id: "hoodie", label: "Hoodie" },
  { id: "jaket", label: "Jaket" },
  { id: "celana", label: "Celana" },
  { id: "dress", label: "Dress" }
];
