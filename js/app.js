/* by Kilana — single page app (hash router).
   Data & login lewat API (js/api.js): Supabase atau mode demo. */
(() => {
  "use strict";

  // ---------- Utilitas ----------
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const app = $("#app");
  const rupiah = (n) => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const typeLabel = (id) => (TYPES.find((t) => t.id === id) || {}).label || id;
  const catLabel = (id) => (CATEGORIES.find((c) => c.id === id) || {}).label || id;
  const fmtDate = (d) => new Date(d).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const slugify = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  const waNumber = (phone) => { const d = String(phone || "").replace(/\D/g, ""); return d.startsWith("0") ? "62" + d.slice(1) : d; };
  const PAY_STATUS = {
    belum_bayar: "Belum Dibayar", menunggu_verifikasi: "Menunggu Verifikasi", diterima: "Pembayaran Diterima",
    ditolak: "Pembayaran Ditolak", cod: "Bayar di Tempat (COD)"
  };
  const isQris = (m) => /qris/i.test(m || "");
  const parseAmount = (v) => { const d = String(v || "").replace(/[^0-9]/g, ""); return d ? parseInt(d, 10) : NaN; };
  const ORDER_STATUS = {
    menunggu_pembayaran: "Menunggu Pembayaran", diproses: "Diproses", dikirim: "Dikirim", selesai: "Selesai", dibatalkan: "Dibatalkan"
  };

  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem("kilana_" + key); return v ? JSON.parse(v) : fallback; }
      catch { return fallback; }
    },
    set(key, val) { try { localStorage.setItem("kilana_" + key, JSON.stringify(val)); } catch { /* abaikan */ } }
  };

  // ---------- State ----------
  let PRODUCTS = [];
  let me = null;                              // profil user yang login
  let cart = store.get("cart", []);           // [{key, id, color, size, qty}]
  let wishlist = store.get("wishlist", []);   // [id]
  let voucher = store.get("voucher_obj", null); // {code, type, value, label}
  let lastOrder = null;
  let pendingImage = undefined;               // Blob foto baru | null (hapus foto) | undefined (tidak berubah)

  const findProduct = (id) => PRODUCTS.find((p) => p.id === id);
  const isAdmin = () => !!me && me.role === "admin";

  function saveCart() { store.set("cart", cart); updateHeader(); }
  function saveWish() { store.set("wishlist", wishlist); updateHeader(); }
  async function reloadProducts() { PRODUCTS = await API.listProducts(); }

  function updateHeader() {
    const count = cart.reduce((s, i) => s + i.qty, 0);
    const cb = $("#cartBadge"); cb.textContent = count; cb.hidden = count === 0;
    const wb = $("#wishBadge"); wb.textContent = wishlist.length; wb.hidden = wishlist.length === 0;
    const acc = $("#accountLink");
    acc.href = me ? "#/account" : "#/login";
    acc.setAttribute("aria-label", me ? "Akun saya" : "Masuk");
    acc.classList.toggle("on", !!me);
    $("#adminLink").hidden = !isAdmin();
  }

  let toastTimer;
  function toast(msg, type) {
    const t = $("#toast");
    t.textContent = msg; t.className = "toast show" + (type ? " " + type : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  async function busy(btn, label, fn) {
    const old = btn.textContent; btn.disabled = true; btn.textContent = label;
    try { return await fn(); } finally { btn.disabled = false; btn.textContent = old; }
  }

  // ---------- Ilustrasi produk (SVG) ----------
  function shade(hex, pct) {
    const n = parseInt(String(hex || "#cccccc").slice(1), 16) || 0;
    const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const f = (c) => Math.max(0, Math.min(255, Math.round(c + (pct < 0 ? c : 255 - c) * pct)));
    return "#" + [f(r), f(g), f(b)].map((c) => c.toString(16).padStart(2, "0")).join("");
  }
  const SHAPES = {
    kaos: `<path d="M72 34 L48 42 L18 74 L40 98 L58 82 L58 196 L142 196 L142 82 L160 98 L182 74 L152 42 L128 34 Q100 58 72 34Z"/>
           <path class="d" d="M72 34 Q100 58 128 34" fill="none"/><path class="d" d="M58 186 H142" fill="none"/>`,
    kemeja: `<path d="M74 30 L52 38 L26 128 L46 134 L60 84 L60 196 L140 196 L140 84 L154 134 L174 128 L148 38 L126 30 L100 58Z"/>
             <path class="d" d="M74 30 L88 52 L100 58 L112 52 L126 30" fill="none"/><path class="d" d="M100 58 V196" fill="none"/>
             <g class="btn"><circle cx="104" cy="80" r="2.4"/><circle cx="104" cy="108" r="2.4"/><circle cx="104" cy="136" r="2.4"/><circle cx="104" cy="164" r="2.4"/></g>`,
    hoodie: `<path d="M66 46 L46 54 L22 146 L44 152 L58 102 L58 196 L142 196 L142 102 L156 152 L178 146 L154 54 L134 46Z"/>
             <path d="M70 48 Q70 12 100 12 Q130 12 130 48 Q100 70 70 48Z"/>
             <path class="d" d="M80 46 Q100 60 120 46" fill="none"/><path class="d" d="M93 62 V86 M107 62 V86" fill="none"/>
             <path class="d" d="M74 150 H126 L134 180 H66Z" fill="none"/>`,
    jaket: `<path d="M72 30 L50 38 L24 136 L46 142 L60 88 L60 196 L140 196 L140 88 L154 142 L176 136 L150 38 L128 30 L112 40 L100 40 L88 40Z"/>
            <path class="d" d="M72 30 L86 62 L100 40 L114 62 L128 30" fill="none"/><path class="d" d="M100 40 V196" fill="none"/>
            <path class="d" d="M70 92 H92 V112 H70Z M108 92 H130 V112 H108Z" fill="none"/><path class="d" d="M60 182 H140" fill="none"/>`,
    celana: `<path d="M62 26 L138 26 L148 196 L112 196 L100 84 L88 196 L52 196Z"/>
             <path class="d" d="M62 40 H138" fill="none"/><path class="d" d="M100 40 V84" fill="none"/>
             <path class="d" d="M68 40 Q76 60 90 58 M132 40 Q124 60 110 58" fill="none"/>`,
    dress: `<path d="M80 24 L120 24 L124 62 Q118 74 118 84 L162 196 L38 196 L82 84 Q82 74 76 62Z"/>
            <path class="d" d="M82 84 Q100 92 118 84" fill="none"/><path class="d" d="M82 24 V10 M118 24 V10" fill="none"/>
            <path class="d" d="M70 120 Q100 128 130 120" fill="none" opacity=".5"/>`
  };
  function productArt(p, colorHex) {
    if (p.image) return `<img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" />`;
    const c = colorHex || (p.colors[0] || {}).hex || "#cccccc";
    return `<svg class="art" viewBox="0 0 200 210" role="img" aria-label="${esc(p.name)}">
      <ellipse cx="100" cy="202" rx="62" ry="5" fill="rgba(0,0,0,.08)"/>
      <g fill="${c}" stroke="${shade(c, -0.28)}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${SHAPES[p.type] || SHAPES.kaos}</g>
    </svg>`;
  }
  // campur warna produk dengan krem palet supaya latar tetap senada
  function tint(hex, amount = 0.8, base = "#f3ead8") {
    const toRgb = (h) => { const n = parseInt(String(h || "#cccccc").slice(1), 16) || 0; return [n >> 16, (n >> 8) & 255, n & 255]; };
    const a = toRgb(hex), b = toRgb(base);
    return "#" + a.map((c, i) => Math.round(c + (b[i] - c) * amount).toString(16).padStart(2, "0")).join("");
  }
  const bgOf = (p, hex) => (p.image ? "#eadfc6" : tint(hex || (p.colors[0] || {}).hex, 0.82));
  const CAT_BG = { wanita: "#ecdde3", pria: "#dfe5eb", unisex: "#e7e8cf" };

  // ---------- Komponen ----------
  const stars = (r) => (r ? `<span class="stars" aria-label="Rating ${r}">★ ${Number(r).toFixed(1)}</span>` : "");

  function productCard(p) {
    const wished = wishlist.includes(p.id);
    const disc = p.compareAt && p.compareAt > p.price ? Math.round((1 - p.price / p.compareAt) * 100) : 0;
    return `<article class="card">
      <a class="card-media" href="#/product/${p.id}" style="--bg:${bgOf(p)}">
        ${productArt(p)}
        <div class="tags">${p.stock <= 0 ? '<span class="tag tag-out">Habis</span>' : ""}${p.isNew ? '<span class="tag">Baru</span>' : ""}${disc ? `<span class="tag tag-sale">-${disc}%</span>` : ""}</div>
      </a>
      <button class="wish ${wished ? "on" : ""}" data-wish="${p.id}" aria-label="Simpan ke wishlist" aria-pressed="${wished}">♥</button>
      <div class="card-body">
        <div class="card-meta">${catLabel(p.category)} · ${typeLabel(p.type)}</div>
        <a href="#/product/${p.id}" class="card-title">${esc(p.name)}</a>
        <div class="price-row"><span class="price">${rupiah(p.price)}</span>${disc ? `<s class="compare">${rupiah(p.compareAt)}</s>` : ""}</div>
        <div class="card-foot">${stars(p.rating)}${p.sold ? `<span class="muted">${p.sold.toLocaleString("id-ID")} terjual</span>` : ""}</div>
        <div class="swatches">${p.colors.map((c) => `<span style="background:${esc(c.hex)}" title="${esc(c.name)}"></span>`).join("")}</div>
      </div>
    </article>`;
  }

  const emptyBox = (title, text, cta) => `<section class="container section"><div class="empty">
    <h1 class="page-title">${title}</h1>${text ? `<p class="muted">${text}</p>` : ""}${cta || ""}</div></section>`;

  // ---------- Halaman toko ----------
  function pageHome() {
    if (!PRODUCTS.length) {
      return emptyBox("Toko sedang disiapkan", "Belum ada produk yang dijual.",
        isAdmin() ? `<a href="#/admin/product/new" class="btn btn-primary">Upload Produk Pertama</a>` : "");
    }
    const byPop = [...PRODUCTS].sort((a, b) => b.sold - a.sold);
    const featured = (PRODUCTS.filter((p) => p.featured).length ? PRODUCTS.filter((p) => p.featured) : byPop).slice(0, 4);
    const newest = (PRODUCTS.filter((p) => p.isNew).length ? PRODUCTS.filter((p) => p.isNew) : PRODUCTS).slice(0, 4);
    const hero = featured[0];
    const hero2 = featured[1] || newest[0];
    const heroHex = (hero.colors[1] || hero.colors[0] || {}).hex;
    return `
    <section class="hero">
      <div class="container hero-grid">
        <div class="hero-copy">
          <p class="eyebrow">Koleksi Terbaru</p>
          <h1>Pakaian sederhana untuk hari-hari yang panjang.</h1>
          <p class="lead">Bahan adem, potongan rapi, warna yang mudah dipadukan. Dibuat untuk dipakai berulang kali.</p>
          <div class="hero-cta">
            <a href="#/shop" class="btn btn-primary">Belanja Sekarang</a>
            ${me ? `<a href="#/shop?sort=new" class="btn btn-ghost">Lihat Produk Baru</a>` : `<a href="#/register" class="btn btn-ghost">Daftar Akun</a>`}
          </div>
          <ul class="hero-points"><li>Gratis ongkir ≥ ${rupiah(STORE_CONFIG.freeShippingMin)}</li><li>Tukar ukuran 7 hari</li><li>Pesan via WhatsApp</li></ul>
        </div>
        <div class="hero-visual">
          <a href="#/product/${hero.id}" class="hero-tile t1" style="--bg:${hero.image ? "#eadfc6" : tint(heroHex, 0.6)}">${productArt(hero, heroHex)}</a>
          ${hero2 && hero2 !== hero ? `<a href="#/product/${hero2.id}" class="hero-tile t2" style="--bg:${bgOf(hero2)}">${productArt(hero2)}</a>` : ""}
        </div>
      </div>
    </section>

    <section class="container section">
      <div class="cat-grid">
        ${CATEGORIES.map((c) => {
          const items = PRODUCTS.filter((p) => p.category === c.id);
          if (!items.length) return "";
          return `<a class="cat-tile" href="#/shop?cat=${c.id}" style="--bg:${CAT_BG[c.id] || "#eadfc6"}">
            <div class="cat-art">${productArt(items[0])}</div>
            <div><h3>${c.label}</h3><span>${items.length} produk →</span></div>
          </a>`;
        }).join("")}
      </div>
    </section>

    <section class="container section">
      <div class="section-head"><h2>Paling Dicari</h2><a href="#/shop" class="link">Lihat semua →</a></div>
      <div class="grid">${featured.map(productCard).join("")}</div>
    </section>

    <section class="banner">
      <div class="container banner-inner">
        <div><p class="eyebrow">Voucher Pelanggan Baru</p><h2>Diskon 10% dengan kode <code>KILANA10</code></h2></div>
        <a href="${me ? "#/shop" : "#/register"}" class="btn btn-light">${me ? "Pakai Sekarang" : "Daftar & Pakai"}</a>
      </div>
    </section>

    <section class="container section">
      <div class="section-head"><h2>Baru Datang</h2><a href="#/shop?sort=new" class="link">Lihat semua →</a></div>
      <div class="grid">${newest.map(productCard).join("")}</div>
    </section>

    <section class="container section perks">
      <div><h4>Bahan Terpilih</h4><p class="muted">Cotton combed, linen, dan rayon yang nyaman di iklim tropis.</p></div>
      <div><h4>Tukar Ukuran</h4><p class="muted">Kurang pas? Tukar ukuran gratis dalam 7 hari.</p></div>
      <div><h4>Pembayaran Mudah</h4><p class="muted">Transfer bank, e-wallet, QRIS, atau COD di area tertentu.</p></div>
    </section>`;
  }

  function pageShop(parts, q) {
    const cat = q.get("cat") || "";
    const type = q.get("type") || "";
    const sort = q.get("sort") || "popular";
    const search = (q.get("q") || "").trim().toLowerCase();
    const maxPrice = Number(q.get("max")) || 0;

    const list = PRODUCTS.filter((p) =>
      (!cat || p.category === cat) && (!type || p.type === type) && (!maxPrice || p.price <= maxPrice) &&
      (!search || (p.name + " " + p.description + " " + typeLabel(p.type) + " " + catLabel(p.category)).toLowerCase().includes(search)));
    const sorters = {
      popular: (a, b) => b.sold - a.sold,
      new: (a, b) => (b.isNew - a.isNew) || String(b.createdAt || "").localeCompare(String(a.createdAt || "")),
      "price-asc": (a, b) => a.price - b.price,
      "price-desc": (a, b) => b.price - a.price,
      rating: (a, b) => b.rating - a.rating
    };
    list.sort(sorters[sort] || sorters.popular);

    const title = search ? `Hasil untuk “${esc(search)}”` : cat ? catLabel(cat) : type ? typeLabel(type) : "Semua Produk";
    const chip = (key, val, label, current) =>
      `<button class="chip ${current === val ? "active" : ""}" data-filter="${key}" data-value="${val}">${label}</button>`;
    const opt = (v, l) => `<option value="${v}" ${sort === v ? "selected" : ""}>${l}</option>`;

    return `
    <section class="container section">
      <nav class="crumbs"><a href="#/">Beranda</a> / <span>Belanja</span></nav>
      <div class="shop-head">
        <div><h1 class="page-title">${title}</h1><p class="muted">${list.length} produk</p></div>
        <label class="sort">Urutkan
          <select id="sortSelect">${opt("popular", "Terlaris")}${opt("new", "Terbaru")}${opt("rating", "Rating tertinggi")}${opt("price-asc", "Harga terendah")}${opt("price-desc", "Harga tertinggi")}</select>
        </label>
      </div>
      <div class="filters">
        <div class="chip-row">${chip("cat", "", "Semua", cat)}${CATEGORIES.map((c) => chip("cat", c.id, c.label, cat)).join("")}</div>
        <div class="chip-row">${chip("type", "", "Semua jenis", type)}${TYPES.map((t) => chip("type", t.id, t.label, type)).join("")}</div>
        <div class="chip-row">${chip("max", "", "Semua harga", maxPrice ? String(maxPrice) : "")}${chip("max", "200000", "≤ Rp 200rb", String(maxPrice))}${chip("max", "300000", "≤ Rp 300rb", String(maxPrice))}</div>
      </div>
      ${list.length ? `<div class="grid">${list.map(productCard).join("")}</div>`
        : `<div class="empty"><p>Produk tidak ditemukan.</p><a href="#/shop" class="btn btn-ghost">Reset filter</a></div>`}
    </section>`;
  }

  function pageProduct(parts) {
    const p = findProduct(parts[1]);
    if (!p) return pageNotFound();
    const related = PRODUCTS.filter((x) => x.id !== p.id && (x.type === p.type || x.category === p.category)).slice(0, 4);
    const wished = wishlist.includes(p.id);
    const out = p.stock <= 0;
    const disc = p.compareAt && p.compareAt > p.price;
    return `
    <section class="container section">
      <nav class="crumbs"><a href="#/">Beranda</a> / <a href="#/shop?cat=${p.category}">${catLabel(p.category)}</a> / <span>${esc(p.name)}</span></nav>
      <div class="pdp">
        <div class="pdp-media" id="pdpMedia" style="--bg:${bgOf(p)}">${productArt(p)}</div>
        <div class="pdp-info">
          <div class="card-meta">${catLabel(p.category)} · ${typeLabel(p.type)}</div>
          <h1 class="pdp-title">${esc(p.name)}</h1>
          <div class="card-foot">${stars(p.rating)}${p.sold ? `<span class="muted">${p.sold.toLocaleString("id-ID")} terjual</span>` : ""}</div>
          <div class="price-row big"><span class="price">${rupiah(p.price)}</span>${disc ? `<s class="compare">${rupiah(p.compareAt)}</s>` : ""}</div>
          <p class="stock ${out ? "out" : p.stock <= 10 ? "low" : ""}">${out ? "Stok habis" : p.stock <= 10 ? `Sisa ${p.stock} lagi!` : "Stok tersedia"}</p>
          <p>${esc(p.description).replace(/\n/g, "<br>")}</p>

          <div class="opt">
            <div class="opt-label">Warna: <strong id="colorName">${esc((p.colors[0] || {}).name)}</strong></div>
            <div class="color-opts">${p.colors.map((c, i) =>
              `<button class="color-opt ${i === 0 ? "active" : ""}" data-color="${i}" style="--c:${esc(c.hex)}" aria-label="${esc(c.name)}"></button>`).join("")}</div>
          </div>
          <div class="opt">
            <div class="opt-label">Ukuran <a href="#/about" class="link small">Panduan ukuran</a></div>
            <div class="size-opts">${p.sizes.map((s) => `<button class="size-opt" data-size="${esc(s)}">${esc(s)}</button>`).join("")}</div>
          </div>
          <div class="opt qty-row">
            <div class="qty"><button data-qty="-1" aria-label="Kurangi">−</button><input id="qtyInput" type="number" min="1" max="${Math.max(1, Math.min(99, p.stock))}" value="1" aria-label="Jumlah"/><button data-qty="1" aria-label="Tambah">+</button></div>
            <button class="btn btn-primary grow" id="addToCart" ${out ? "disabled" : ""}>${out ? "Stok Habis" : "Tambah ke Keranjang"}</button>
            <button class="icon-btn wish-lg ${wished ? "on" : ""}" data-wish="${p.id}" aria-label="Wishlist">♥</button>
          </div>
          <button class="btn btn-ghost full" id="buyNow" ${out ? "disabled" : ""}>Beli Sekarang</button>
          ${!me ? `<p class="muted small center">Kamu perlu <a class="link" href="#/login?next=${encodeURIComponent("/product/" + p.id)}">masuk</a> atau <a class="link" href="#/register">daftar</a> untuk berbelanja.</p>` : ""}
          ${isAdmin() ? `<a class="link small" href="#/admin/product/${p.id}">✎ Edit produk ini</a>` : ""}
          <ul class="pdp-notes">
            <li>Gratis ongkir untuk belanja ≥ ${rupiah(STORE_CONFIG.freeShippingMin)}</li>
            <li>Tukar ukuran gratis dalam 7 hari</li>
            <li>Dikirim 1×24 jam di hari kerja</li>
          </ul>
        </div>
      </div>
    </section>
    ${related.length ? `<section class="container section"><div class="section-head"><h2>Mungkin Kamu Suka</h2></div><div class="grid">${related.map(productCard).join("")}</div></section>` : ""}`;
  }

  // ---------- Keranjang & checkout ----------
  function cartTotals() {
    const lines = cart.map((i) => ({ ...i, product: findProduct(i.id) })).filter((l) => l.product);
    const subtotal = lines.reduce((s, l) => s + l.product.price * l.qty, 0);
    let discount = 0;
    if (voucher) discount = voucher.type === "percent" ? Math.round(subtotal * voucher.value / 100) : Math.min(voucher.value, subtotal);
    return { lines, subtotal, discount };
  }

  function pageCart() {
    const { lines, subtotal, discount } = cartTotals();
    if (cart.length !== lines.length) { cart = lines.map(({ product, ...i }) => i); saveCart(); }
    if (!lines.length) return emptyBox("Keranjang masih kosong", "Yuk, cari pakaian favoritmu.", `<a href="#/shop" class="btn btn-primary">Mulai Belanja</a>`);
    const net = subtotal - discount;
    const remaining = STORE_CONFIG.freeShippingMin - net;
    const pct = Math.min(100, (net / STORE_CONFIG.freeShippingMin) * 100);
    return `
    <section class="container section">
      <h1 class="page-title">Keranjang</h1>
      <div class="cart-layout">
        <div class="cart-lines">
          ${lines.map((l) => {
            const c = l.product.colors[l.color] || l.product.colors[0] || {};
            const over = l.qty > l.product.stock;
            return `<div class="line">
              <a href="#/product/${l.id}" class="line-media" style="--bg:${bgOf(l.product, c.hex)}">${productArt(l.product, c.hex)}</a>
              <div class="line-info">
                <a href="#/product/${l.id}" class="card-title">${esc(l.product.name)}</a>
                <div class="muted small">${esc(c.name)} · Ukuran ${esc(l.size)}</div>
                ${over ? `<div class="error small">Stok tersisa ${l.product.stock}</div>` : ""}
                <div class="qty sm"><button data-line-qty="-1" data-key="${esc(l.key)}">−</button><span>${l.qty}</span><button data-line-qty="1" data-key="${esc(l.key)}">+</button></div>
              </div>
              <div class="line-end">
                <strong>${rupiah(l.product.price * l.qty)}</strong>
                <button class="link small" data-remove="${esc(l.key)}">Hapus</button>
              </div>
            </div>`;
          }).join("")}
        </div>
        <aside class="summary">
          <div class="ship-progress">
            <p class="small">${remaining > 0 ? `Tambah <strong>${rupiah(remaining)}</strong> lagi untuk gratis ongkir` : "🎉 Kamu dapat gratis ongkir reguler!"}</p>
            <div class="bar"><span style="width:${pct}%"></span></div>
          </div>
          <form class="voucher" id="voucherForm">
            <input id="voucherInput" placeholder="Kode voucher" value="${voucher ? esc(voucher.code) : ""}" aria-label="Kode voucher"/>
            <button class="btn btn-ghost" type="submit">${voucher ? "Ganti" : "Pakai"}</button>
          </form>
          ${voucher ? `<p class="small ok">Voucher ${esc(voucher.code)} aktif — ${esc(voucher.label)} <button class="link small" id="removeVoucher">hapus</button></p>` : ""}
          <dl class="totals">
            <div><dt>Subtotal</dt><dd>${rupiah(subtotal)}</dd></div>
            ${discount ? `<div><dt>Diskon</dt><dd class="ok">− ${rupiah(discount)}</dd></div>` : ""}
            <div><dt>Ongkir</dt><dd class="muted">Dihitung saat checkout</dd></div>
            <div class="grand"><dt>Total</dt><dd>${rupiah(net)}</dd></div>
          </dl>
          <a href="#/checkout" class="btn btn-primary full">Lanjut ke Checkout</a>
          <a href="#/shop" class="btn btn-ghost full">Lanjut Belanja</a>
        </aside>
      </div>
    </section>`;
  }

  function pageCheckout() {
    if (requireLogin()) return null;
    const { lines } = cartTotals();
    if (!lines.length) { location.hash = "#/cart"; return null; }
    const val = (k) => esc(me[k] || "");
    return `
    <section class="container section">
      <nav class="crumbs"><a href="#/cart">Keranjang</a> / <span>Checkout</span></nav>
      <h1 class="page-title">Checkout</h1>
      <div class="cart-layout">
        <form class="checkout-form" id="checkoutForm" novalidate>
          <fieldset>
            <legend>Data Penerima</legend>
            <label>Nama lengkap<input name="name" required value="${val("full_name")}" autocomplete="name"/></label>
            <label>No. WhatsApp<input name="phone" required inputmode="tel" value="${val("phone")}" autocomplete="tel" placeholder="08xxxxxxxxxx"/></label>
            <label>Alamat lengkap<textarea name="address" required rows="3" autocomplete="street-address">${val("address")}</textarea></label>
            <div class="two">
              <label>Kota / Kabupaten<input name="city" required value="${val("city")}" autocomplete="address-level2"/></label>
              <label>Kode pos<input name="zip" inputmode="numeric" value="${val("zip")}" autocomplete="postal-code"/></label>
            </div>
          </fieldset>
          <fieldset>
            <legend>Pengiriman</legend>
            ${STORE_CONFIG.shippingOptions.map((s, i) => `<label class="radio"><input type="radio" name="shipping" value="${s.id}" ${i === 0 ? "checked" : ""}/>
              <span>${esc(s.label)}</span><strong data-ship-cost="${s.id}"></strong></label>`).join("")}
          </fieldset>
          <fieldset>
            <legend>Pembayaran</legend>
            ${STORE_CONFIG.paymentMethods.map((m, i) => `<label class="radio"><input type="radio" name="payment" value="${esc(m)}" ${i === 0 ? "checked" : ""}/><span>${esc(m)}${isQris(m) ? ' <span class="pill">Disarankan</span>' : ""}</span></label>`).join("")}
            <p class="muted small">Untuk QRIS, kode QR dan form upload bukti bayar muncul setelah pesanan dibuat.</p>
          </fieldset>
          <label>Catatan (opsional)<textarea name="note" rows="2" placeholder="Contoh: tolong bungkus kado"></textarea></label>
          <p class="error" id="formError" hidden></p>
        </form>
        <aside class="summary">
          <h3>Ringkasan Pesanan</h3>
          <ul class="mini-lines">${lines.map((l) => {
            const c = l.product.colors[l.color] || l.product.colors[0] || {};
            return `<li><span>${esc(l.product.name)} <span class="muted small">(${esc(c.name)}, ${esc(l.size)}) ×${l.qty}</span></span><span>${rupiah(l.product.price * l.qty)}</span></li>`;
          }).join("")}</ul>
          <dl class="totals" id="checkoutTotals"></dl>
          <button class="btn btn-primary full" id="placeOrder" type="button">Buat Pesanan</button>
          <p class="muted small center">Setelah pesanan dibuat, kamu bisa langsung membayar dan mengupload bukti pembayaran. Detail pesanan juga dikirim ke WhatsApp admin.</p>
        </aside>
      </div>
    </section>`;
  }

  function shippingCost(id, net) {
    const s = STORE_CONFIG.shippingOptions.find((x) => x.id === id) || STORE_CONFIG.shippingOptions[0];
    if (s.id === "reguler" && net >= STORE_CONFIG.freeShippingMin) return { ...s, cost: 0, free: true };
    return s;
  }

  function renderCheckoutTotals() {
    const box = $("#checkoutTotals"); if (!box) return;
    const { subtotal, discount } = cartTotals();
    const net = subtotal - discount;
    $$("[data-ship-cost]").forEach((el) => { const s = shippingCost(el.dataset.shipCost, net); el.textContent = s.free ? "Gratis" : rupiah(s.cost); });
    const ship = shippingCost(($('input[name="shipping"]:checked') || {}).value, net);
    box.innerHTML = `
      <div><dt>Subtotal</dt><dd>${rupiah(subtotal)}</dd></div>
      ${discount ? `<div><dt>Diskon (${esc(voucher.code)})</dt><dd class="ok">− ${rupiah(discount)}</dd></div>` : ""}
      <div><dt>Ongkir</dt><dd>${ship.free ? "Gratis" : rupiah(ship.cost)}</dd></div>
      <div class="grand"><dt>Total</dt><dd>${rupiah(net + ship.cost)}</dd></div>`;
  }

  function orderWhatsappText(o) {
    const ship = STORE_CONFIG.shippingOptions.find((s) => s.id === o.shipping_method) || { label: o.shipping_method };
    return [
      `Halo ${STORE_CONFIG.brand}, saya sudah membuat pesanan 🙏`,
      `No. Pesanan: *${o.id}*`, "",
      ...o.items.map((it, i) => `${i + 1}. ${it.name} — ${it.color}, ${it.size} ×${it.qty} = ${rupiah(it.price * it.qty)}`), "",
      `Subtotal: ${rupiah(o.subtotal)}`,
      o.discount ? `Diskon (${o.voucher_code}): -${rupiah(o.discount)}` : null,
      `Ongkir (${ship.label}): ${o.shipping_cost ? rupiah(o.shipping_cost) : "Gratis"}`,
      `*Total: ${rupiah(o.total)}*`,
      `Pembayaran: ${o.payment_method}`,
      o.payment_status !== "cod" ? `Bukti bayar saya upload di website (Akun → Pesanan ${o.id}).` : null, "",
      `Nama: ${o.recipient_name}`, `No. WA: ${o.phone}`,
      `Alamat: ${o.address}, ${o.city}${o.zip ? " " + o.zip : ""}`,
      o.note ? `Catatan: ${o.note}` : null
    ].filter((x) => x !== null).join("\n");
  }

  async function placeOrder(btn) {
    const form = $("#checkoutForm");
    const err = $("#formError");
    const data = Object.fromEntries(new FormData(form).entries());
    Object.keys(data).forEach((k) => (data[k] = String(data[k]).trim()));
    const missing = ["name", "phone", "address", "city"].filter((k) => !data[k]);
    const badPhone = data.phone && !/^\+?[0-9 -]{9,16}$/.test(data.phone);
    if (missing.length || badPhone) {
      err.textContent = missing.length ? "Mohon lengkapi nama, no. WhatsApp, alamat, dan kota." : "No. WhatsApp tidak valid.";
      err.hidden = false;
      form.elements[missing[0] || "phone"].focus();
      return;
    }
    err.hidden = true;
    // buka jendela lebih dulu supaya tidak diblokir popup blocker
    const waWin = window.open("about:blank", "_blank");
    try {
      const order = await busy(btn, "Memproses…", () => API.placeOrder({
        items: cart.map((i) => ({ id: i.id, color: i.color, size: i.size, qty: i.qty })),
        shipping: data.shipping, payment: data.payment, voucher: voucher ? voucher.code : null,
        name: data.name, phone: data.phone, address: data.address, city: data.city, zip: data.zip, note: data.note
      }));
      lastOrder = order;
      API.updateProfile(me.id, { full_name: me.full_name || data.name, phone: data.phone, address: data.address, city: data.city, zip: data.zip })
        .then((p) => { if (p) me = { ...me, ...p }; }).catch(() => {});
      const url = `https://wa.me/${STORE_CONFIG.whatsapp}?text=${encodeURIComponent(orderWhatsappText(order))}`;
      if (waWin) waWin.location.href = url;
      cart = []; voucher = null; store.set("voucher_obj", null); saveCart();
      await reloadProducts();
      location.hash = `#/order/${order.id}?baru=1`;
    } catch (e) {
      if (waWin) waWin.close();
      err.textContent = e.message; err.hidden = false;
      await reloadProducts().catch(() => {});
    }
  }

  function pageSuccess(parts) { location.hash = `#/order/${parts[1] || ""}?baru=1`; return null; }

  function paymentPanel(o) {
    const st = o.payment_status || "belum_bayar";
    if (o.status === "dibatalkan") return `<div class="pay-box"><p class="muted">Pesanan ini dibatalkan.</p></div>`;
    if (st === "cod") return `<div class="pay-box"><h3>Bayar di Tempat (COD)</h3><p>Siapkan uang pas <strong>${rupiah(o.total)}</strong> saat paket diterima.</p></div>`;
    if (st === "diterima") return `<div class="pay-box ok-box"><h3>✓ Pembayaran diterima</h3><p>Terima kasih! Pesananmu sedang kami proses.</p>${o.payment_proof ? `<img class="proof-thumb" data-proof="${esc(o.payment_proof)}" alt="Bukti bayar"/>` : ""}</div>`;
    if (st === "menunggu_verifikasi") return `<div class="pay-box"><h3>Bukti bayar terkirim</h3>
      <p>Nominal <strong>${rupiah(o.paid_amount)}</strong> sesuai tagihan. Admin akan memverifikasi bukti pembayaranmu secepatnya.</p>
      ${o.payment_proof ? `<img class="proof-thumb" data-proof="${esc(o.payment_proof)}" alt="Bukti bayar"/>` : ""}</div>`;
    const qris = isQris(o.payment_method);
    return `<div class="pay-box">
      ${st === "ditolak" ? `<div class="reject-box"><strong>Pembayaran ditolak.</strong> ${esc(o.payment_note || "Silakan upload ulang bukti pembayaran yang benar.")}</div>` : ""}
      <h3>${qris ? "Bayar dengan QRIS" : "Pembayaran"}</h3>
      <div class="pay-total"><span>Total tagihan</span><strong>${rupiah(o.total)}</strong></div>
      ${qris ? `<div class="qris-wrap"><img src="${esc(STORE_CONFIG.qrisImage)}" alt="QRIS ${esc(STORE_CONFIG.qrisMerchant)}" class="qris-img"/>
        <a class="link small" href="${esc(STORE_CONFIG.qrisImage)}" download="QRIS-byKilana.png">⬇ Unduh gambar QRIS</a></div>
        <ol class="pay-steps"><li>Buka aplikasi m-banking / e-wallet (GoPay, OVO, DANA, ShopeePay, dll), pilih <strong>Scan QRIS</strong>.</li>
        <li>Scan kode di atas (atau unggah gambar QRIS dari galeri), pastikan nama merchant <strong>${esc(STORE_CONFIG.qrisMerchant)}</strong>.</li>
        <li>Masukkan nominal <strong>${rupiah(o.total)}</strong>, lalu bayar dan simpan screenshot buktinya.</li></ol>`
      : `<p>Detail rekening / akun ${esc(o.payment_method)} akan dikirim admin lewat WhatsApp. Setelah membayar, upload buktinya di bawah ini.</p>`}
      <div class="note-box">⚠️ <strong>Note:</strong> Pastikan nominal yang di input sesuai dengan tagihan (<strong>${rupiah(o.total)}</strong>). Pembayaran dengan nominal yang tidak sesuai akan <strong>ditolak</strong>.</div>
      <form id="paymentForm" class="stack pay-form" data-order="${esc(o.id)}" novalidate>
        <h4>Upload bukti pembayaran</h4>
        <label>Nominal yang dibayar (Rp)<input name="amount" inputmode="numeric" autocomplete="off" placeholder="contoh: ${o.total.toLocaleString("id-ID")}" required/></label>
        <label>Foto / screenshot bukti bayar<input type="file" name="proof" id="proofInput" accept="image/jpeg,image/png,image/webp" required/></label>
        <img id="proofPreview" class="proof-thumb" alt="" hidden/>
        <p class="ocr-status" id="ocrStatus" hidden></p>
        <p class="error" id="payError" hidden></p>
        <p class="muted small">Bukti akan diperiksa otomatis: nominal <strong>${rupiah(o.total)}</strong> harus terlihat jelas di screenshot.</p>
        <button class="btn btn-primary full" type="submit" id="payBtn">Kirim Bukti Pembayaran</button>
      </form>
    </div>`;
  }

  async function pageOrder(parts, q) {
    if (requireLogin()) return null;
    const o = (lastOrder && lastOrder.id === parts[1]) ? lastOrder : await API.getOrder(parts[1]);
    if (!o) return emptyBox("Pesanan tidak ditemukan", "", `<a href="#/account" class="btn btn-primary">Pesanan Saya</a>`);
    lastOrder = o;
    const fresh = q.get("baru") === "1";
    return `<section class="container section">
      <nav class="crumbs"><a href="#/account">Akun</a> / <span>Pesanan ${esc(o.id)}</span></nav>
      ${fresh ? `<div class="fresh-banner"><div class="check">✓</div><div><h1 class="page-title">Pesanan dibuat!</h1>
        <p class="muted">Detail pesanan sudah dikirim ke WhatsApp admin. Kalau WhatsApp tidak terbuka, <a class="link" target="_blank" rel="noopener" href="https://wa.me/${STORE_CONFIG.whatsapp}?text=${encodeURIComponent(orderWhatsappText(o))}">klik di sini</a>.</p></div></div>`
        : `<h1 class="page-title">Pesanan ${esc(o.id)}</h1>`}
      <div class="cart-layout order-layout">
        ${paymentPanel(o)}
        <aside class="summary">
          <div class="order-head"><strong>${esc(o.id)}</strong><span class="status s-${esc(o.status)}">${ORDER_STATUS[o.status] || esc(o.status)}</span></div>
          <div class="muted small">${fmtDate(o.created_at)} · ${esc(o.payment_method)}</div>
          <div class="pay-chip p-${esc(o.payment_status || "belum_bayar")}">${PAY_STATUS[o.payment_status] || "Belum Dibayar"}</div>
          <ul class="mini-lines">${o.items.map((it) => `<li><span>${esc(it.name)} <span class="muted small">(${esc(it.color)}, ${esc(it.size)}) ×${it.qty}</span></span><span>${rupiah(it.price * it.qty)}</span></li>`).join("")}</ul>
          <dl class="totals">
            <div><dt>Subtotal</dt><dd>${rupiah(o.subtotal)}</dd></div>
            ${o.discount ? `<div><dt>Diskon (${esc(o.voucher_code)})</dt><dd class="ok">− ${rupiah(o.discount)}</dd></div>` : ""}
            <div><dt>Ongkir</dt><dd>${o.shipping_cost ? rupiah(o.shipping_cost) : "Gratis"}</dd></div>
            <div class="grand"><dt>Total</dt><dd>${rupiah(o.total)}</dd></div>
          </dl>
          <p class="small muted">Dikirim ke: ${esc(o.recipient_name)} · ${esc(o.phone)}<br/>${esc(o.address)}, ${esc(o.city)} ${esc(o.zip || "")}</p>
          <a href="#/shop" class="btn btn-ghost full">Belanja Lagi</a>
        </aside>
      </div>
    </section>`;
  }

  function pageWishlist() {
    const list = wishlist.map(findProduct).filter(Boolean);
    return `<section class="container section">
      <h1 class="page-title">Wishlist</h1>
      ${list.length ? `<div class="grid">${list.map(productCard).join("")}</div>`
        : `<div class="empty"><p class="muted">Belum ada produk yang disimpan. Tekan ♥ pada produk untuk menyimpannya.</p><a href="#/shop" class="btn btn-primary">Jelajahi Produk</a></div>`}
    </section>`;
  }

  // ---------- Login, daftar, akun ----------
  function requireLogin() {
    if (me) return false;
    const next = location.hash.replace(/^#/, "") || "/";
    toast("Silakan masuk terlebih dahulu");
    location.hash = "#/login?next=" + encodeURIComponent(next);
    return true;
  }
  const nextFrom = (q) => { const n = q.get("next") || "/"; return n.startsWith("/") ? n : "/"; };

  function authShell(inner) {
    return `<section class="container section"><div class="auth">
      <div class="auth-side"><div class="logo"><span class="logo-by">by</span>Kilana</div>
        <p>Masuk untuk belanja, simpan alamat, dan lacak status pesananmu.</p>
        <ul class="hero-points col"><li>Checkout lebih cepat</li><li>Riwayat pesanan tersimpan</li><li>Voucher khusus member</li></ul></div>
      <div class="auth-card">${inner}</div></div></section>`;
  }

  function pageLogin(parts, q) {
    if (me) { location.hash = "#" + nextFrom(q); return null; }
    const demo = API.mode === "demo"
      ? `<p class="hint">Mode demo — admin: <code>${esc(STORE_CONFIG.demoAdmin.email)}</code> / <code>${esc(STORE_CONFIG.demoAdmin.password)}</code></p>` : "";
    return authShell(`
      <h1 class="page-title">Masuk</h1>
      <form id="loginForm" class="stack" data-next="${esc(nextFrom(q))}">
        <label>Email<input type="email" name="email" required autocomplete="email"/></label>
        <label>Password<input type="password" name="password" required autocomplete="current-password" minlength="6"/></label>
        <p class="error" id="authError" hidden></p>
        <button class="btn btn-primary full" type="submit">Masuk</button>
      </form>
      <p class="small center"><button class="link small" id="forgotBtn" type="button">Lupa password?</button></p>
      <p class="center">Belum punya akun? <a class="link" href="#/register${q.get("next") ? "?next=" + encodeURIComponent(nextFrom(q)) : ""}">Daftar sekarang</a></p>
      ${demo}`);
  }

  function pageRegister(parts, q) {
    if (me) { location.hash = "#/account"; return null; }
    return authShell(`
      <h1 class="page-title">Buat Akun</h1>
      <form id="registerForm" class="stack" data-next="${esc(nextFrom(q))}">
        <label>Nama lengkap<input name="fullName" required autocomplete="name"/></label>
        <label>No. WhatsApp<input name="phone" required inputmode="tel" autocomplete="tel" placeholder="08xxxxxxxxxx"/></label>
        <label>Email<input type="email" name="email" required autocomplete="email"/></label>
        <label>Password<input type="password" name="password" required minlength="6" autocomplete="new-password" placeholder="Minimal 6 karakter"/></label>
        <label>Ulangi password<input type="password" name="password2" required minlength="6" autocomplete="new-password"/></label>
        <p class="error" id="authError" hidden></p>
        <button class="btn btn-primary full" type="submit">Daftar</button>
      </form>
      <p class="center">Sudah punya akun? <a class="link" href="#/login">Masuk</a></p>`);
  }

  async function pageAccount() {
    if (requireLogin()) return null;
    const orders = await API.listMyOrders(me.id);
    const val = (k) => esc(me[k] || "");
    return `<section class="container section">
      <div class="shop-head"><div><h1 class="page-title">Halo, ${esc(me.full_name || me.email)}</h1><p class="muted">${esc(me.email)}${isAdmin() ? ' · <span class="tag">Admin</span>' : ""}</p></div>
        <div class="row-gap">${isAdmin() ? `<a href="#/admin" class="btn btn-primary">Dashboard Admin</a>` : ""}<button class="btn btn-ghost" id="logoutBtn">Keluar</button></div></div>
      <div class="account-grid">
        <div>
          <h2 class="h-sm">Pesanan Saya</h2>
          ${orders.length ? orders.map((o) => `<div class="order-card">
            <div class="order-head"><strong>${esc(o.id)}</strong><span class="status s-${esc(o.status)}">${ORDER_STATUS[o.status] || esc(o.status)}</span></div>
            <div class="muted small">${fmtDate(o.created_at)} · ${esc(o.payment_method)}</div>
            <div class="pay-chip p-${esc(o.payment_status || "belum_bayar")}">${PAY_STATUS[o.payment_status] || "Belum Dibayar"}</div>
            <ul class="mini-lines">${o.items.map((it) => `<li><span>${esc(it.name)} <span class="muted small">(${esc(it.color)}, ${esc(it.size)}) ×${it.qty}</span></span><span>${rupiah(it.price * it.qty)}</span></li>`).join("")}</ul>
            <div class="order-foot"><span>Total</span><strong>${rupiah(o.total)}</strong></div>
            <a href="#/order/${esc(o.id)}" class="btn ${["belum_bayar", "ditolak"].includes(o.payment_status) && o.status !== "dibatalkan" ? "btn-primary" : "btn-ghost"} btn-sm order-cta">${["belum_bayar", "ditolak"].includes(o.payment_status) && o.status !== "dibatalkan" ? "Bayar & Upload Bukti" : "Lihat Detail"}</a>
          </div>`).join("") : `<div class="empty compact"><p class="muted">Belum ada pesanan.</p><a href="#/shop" class="btn btn-ghost">Mulai Belanja</a></div>`}
        </div>
        <form id="profileForm" class="checkout-form">
          <fieldset><legend>Data Diri & Alamat</legend>
            <label>Nama lengkap<input name="full_name" value="${val("full_name")}" required/></label>
            <label>No. WhatsApp<input name="phone" value="${val("phone")}" inputmode="tel"/></label>
            <label>Alamat<textarea name="address" rows="3">${val("address")}</textarea></label>
            <div class="two"><label>Kota<input name="city" value="${val("city")}"/></label><label>Kode pos<input name="zip" value="${val("zip")}"/></label></div>
            <button class="btn btn-primary" type="submit">Simpan</button>
          </fieldset>
        </form>
      </div>
    </section>`;
  }

  // ---------- Admin ----------
  function adminGuard() {
    if (requireLogin()) return null;
    if (!isAdmin()) return emptyBox("Khusus Admin", "Halaman ini hanya bisa dibuka oleh akun admin.", `<a href="#/" class="btn btn-primary">Kembali</a>`);
    return false;
  }
  const adminNav = (active) => `<div class="admin-nav">
    <a href="#/admin" class="${active === "products" ? "active" : ""}">Produk</a>
    <a href="#/admin/orders" class="${active === "orders" ? "active" : ""}">Pesanan</a>
    <a href="#/admin/product/new" class="btn btn-primary btn-sm">+ Upload Produk</a></div>`;

  async function pageAdmin(parts, q) {
    const g = adminGuard(); if (g !== false) return g;
    if (parts[1] === "product") return pageAdminProductForm(parts[2]);
    if (parts[1] === "orders") return pageAdminOrders(q);
    const all = await API.listProducts({ includeInactive: true });
    const search = (q.get("q") || "").toLowerCase();
    const list = all.filter((p) => !search || (p.name + p.id).toLowerCase().includes(search));
    const outCount = all.filter((p) => p.stock <= 0).length;
    return `<section class="container section">
      <h1 class="page-title">Dashboard Admin</h1>
      ${adminNav("products")}
      <div class="stats">
        <div><span>Total produk</span><strong>${all.length}</strong></div>
        <div><span>Aktif dijual</span><strong>${all.filter((p) => p.active).length}</strong></div>
        <div><span>Stok habis</span><strong class="${outCount ? "warn" : ""}">${outCount}</strong></div>
      </div>
      <form id="adminSearch" class="admin-search"><input name="q" placeholder="Cari nama / ID produk…" value="${esc(search)}"/></form>
      ${list.length ? `<div class="table-wrap"><table class="admin-table">
        <thead><tr><th></th><th>Produk</th><th>Kategori</th><th>Harga</th><th>Stok</th><th>Status</th><th></th></tr></thead>
        <tbody>${list.map((p) => `<tr class="${p.active ? "" : "inactive"}">
          <td><div class="thumb" style="--bg:${bgOf(p)}">${productArt(p)}</div></td>
          <td><a href="#/admin/product/${p.id}" class="card-title">${esc(p.name)}</a><div class="muted small">${esc(p.id)}</div></td>
          <td>${catLabel(p.category)}<div class="muted small">${typeLabel(p.type)}</div></td>
          <td>${rupiah(p.price)}</td>
          <td class="${p.stock <= 0 ? "warn" : ""}">${p.stock}</td>
          <td><button class="toggle ${p.active ? "on" : ""}" data-toggle-active="${p.id}" data-active="${p.active}" aria-label="Aktif/nonaktif">${p.active ? "Aktif" : "Nonaktif"}</button></td>
          <td class="actions"><a href="#/admin/product/${p.id}" class="link small">Edit</a><button class="link small danger" data-del-product="${p.id}" data-name="${esc(p.name)}">Hapus</button></td>
        </tr>`).join("")}</tbody></table></div>`
        : `<div class="empty compact"><p class="muted">Belum ada produk.</p><a href="#/admin/product/new" class="btn btn-primary">Upload Produk</a></div>`}
    </section>`;
  }

  const colorRow = (c = { name: "", hex: "#222222" }) => `<div class="color-row">
    <input type="color" value="${esc(c.hex)}" aria-label="Warna"/><input class="cname" value="${esc(c.name)}" placeholder="Nama warna, mis. Hitam"/>
    <button type="button" class="icon-btn" data-remove-color aria-label="Hapus warna">✕</button></div>`;

  async function pageAdminProductForm(id) {
    const isNew = !id || id === "new";
    let p = { id: "", name: "", type: "kaos", category: "unisex", price: "", compareAt: "", stock: 10, sizes: ["S", "M", "L", "XL"],
      colors: [{ name: "Hitam", hex: "#22211f" }], description: "", image: "", isNew: true, featured: false, active: true };
    if (!isNew) {
      const all = await API.listProducts({ includeInactive: true });
      p = all.find((x) => x.id === id);
      if (!p) return emptyBox("Produk tidak ditemukan", "", `<a href="#/admin" class="btn btn-primary">Kembali</a>`);
    }
    pendingImage = undefined;
    const sel = (opts, v) => opts.map((o) => `<option value="${o.id}" ${o.id === v ? "selected" : ""}>${o.label}</option>`).join("");
    return `<section class="container section">
      <nav class="crumbs"><a href="#/admin">Admin</a> / <span>${isNew ? "Upload Produk" : "Edit Produk"}</span></nav>
      <h1 class="page-title">${isNew ? "Upload Produk Baru" : "Edit: " + esc(p.name)}</h1>
      <form id="productForm" class="product-form" data-new="${isNew}" data-image="${esc(p.image)}" novalidate>
        <div class="pf-media">
          <div class="pf-preview" id="imagePreview" style="--bg:${bgOf(p)}">${productArt(p)}</div>
          <label class="btn btn-ghost full file-btn">Pilih Foto<input type="file" id="imageInput" accept="image/jpeg,image/png,image/webp" hidden/></label>
          <button type="button" class="link small" id="clearImage">Hapus foto (pakai ilustrasi)</button>
          <p class="muted small">JPG/PNG/WebP. Foto otomatis dikecilkan ke maks. 1000px. Rasio 4:5 terlihat paling bagus.</p>
        </div>
        <div class="checkout-form">
          <fieldset><legend>Info Produk</legend>
            <label>Nama produk<input name="name" required value="${esc(p.name)}" placeholder="Kaos Basic Oversize"/></label>
            <label>ID / slug URL<input name="slug" value="${esc(p.id)}" ${isNew ? "" : "readonly"} placeholder="otomatis dari nama"/><span class="muted small">${isNew ? "Dipakai di alamat halaman produk. Tidak bisa diubah setelah disimpan." : "ID tidak bisa diubah."}</span></label>
            <div class="two half"><label>Kategori<select name="category">${sel(CATEGORIES, p.category)}</select></label>
              <label>Jenis<select name="type">${sel(TYPES, p.type)}</select></label></div>
            <label>Deskripsi<textarea name="description" rows="4" placeholder="Bahan, potongan, cara perawatan…">${esc(p.description)}</textarea></label>
          </fieldset>
          <fieldset><legend>Harga & Stok</legend>
            <div class="two half"><label>Harga jual (Rp)<input name="price" type="number" min="0" step="1000" required value="${esc(p.price)}"/></label>
              <label>Harga coret (opsional)<input name="compareAt" type="number" min="0" step="1000" value="${esc(p.compareAt || "")}"/></label></div>
            <label>Stok<input name="stock" type="number" min="0" step="1" required value="${esc(p.stock)}"/></label>
          </fieldset>
          <fieldset><legend>Varian</legend>
            <label>Ukuran (pisahkan dengan koma)<input name="sizes" required value="${esc(p.sizes.join(", "))}"/></label>
            <div class="chip-row"><button type="button" class="chip" data-size-preset="S, M, L, XL">S–XL</button><button type="button" class="chip" data-size-preset="S, M, L, XL, XXL">S–XXL</button><button type="button" class="chip" data-size-preset="28, 30, 32, 34, 36">28–36</button><button type="button" class="chip" data-size-preset="All Size">All Size</button></div>
            <div><div class="opt-label">Warna</div><div id="colorRows" class="stack-sm">${p.colors.map(colorRow).join("")}</div>
              <button type="button" class="link small" id="addColor">+ Tambah warna</button></div>
          </fieldset>
          <fieldset><legend>Tampilan</legend>
            <label class="check-row"><input type="checkbox" name="active" ${p.active ? "checked" : ""}/> Aktif (tampil di toko)</label>
            <label class="check-row"><input type="checkbox" name="isNew" ${p.isNew ? "checked" : ""}/> Tandai "Baru"</label>
            <label class="check-row"><input type="checkbox" name="featured" ${p.featured ? "checked" : ""}/> Tampilkan di "Paling Dicari"</label>
          </fieldset>
          <p class="error" id="productError" hidden></p>
          <div class="row-gap"><button class="btn btn-primary" type="submit" id="saveProduct">${isNew ? "Upload Produk" : "Simpan Perubahan"}</button><a href="#/admin" class="btn btn-ghost">Batal</a></div>
        </div>
      </form>
    </section>`;
  }

  async function pageAdminOrders(q) {
    const orders = await API.listAllOrders();
    const filter = q.get("status") || "";
    const list = orders.filter((o) => !filter || (filter === "verifikasi" ? o.payment_status === "menunggu_verifikasi" : o.status === filter));
    const needVerify = orders.filter((o) => o.payment_status === "menunggu_verifikasi").length;
    const revenue = orders.filter((o) => o.status !== "dibatalkan").reduce((s, o) => s + o.total, 0);
    const chip = (v, l) => `<a class="chip ${filter === v ? "active" : ""}" href="#/admin/orders${v ? "?status=" + v : ""}">${l}${v ? ` (${orders.filter((o) => o.status === v).length})` : ""}</a>`;
    return `<section class="container section">
      <h1 class="page-title">Dashboard Admin</h1>
      ${adminNav("orders")}
      <div class="stats">
        <div><span>Total pesanan</span><strong>${orders.length}</strong></div>
        <div><span>Perlu verifikasi bayar</span><strong class="warn">${needVerify}</strong></div>
        <div><span>Omzet (tanpa batal)</span><strong>${rupiah(revenue)}</strong></div>
      </div>
      <div class="chip-row mb">${chip("", "Semua")}<a class="chip ${filter === "verifikasi" ? "active" : ""}" href="#/admin/orders?status=verifikasi">⏳ Perlu Verifikasi (${needVerify})</a>${Object.entries(ORDER_STATUS).map(([k, v]) => chip(k, v)).join("")}</div>
      ${list.length ? list.map((o) => `<div class="order-card admin">
        <div class="order-head"><div><strong>${esc(o.id)}</strong> <span class="muted small">· ${fmtDate(o.created_at)}</span></div>
          <select data-order-status="${esc(o.id)}" class="status-select s-${esc(o.status)}">${Object.entries(ORDER_STATUS).map(([k, v]) => `<option value="${k}" ${o.status === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
        <div class="order-body">
          <div><div class="opt-label">Pembeli</div><strong>${esc(o.recipient_name)}</strong><br/>
            <a class="link small" target="_blank" rel="noopener" href="https://wa.me/${waNumber(o.phone)}?text=${encodeURIComponent(`Halo ${o.recipient_name}, terima kasih sudah berbelanja di ${STORE_CONFIG.brand}. Pesanan ${o.id}:`)}">${esc(o.phone)} ↗</a>
            <p class="small muted">${esc(o.address)}, ${esc(o.city)} ${esc(o.zip || "")}</p>${o.note ? `<p class="small">📝 ${esc(o.note)}</p>` : ""}</div>
          <div><ul class="mini-lines">${o.items.map((it) => `<li><span>${esc(it.name)} <span class="muted small">(${esc(it.color)}, ${esc(it.size)}) ×${it.qty}</span></span><span>${rupiah(it.price * it.qty)}</span></li>`).join("")}</ul>
            <div class="muted small">${esc(o.payment_method)} · Ongkir ${o.shipping_cost ? rupiah(o.shipping_cost) : "gratis"}${o.discount ? ` · Diskon ${rupiah(o.discount)} (${esc(o.voucher_code)})` : ""}</div>
            <div class="order-foot"><span>Total</span><strong>${rupiah(o.total)}</strong></div></div>
        </div>
        ${adminPaymentRow(o)}</div>`).join("") : `<div class="empty compact"><p class="muted">Belum ada pesanan${filter ? " dengan status ini" : ""}.</p></div>`}
    </section>`;
  }

  function adminPaymentRow(o) {
    const st = o.payment_status || "belum_bayar";
    const match = o.paid_amount != null && o.paid_amount === o.total;
    return `<div class="admin-pay">
      <div class="admin-pay-info">
        <span class="pay-chip p-${esc(st)}">${PAY_STATUS[st] || st}</span>
        ${o.paid_amount != null ? `<span class="small">Nominal dibayar: <strong class="${match ? "ok" : "warn"}">${rupiah(o.paid_amount)}</strong> ${match ? "✓ sesuai tagihan" : "✗ tidak sesuai"}</span>` : ""}
        ${o.proof_check === "cocok" ? `<span class="small ok">🤖 Dicek otomatis: nominal ${rupiah(o.total)} terbaca di bukti</span>` : o.proof_check === "tidak_dicek" && o.payment_proof ? `<span class="small warn">⚠️ Bukti belum dicek otomatis, periksa manual</span>` : ""}
        ${o.payment_note && st === "ditolak" ? `<span class="small warn">Alasan: ${esc(o.payment_note)}</span>` : ""}
      </div>
      ${o.payment_proof ? `<a class="proof-link" data-proof-link="${esc(o.payment_proof)}" target="_blank" rel="noopener"><img class="proof-thumb sm" data-proof="${esc(o.payment_proof)}" alt="Bukti bayar ${esc(o.id)}"/><span class="small link">Buka bukti ↗</span></a>` : ""}
      ${st === "menunggu_verifikasi" ? `<div class="row-gap"><button class="btn btn-primary btn-sm" data-pay-accept="${esc(o.id)}">✓ Terima Pembayaran</button><button class="btn btn-ghost btn-sm danger-btn" data-pay-reject="${esc(o.id)}">✗ Tolak</button></div>` : ""}
    </div>`;
  }

  async function loadProofs() {
    for (const el of $$("[data-proof]")) {
      const url = await API.proofUrl(el.dataset.proof).catch(() => null);
      if (url) { el.src = url; const a = el.closest("[data-proof-link]"); if (a) a.href = url; }
      else el.replaceWith(Object.assign(document.createElement("span"), { className: "small muted", textContent: "(bukti tidak dapat dimuat)" }));
    }
  }

  // ---------- Baca nominal dari bukti bayar (OCR, berjalan di browser) ----------
  const OCR_LIB = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
  let ocrWorker = null, ocrProgress = null;
  function loadScript(src) {
    return new Promise((res, rej) => {
      if (window.Tesseract) return res();
      const sc = document.createElement("script");
      sc.src = src; sc.onload = () => res(); sc.onerror = () => rej(new Error("Pembaca bukti gagal dimuat"));
      document.head.appendChild(sc);
    });
  }
  async function getOcrWorker() {
    if (!ocrWorker) {
      ocrWorker = (async () => {
        await loadScript(OCR_LIB);
        return Tesseract.createWorker("eng", 1, { logger: (m) => ocrProgress && ocrProgress(m) });
      })().catch((e) => { ocrWorker = null; throw e; });
    }
    return ocrWorker;
  }
  // ambil semua angka berbentuk nominal: Rp144.000 / 144.000,00 / 144,000.00 / 144000
  function extractAmounts(text) {
    let t = String(text || ""), prev;
    do { prev = t; t = t.replace(/(?<=\d)[Oo]|[Oo](?=\d)/g, "0").replace(/(?<=\d)[lI|](?=\d)/g, "1"); } while (t !== prev);
    const out = new Set();
    const re = /(?<![\d.,])(\d{1,3}(?:[.,]\d{3})+|\d{4,9})(?:[.,](\d{2}))?(?![\d])/g;
    let m;
    while ((m = re.exec(t))) {
      const n = parseInt(m[1].replace(/[.,]/g, ""), 10);
      if (n >= 1000 && n <= 100000000) out.add(n);
    }
    return [...out];
  }
  // perjelas gambar: grayscale, perbesar bila kecil, balik warna bila tema gelap
  async function prepareForOcr(blob) {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Gambar tidak valid")); i.src = URL.createObjectURL(blob); });
    const scale = img.naturalWidth < 1000 ? 1000 / img.naturalWidth : 1;
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * scale); c.height = Math.round(img.naturalHeight * scale);
    const ctx = c.getContext("2d"); ctx.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
    const d = ctx.getImageData(0, 0, c.width, c.height), px = d.data;
    let sum = 0;
    for (let i = 0; i < px.length; i += 4) { const g = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; px[i] = px[i + 1] = px[i + 2] = g; sum += g; }
    if (sum / (px.length / 4) < 110) for (let i = 0; i < px.length; i += 4) px[i] = px[i + 1] = px[i + 2] = 255 - px[i];
    ctx.putImageData(d, 0, 0);
    return c;
  }
  async function readProofAmounts(blob, onProgress) {
    ocrProgress = onProgress;
    const worker = await getOcrWorker();
    const { data } = await worker.recognize(await prepareForOcr(blob));
    return { text: data.text || "", amounts: extractAmounts(data.text) };
  }

  async function resizeImage(file, max = 1000) {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("File bukan gambar yang valid")); i.src = URL.createObjectURL(file); });
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    const ctx = c.getContext("2d"); ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(img.src);
    return new Promise((res) => c.toBlob(res, "image/jpeg", 0.85));
  }

  function readProductForm(form) {
    const f = form.elements;
    const colors = $$(".color-row", form).map((r) => ({ name: $(".cname", r).value.trim(), hex: $('input[type="color"]', r).value }))
      .filter((c) => c.name);
    const product = {
      id: (form.dataset.new === "true" ? slugify(f.slug.value || f.name.value) : f.slug.value),
      name: f.name.value.trim(), category: f.category.value, type: f.type.value, description: f.description.value.trim(),
      price: Math.round(Number(f.price.value)), compareAt: Number(f.compareAt.value) ? Math.round(Number(f.compareAt.value)) : null,
      stock: Math.max(0, Math.round(Number(f.stock.value) || 0)),
      sizes: [...new Set(f.sizes.value.split(",").map((s) => s.trim()).filter(Boolean))], colors,
      active: f.active.checked, isNew: f.isNew.checked, featured: f.featured.checked,
      image: pendingImage === null ? "" : form.dataset.image
    };
    const errors = [];
    if (!product.name) errors.push("Nama produk wajib diisi.");
    if (!product.id) errors.push("ID produk tidak valid.");
    if (!(product.price > 0)) errors.push("Harga harus lebih dari 0.");
    if (product.compareAt && product.compareAt <= product.price) errors.push("Harga coret harus lebih besar dari harga jual.");
    if (!product.sizes.length) errors.push("Isi minimal satu ukuran.");
    if (!colors.length) errors.push("Isi minimal satu warna (beri nama warnanya).");
    return { product, errors };
  }

  // ---------- Info ----------
  function pageAbout() {
    return `<section class="container section narrow">
      <h1 class="page-title">Tentang Kilana</h1>
      <p class="lead">Kilana adalah brand pakaian lokal yang percaya bahwa pakaian terbaik adalah yang paling sering kamu pakai.</p>
      <p>Kami memilih bahan yang nyaman untuk iklim tropis, menjahit dengan rapi, dan menjaga desain tetap sederhana agar mudah dipadukan.</p>
      <h2 id="ukuran">Panduan Ukuran (atasan)</h2>
      <div class="table-wrap"><table>
        <thead><tr><th>Ukuran</th><th>Lebar dada (cm)</th><th>Panjang badan (cm)</th></tr></thead>
        <tbody><tr><td>S</td><td>48</td><td>66</td></tr><tr><td>M</td><td>51</td><td>69</td></tr><tr><td>L</td><td>54</td><td>72</td></tr><tr><td>XL</td><td>57</td><td>74</td></tr><tr><td>XXL</td><td>60</td><td>76</td></tr></tbody>
      </table></div>
      <h2>Pengiriman &amp; Retur</h2>
      <ul class="bullets">
        <li>Pesanan diproses 1×24 jam pada hari kerja setelah pembayaran dikonfirmasi.</li>
        <li>Gratis ongkir reguler untuk belanja ≥ ${rupiah(STORE_CONFIG.freeShippingMin)}.</li>
        <li>Tukar ukuran gratis dalam 7 hari selama label masih terpasang.</li>
      </ul>
    </section>`;
  }
  const pageNotFound = () => emptyBox("Halaman tidak ditemukan", "", `<a href="#/" class="btn btn-primary">Kembali ke Beranda</a>`);

  // ---------- Router ----------
  function parseHash() {
    const raw = location.hash.replace(/^#\/?/, "");
    const [path, query = ""] = raw.split("?");
    const parts = path.split("/").filter(Boolean).map(decodeURIComponent);
    return { route: parts[0] || "", parts, query: new URLSearchParams(query) };
  }
  function setQuery(key, value) {
    const { query } = parseHash();
    if (value) query.set(key, value); else query.delete(key);
    const qs = query.toString();
    location.hash = "#/shop" + (qs ? "?" + qs : "");
  }

  const PAGES = {
    "": pageHome, shop: pageShop, product: pageProduct, cart: pageCart, checkout: pageCheckout,
    success: pageSuccess, order: pageOrder, wishlist: pageWishlist, about: pageAbout,
    login: pageLogin, register: pageRegister, account: pageAccount, admin: pageAdmin
  };

  let productState = { color: 0, size: null };
  let renderSeq = 0;

  async function render() {
    const seq = ++renderSeq;
    const { route, parts, query } = parseHash();
    updateHeader();
    let html;
    try {
      const out = (PAGES[route] || pageNotFound)(parts, query);
      if (out && typeof out.then === "function") app.classList.add("loading");
      html = await out;
    } catch (e) {
      html = emptyBox("Terjadi kesalahan", esc(e.message), `<a href="#/" class="btn btn-primary">Kembali</a>`);
    }
    if (seq !== renderSeq || html === null) return;
    app.classList.remove("loading");
    app.innerHTML = html;
    productState = { color: 0, size: null };

    const cat = query.get("cat");
    $$(".nav a").forEach((a) => {
      const k = a.dataset.link;
      a.classList.toggle("active",
        (k === "home" && route === "") || (k === route && ["about", "admin"].includes(route)) ||
        (k === "shop" && route === "shop" && !cat) || (route === "shop" && k === cat));
    });
    $("#nav").classList.remove("open");
    if (route === "checkout") renderCheckoutTotals();
    if ($("[data-proof]")) loadProofs();
    const prod = route === "product" && findProduct(parts[1]);
    document.title = (prod ? prod.name + " — " : "") + STORE_CONFIG.name;
    window.scrollTo({ top: 0 });
  }

  // ---------- Aksi ----------
  function addToCart(p, buyNow) {
    if (!me) { requireLogin(); return; }
    if (!productState.size) {
      toast("Pilih ukuran dulu ya");
      const so = $(".size-opts"); so.classList.add("shake"); setTimeout(() => so.classList.remove("shake"), 500);
      return;
    }
    const qty = Math.max(1, Math.min(99, parseInt($("#qtyInput").value, 10) || 1));
    const key = `${p.id}|${productState.color}|${productState.size}`;
    const inCart = cart.filter((i) => i.id === p.id).reduce((s, i) => s + i.qty, 0);
    if (inCart + qty > p.stock) { toast(`Stok tersisa ${p.stock}${inCart ? `, ${inCart} sudah di keranjang` : ""}`, "err"); return; }
    const existing = cart.find((i) => i.key === key);
    if (existing) existing.qty += qty;
    else cart.push({ key, id: p.id, color: productState.color, size: productState.size, qty });
    saveCart();
    if (buyNow) location.hash = "#/checkout";
    else toast(`${p.name} ditambahkan ke keranjang`);
  }

  document.addEventListener("click", async (e) => {
    const t = e.target.closest("button, a");
    if (!t) return;

    if (t.dataset.wish) {
      e.preventDefault();
      const id = t.dataset.wish;
      const on = !wishlist.includes(id);
      wishlist = on ? [...wishlist, id] : wishlist.filter((x) => x !== id);
      saveWish();
      $$(`[data-wish="${id}"]`).forEach((b) => { b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
      toast(on ? "Disimpan ke wishlist" : "Dihapus dari wishlist");
      if (!on && parseHash().route === "wishlist") render();
      return;
    }
    if (t.dataset.filter !== undefined) return setQuery(t.dataset.filter, t.dataset.value);
    if (t.id === "menuToggle") return $("#nav").classList.toggle("open");

    const { route, parts } = parseHash();
    if (route === "product") {
      const p = findProduct(parts[1]);
      if (t.dataset.color !== undefined) {
        productState.color = Number(t.dataset.color);
        $$(".color-opt").forEach((b) => b.classList.toggle("active", b === t));
        const c = p.colors[productState.color];
        $("#colorName").textContent = c.name;
        if (!p.image) { const m = $("#pdpMedia"); m.style.setProperty("--bg", tint(c.hex, 0.82)); m.innerHTML = productArt(p, c.hex); }
      }
      if (t.dataset.size) { productState.size = t.dataset.size; $$(".size-opt").forEach((b) => b.classList.toggle("active", b === t)); }
      if (t.dataset.qty) {
        const inp = $("#qtyInput");
        inp.value = Math.max(1, Math.min(Number(inp.max) || 99, (parseInt(inp.value, 10) || 1) + Number(t.dataset.qty)));
      }
      if (t.id === "addToCart") addToCart(p, false);
      if (t.id === "buyNow") addToCart(p, true);
    }

    if (t.dataset.lineQty) {
      const item = cart.find((i) => i.key === t.dataset.key);
      if (item) {
        const p = findProduct(item.id);
        const next = item.qty + Number(t.dataset.lineQty);
        if (p && Number(t.dataset.lineQty) > 0 && cart.filter((i) => i.id === item.id).reduce((s, i) => s + i.qty, 0) >= p.stock) {
          toast(`Stok tersisa ${p.stock}`, "err"); return;
        }
        if (next < 1) cart = cart.filter((i) => i !== item); else item.qty = next;
        saveCart(); render();
      }
    }
    if (t.dataset.remove) { cart = cart.filter((i) => i.key !== t.dataset.remove); saveCart(); render(); toast("Produk dihapus"); }
    if (t.id === "removeVoucher") { voucher = null; store.set("voucher_obj", null); render(); }
    if (t.id === "placeOrder") placeOrder(t);

    if (t.id === "logoutBtn") {
      await API.signOut(); me = null; cart = []; saveCart();
      toast("Kamu sudah keluar"); location.hash = "#/";
    }
    if (t.id === "forgotBtn") {
      const email = $("#loginForm").elements.email.value.trim();
      const err = $("#authError");
      if (!email) { err.textContent = "Isi email kamu dulu, lalu klik 'Lupa password?'."; err.hidden = false; return; }
      try { await API.resetPassword(email); toast("Link reset password dikirim ke email kamu"); }
      catch (ex) { err.textContent = ex.message; err.hidden = false; }
    }

    // admin
    if (t.dataset.toggleActive) {
      const active = t.dataset.active !== "true";
      try { await API.setProductActive(t.dataset.toggleActive, active); await reloadProducts(); render(); toast(active ? "Produk diaktifkan" : "Produk disembunyikan dari toko"); }
      catch (ex) { toast(ex.message, "err"); }
    }
    if (t.dataset.delProduct) {
      if (!confirm(`Hapus permanen produk "${t.dataset.name}"? Tindakan ini tidak bisa dibatalkan.\n\nTips: pilih "Nonaktif" jika hanya ingin menyembunyikan.`)) return;
      try { await API.deleteProduct(t.dataset.delProduct); await reloadProducts(); render(); toast("Produk dihapus"); }
      catch (ex) { toast(ex.message, "err"); }
    }
    if (t.dataset.payAccept) {
      if (!confirm(`Terima pembayaran pesanan ${t.dataset.payAccept}? Pastikan nominal di bukti transfer sudah sesuai tagihan.`)) return;
      try { await API.reviewPayment(t.dataset.payAccept, true); toast("Pembayaran diterima, status pesanan → Diproses"); render(); }
      catch (ex) { toast(ex.message, "err"); }
    }
    if (t.dataset.payReject) {
      const reason = prompt("Alasan penolakan (akan dilihat pembeli):", "Nominal pada bukti transfer tidak sesuai tagihan");
      if (reason === null) return;
      try { await API.reviewPayment(t.dataset.payReject, false, reason.trim() || "Bukti pembayaran tidak valid"); toast("Pembayaran ditolak"); render(); }
      catch (ex) { toast(ex.message, "err"); }
    }
    if (t.id === "addColor") $("#colorRows").insertAdjacentHTML("beforeend", colorRow({ name: "", hex: "#888888" }));
    if (t.dataset.removeColor !== undefined) t.closest(".color-row").remove();
    if (t.dataset.sizePreset) $("#productForm").elements.sizes.value = t.dataset.sizePreset;
    if (t.id === "clearImage") {
      pendingImage = null;
      const f = $("#productForm");
      const p = { name: f.elements.name.value, type: f.elements.type.value, colors: [{ hex: ($('.color-row input[type="color"]') || {}).value || "#cccccc" }] };
      const pv = $("#imagePreview"); pv.style.setProperty("--bg", tint(p.colors[0].hex, 0.82)); pv.innerHTML = productArt(p);
      $("#imageInput").value = "";
    }
  });

  document.addEventListener("change", async (e) => {
    const el = e.target;
    if (el.id === "sortSelect") setQuery("sort", el.value === "popular" ? "" : el.value);
    if (el.name === "shipping") renderCheckoutTotals();
    if (el.id === "imageInput" && el.files[0]) {
      const file = el.files[0];
      if (file.size > 15 * 1024 * 1024) { toast("Ukuran foto maksimal 15 MB", "err"); el.value = ""; return; }
      try {
        pendingImage = await resizeImage(file);
        const pv = $("#imagePreview"); pv.style.setProperty("--bg", "#eadfc6");
        pv.innerHTML = `<img src="${URL.createObjectURL(pendingImage)}" alt="Pratinjau foto"/>`;
      } catch (ex) { toast(ex.message, "err"); el.value = ""; }
    }
    if (el.id === "proofInput" && el.files[0]) {
      const pv = $("#proofPreview"); pv.src = URL.createObjectURL(el.files[0]); pv.hidden = false;
    }
    if (el.dataset.orderStatus) {
      try {
        await API.updateOrderStatus(el.dataset.orderStatus, el.value);
        el.className = "status-select s-" + el.value;
        toast("Status pesanan diperbarui");
      } catch (ex) { toast(ex.message, "err"); render(); }
    }
  });

  // format nominal pembayaran otomatis: 258000 -> 258.000
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (el.name === "amount" && el.closest("#paymentForm")) {
      const n = parseAmount(el.value);
      el.value = Number.isFinite(n) ? n.toLocaleString("id-ID") : "";
    }
  });

  document.addEventListener("submit", async (e) => {
    const form = e.target;
    e.preventDefault();

    if (form.id === "voucherForm") {
      const code = $("#voucherInput").value.trim().toUpperCase();
      if (!code) return;
      try {
        const v = await API.getVoucher(code);
        if (v) { voucher = v; store.set("voucher_obj", v); render(); toast("Voucher berhasil dipakai"); }
        else toast("Kode voucher tidak valid", "err");
      } catch (ex) { toast(ex.message, "err"); }
    }
    if (form.id === "searchForm") {
      const q = $("#searchInput").value.trim();
      location.hash = "#/shop" + (q ? "?q=" + encodeURIComponent(q) : "");
    }
    if (form.id === "adminSearch") {
      const q = form.elements.q.value.trim();
      location.hash = "#/admin" + (q ? "?q=" + encodeURIComponent(q) : "");
    }
    if (form.id === "checkoutForm") placeOrder($("#placeOrder"));

    if (form.id === "loginForm" || form.id === "registerForm") {
      const err = $("#authError");
      const d = Object.fromEntries(new FormData(form).entries());
      err.hidden = true;
      if (form.id === "registerForm") {
        if (!d.fullName.trim() || !d.phone.trim() || !d.email.trim()) { err.textContent = "Lengkapi semua data."; err.hidden = false; return; }
        if (d.password.length < 6) { err.textContent = "Password minimal 6 karakter."; err.hidden = false; return; }
        if (d.password !== d.password2) { err.textContent = "Password tidak sama."; err.hidden = false; return; }
      }
      const btn = form.querySelector('button[type="submit"]');
      try {
        if (form.id === "loginForm") {
          me = await busy(btn, "Memproses…", () => API.signIn({ email: d.email, password: d.password }));
          toast(`Selamat datang, ${me.full_name || me.email}`);
        } else {
          const res = await busy(btn, "Memproses…", () => API.signUp({ email: d.email.trim(), password: d.password, fullName: d.fullName.trim(), phone: d.phone.trim() }));
          if (res.needsConfirmation) {
            app.innerHTML = emptyBox("Cek email kamu 📩", `Kami mengirim link verifikasi ke <strong>${esc(d.email)}</strong>. Klik link tersebut, lalu masuk ke akunmu.`, `<a href="#/login" class="btn btn-primary">Ke Halaman Masuk</a>`);
            return;
          }
          me = res.profile;
          toast("Akun berhasil dibuat 🎉");
        }
        location.hash = "#" + (form.dataset.next || "/");
        if (location.hash === "#" + (form.dataset.next || "/")) render();
      } catch (ex) { err.textContent = ex.message; err.hidden = false; }
    }

    if (form.id === "profileForm") {
      const d = Object.fromEntries(new FormData(form).entries());
      const btn = form.querySelector('button[type="submit"]');
      try { const p = await busy(btn, "Menyimpan…", () => API.updateProfile(me.id, d)); me = { ...me, ...p }; toast("Profil disimpan"); render(); }
      catch (ex) { toast(ex.message, "err"); }
    }

    if (form.id === "paymentForm") {
      const err = $("#payError");
      const o = lastOrder && lastOrder.id === form.dataset.order ? lastOrder : await API.getOrder(form.dataset.order);
      const amount = parseAmount(form.elements.amount.value);
      const file = form.elements.proof.files[0];
      err.hidden = true;
      if (!Number.isFinite(amount) || amount <= 0) { err.textContent = "Isi nominal yang kamu bayar."; err.hidden = false; return; }
      if (amount !== o.total) {
        err.innerHTML = `<strong>Pembayaran ditolak.</strong> Nominal ${rupiah(amount)} tidak sesuai tagihan <strong>${rupiah(o.total)}</strong>. Pastikan nominal yang di input sesuai dengan tagihan.`;
        err.hidden = false; return;
      }
      if (!file) { err.textContent = "Upload foto / screenshot bukti pembayaran."; err.hidden = false; return; }
      if (file.size > 15 * 1024 * 1024) { err.textContent = "Ukuran file maksimal 15 MB."; err.hidden = false; return; }
      const btn = $("#payBtn"), status = $("#ocrStatus");
      btn.disabled = true;
      const setStatus = (msg) => { status.hidden = false; status.innerHTML = msg; };
      try {
        const blob = await resizeImage(file, 1600);
        // 1) baca nominal di bukti
        let check = "tidak_dicek", detected = [];
        setStatus(`<span class="spinner"></span> Memeriksa bukti pembayaran… <span id="ocrPct"></span>`);
        try {
          const r = await readProofAmounts(blob, (m) => {
            const el = $("#ocrPct"); if (!el) return;
            if (m.status === "recognizing text") el.textContent = Math.round(m.progress * 100) + "%";
            else if (/load|initializ/i.test(m.status)) el.textContent = "(menyiapkan pembaca, pertama kali agak lama)";
          });
          detected = r.amounts;
          if (!detected.length) {
            status.hidden = true;
            err.innerHTML = `<strong>Pembayaran ditolak.</strong> Nominal tidak terbaca pada bukti. Upload screenshot yang jelas, tidak terpotong, dan menampilkan nominal <strong>${rupiah(o.total)}</strong>.`;
            err.hidden = false; return;
          }
          if (!detected.includes(o.total)) {
            const shown = detected.filter((n) => n !== 2025 && n !== 2026).slice(0, 3).map(rupiah).join(", ") || "-";
            status.hidden = true;
            err.innerHTML = `<strong>Pembayaran ditolak.</strong> Nominal pada bukti (${esc(shown)}) tidak sesuai tagihan <strong>${rupiah(o.total)}</strong>. Pastikan nominal yang di input sesuai dengan tagihan.`;
            err.hidden = false; return;
          }
          check = "cocok";
          setStatus(`✓ Nominal <strong>${rupiah(o.total)}</strong> terbaca di bukti. Mengirim…`);
        } catch (ocrErr) {
          // pembaca gagal dimuat (mis. koneksi) -> tetap kirim, admin cek manual
          setStatus("Bukti tidak bisa diperiksa otomatis, akan dicek manual oleh admin. Mengirim…");
        }
        // 2) upload & simpan
        const updated = await API.submitPayment(o, amount, blob, me.id, check, detected);
        lastOrder = updated;
        toast("Bukti pembayaran terkirim");
        render();
      } catch (ex) {
        status.hidden = true;
        err.innerHTML = esc(ex.message).replace("PEMBAYARAN DITOLAK:", "<strong>Pembayaran ditolak:</strong>"); err.hidden = false;
      } finally { if (btn.isConnected) btn.disabled = false; }
    }
    if (form.id === "productForm") {
      const err = $("#productError");
      const { product, errors } = readProductForm(form);
      if (errors.length) { err.innerHTML = errors.map(esc).join("<br>"); err.hidden = false; return; }
      err.hidden = true;
      const isNew = form.dataset.new === "true";
      try {
        await busy($("#saveProduct"), "Menyimpan…", () => API.saveProduct(product, pendingImage || null, isNew));
        pendingImage = undefined;
        await reloadProducts();
        toast(isNew ? "Produk berhasil diupload" : "Perubahan disimpan");
        location.hash = "#/admin";
      } catch (ex) { err.textContent = ex.message; err.hidden = false; }
    }
  });

  // ---------- Init ----------
  async function boot() {
    $("#year").textContent = new Date().getFullYear();
    $("#footerWa").href = `https://wa.me/${STORE_CONFIG.whatsapp}`;
    $("#footerIg").href = STORE_CONFIG.instagram;
    if (API.mode === "demo") {
      const bar = $("#demoBar");
      bar.innerHTML = `Mode demo: data hanya tersimpan di browser ini. Hubungkan Supabase di <code>js/config.js</code> agar online.`;
      bar.hidden = false;
    }
    app.innerHTML = `<div class="page-loader"><span></span></div>`;
    try {
      me = await API.init();
      await reloadProducts();
    } catch (e) {
      app.innerHTML = emptyBox("Gagal memuat toko", esc(e.message), `<button class="btn btn-primary" onclick="location.reload()">Coba lagi</button>`);
      return;
    }
    window.addEventListener("hashchange", render);
    render();
  }
  boot();
})();
