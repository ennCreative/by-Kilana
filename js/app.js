/* e-Commerce by Kilana — single page app (hash router), tanpa dependency. */
(() => {
  "use strict";

  // ---------- Utilitas ----------
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
  const app = $("#app");
  const rupiah = (n) => "Rp " + Math.round(n).toLocaleString("id-ID");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const findProduct = (id) => PRODUCTS.find((p) => p.id === id);
  const typeLabel = (id) => (TYPES.find((t) => t.id === id) || {}).label || id;
  const catLabel = (id) => (CATEGORIES.find((c) => c.id === id) || {}).label || id;

  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem("kilana_" + key); return v ? JSON.parse(v) : fallback; }
      catch { return fallback; }
    },
    set(key, val) { try { localStorage.setItem("kilana_" + key, JSON.stringify(val)); } catch { /* abaikan */ } }
  };

  let cart = store.get("cart", []);        // [{key, id, color, size, qty}]
  let wishlist = store.get("wishlist", []); // [id]
  let voucher = store.get("voucher", null);

  function saveCart() { store.set("cart", cart); updateBadges(); }
  function saveWish() { store.set("wishlist", wishlist); updateBadges(); }

  function updateBadges() {
    const count = cart.reduce((s, i) => s + i.qty, 0);
    const cb = $("#cartBadge"); cb.textContent = count; cb.hidden = count === 0;
    const wb = $("#wishBadge"); wb.textContent = wishlist.length; wb.hidden = wishlist.length === 0;
  }

  let toastTimer;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
  }

  // ---------- Ilustrasi produk (SVG) ----------
  function shade(hex, pct) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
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
    const c = colorHex || p.colors[0].hex;
    const stroke = shade(c, -0.28);
    return `<svg class="art" viewBox="0 0 200 210" role="img" aria-label="${esc(p.name)}">
      <ellipse cx="100" cy="202" rx="62" ry="5" fill="rgba(0,0,0,.08)"/>
      <g fill="${c}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${SHAPES[p.type] || SHAPES.kaos}</g>
    </svg>`;
  }

  // ---------- Komponen ----------
  function stars(r) { return `<span class="stars" aria-label="Rating ${r}">★ ${r.toFixed(1)}</span>`; }

  function productCard(p) {
    const wished = wishlist.includes(p.id);
    const disc = p.compareAt ? Math.round((1 - p.price / p.compareAt) * 100) : 0;
    return `<article class="card">
      <a class="card-media" href="#/product/${p.id}" style="--bg:${shade(p.colors[0].hex, 0.82)}">
        ${productArt(p)}
        <div class="tags">${p.isNew ? '<span class="tag">Baru</span>' : ""}${disc ? `<span class="tag tag-sale">-${disc}%</span>` : ""}</div>
      </a>
      <button class="wish ${wished ? "on" : ""}" data-wish="${p.id}" aria-label="Simpan ke wishlist" aria-pressed="${wished}">♥</button>
      <div class="card-body">
        <div class="card-meta">${catLabel(p.category)} · ${typeLabel(p.type)}</div>
        <a href="#/product/${p.id}" class="card-title">${esc(p.name)}</a>
        <div class="price-row">
          <span class="price">${rupiah(p.price)}</span>
          ${p.compareAt ? `<s class="compare">${rupiah(p.compareAt)}</s>` : ""}
        </div>
        <div class="card-foot">${stars(p.rating)}<span class="muted">${p.sold.toLocaleString("id-ID")} terjual</span></div>
        <div class="swatches">${p.colors.map((c) => `<span style="background:${c.hex}" title="${esc(c.name)}"></span>`).join("")}</div>
      </div>
    </article>`;
  }

  // ---------- Halaman ----------
  function pageHome() {
    const featured = PRODUCTS.filter((p) => p.featured).slice(0, 4);
    const newest = PRODUCTS.filter((p) => p.isNew).slice(0, 4);
    const hero = findProduct("hoodie-fleece-everyday") || PRODUCTS[0];
    const hero2 = findProduct("dress-midi-floral") || PRODUCTS[1];
    return `
    <section class="hero">
      <div class="container hero-grid">
        <div class="hero-copy">
          <p class="eyebrow">Koleksi Akhir Tahun 2026</p>
          <h1>Pakaian sederhana untuk hari-hari yang panjang.</h1>
          <p class="lead">Bahan adem, potongan rapi, warna yang mudah dipadukan. Dibuat untuk dipakai berulang kali.</p>
          <div class="hero-cta">
            <a href="#/shop" class="btn btn-primary">Belanja Sekarang</a>
            <a href="#/shop?sort=new" class="btn btn-ghost">Lihat Produk Baru</a>
          </div>
          <ul class="hero-points"><li>Gratis ongkir ≥ ${rupiah(STORE_CONFIG.freeShippingMin)}</li><li>Tukar ukuran 7 hari</li><li>Pesan via WhatsApp</li></ul>
        </div>
        <div class="hero-visual">
          <div class="hero-tile t1" style="--bg:${shade(hero.colors[1].hex, 0.6)}">${productArt(hero, hero.colors[1].hex)}</div>
          <div class="hero-tile t2" style="--bg:${shade(hero2.colors[0].hex, 0.78)}">${productArt(hero2)}</div>
        </div>
      </div>
    </section>

    <section class="container section">
      <div class="cat-grid">
        ${CATEGORIES.map((c, i) => {
          const sample = PRODUCTS.find((p) => p.category === c.id);
          const col = sample.colors[0].hex;
          return `<a class="cat-tile" href="#/shop?cat=${c.id}" style="--bg:${shade(col, 0.75)}">
            <div class="cat-art">${productArt(sample)}</div>
            <div><h3>${c.label}</h3><span>${PRODUCTS.filter((p) => p.category === c.id).length} produk →</span></div>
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
        <div>
          <p class="eyebrow">Voucher Pelanggan Baru</p>
          <h2>Diskon 10% dengan kode <code>KILANA10</code></h2>
        </div>
        <a href="#/shop" class="btn btn-light">Pakai Sekarang</a>
      </div>
    </section>

    <section class="container section">
      <div class="section-head"><h2>Baru Datang</h2><a href="#/shop?sort=new" class="link">Lihat semua →</a></div>
      <div class="grid">${newest.map(productCard).join("")}</div>
    </section>

    <section class="container section perks">
      <div><h4>Bahan Terpilih</h4><p class="muted">Cotton combed, linen, dan rayon yang nyaman di iklim tropis.</p></div>
      <div><h4>Tukar Ukuran</h4><p class="muted">Kurang pas? Tukar ukuran gratis dalam 7 hari.</p></div>
      <div><h4>Pembayaran Mudah</h4><p class="muted">Transfer bank, e-wallet, atau COD di area tertentu.</p></div>
    </section>`;
  }

  function pageShop(q) {
    const cat = q.get("cat") || "";
    const type = q.get("type") || "";
    const sort = q.get("sort") || "popular";
    const search = (q.get("q") || "").trim().toLowerCase();
    const maxPrice = Number(q.get("max")) || 0;

    let list = PRODUCTS.filter((p) =>
      (!cat || p.category === cat) &&
      (!type || p.type === type) &&
      (!maxPrice || p.price <= maxPrice) &&
      (!search || (p.name + " " + p.description + " " + typeLabel(p.type) + " " + catLabel(p.category)).toLowerCase().includes(search))
    );
    const sorters = {
      popular: (a, b) => b.sold - a.sold,
      new: (a, b) => (b.isNew - a.isNew) || (b.sold - a.sold),
      "price-asc": (a, b) => a.price - b.price,
      "price-desc": (a, b) => b.price - a.price,
      rating: (a, b) => b.rating - a.rating
    };
    list.sort(sorters[sort] || sorters.popular);

    const title = search ? `Hasil untuk “${esc(search)}”` : cat ? catLabel(cat) : type ? typeLabel(type) : "Semua Produk";
    const chip = (key, val, label, current) =>
      `<button class="chip ${current === val ? "active" : ""}" data-filter="${key}" data-value="${val}">${label}</button>`;

    return `
    <section class="container section">
      <nav class="crumbs"><a href="#/">Beranda</a> / <span>Belanja</span></nav>
      <div class="shop-head">
        <div><h1 class="page-title">${title}</h1><p class="muted">${list.length} produk</p></div>
        <label class="sort">Urutkan
          <select id="sortSelect">
            <option value="popular" ${sort === "popular" ? "selected" : ""}>Terlaris</option>
            <option value="new" ${sort === "new" ? "selected" : ""}>Terbaru</option>
            <option value="rating" ${sort === "rating" ? "selected" : ""}>Rating tertinggi</option>
            <option value="price-asc" ${sort === "price-asc" ? "selected" : ""}>Harga terendah</option>
            <option value="price-desc" ${sort === "price-desc" ? "selected" : ""}>Harga tertinggi</option>
          </select>
        </label>
      </div>
      <div class="filters">
        <div class="chip-row">${chip("cat", "", "Semua", cat)}${CATEGORIES.map((c) => chip("cat", c.id, c.label, cat)).join("")}</div>
        <div class="chip-row">${chip("type", "", "Semua jenis", type)}${TYPES.map((t) => chip("type", t.id, t.label, type)).join("")}</div>
        <div class="chip-row">${chip("max", "", "Semua harga", maxPrice ? String(maxPrice) : "")}${chip("max", "200000", "≤ Rp 200rb", String(maxPrice))}${chip("max", "300000", "≤ Rp 300rb", String(maxPrice))}</div>
      </div>
      ${list.length
        ? `<div class="grid">${list.map(productCard).join("")}</div>`
        : `<div class="empty"><p>Produk tidak ditemukan.</p><a href="#/shop" class="btn btn-ghost">Reset filter</a></div>`}
    </section>`;
  }

  function pageProduct(id) {
    const p = findProduct(id);
    if (!p) return pageNotFound();
    const related = PRODUCTS.filter((x) => x.id !== p.id && (x.type === p.type || x.category === p.category)).slice(0, 4);
    const wished = wishlist.includes(p.id);
    return `
    <section class="container section">
      <nav class="crumbs"><a href="#/">Beranda</a> / <a href="#/shop?cat=${p.category}">${catLabel(p.category)}</a> / <span>${esc(p.name)}</span></nav>
      <div class="pdp">
        <div class="pdp-media" id="pdpMedia" style="--bg:${shade(p.colors[0].hex, 0.82)}">${productArt(p)}</div>
        <div class="pdp-info">
          <div class="card-meta">${catLabel(p.category)} · ${typeLabel(p.type)}</div>
          <h1 class="pdp-title">${esc(p.name)}</h1>
          <div class="card-foot">${stars(p.rating)}<span class="muted">${p.sold.toLocaleString("id-ID")} terjual</span></div>
          <div class="price-row big"><span class="price">${rupiah(p.price)}</span>${p.compareAt ? `<s class="compare">${rupiah(p.compareAt)}</s>` : ""}</div>
          <p>${esc(p.description)}</p>

          <div class="opt">
            <div class="opt-label">Warna: <strong id="colorName">${esc(p.colors[0].name)}</strong></div>
            <div class="color-opts">${p.colors.map((c, i) =>
              `<button class="color-opt ${i === 0 ? "active" : ""}" data-color="${i}" style="--c:${c.hex}" aria-label="${esc(c.name)}"></button>`).join("")}</div>
          </div>
          <div class="opt">
            <div class="opt-label">Ukuran <a href="#/about" class="link small">Panduan ukuran</a></div>
            <div class="size-opts">${p.sizes.map((s) => `<button class="size-opt" data-size="${s}">${s}</button>`).join("")}</div>
          </div>
          <div class="opt qty-row">
            <div class="qty"><button data-qty="-1" aria-label="Kurangi">−</button><input id="qtyInput" type="number" min="1" max="99" value="1" aria-label="Jumlah"/><button data-qty="1" aria-label="Tambah">+</button></div>
            <button class="btn btn-primary grow" id="addToCart">Tambah ke Keranjang</button>
            <button class="icon-btn wish-lg ${wished ? "on" : ""}" data-wish="${p.id}" aria-label="Wishlist">♥</button>
          </div>
          <button class="btn btn-ghost full" id="buyNow">Beli Sekarang</button>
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

  function cartTotals() {
    const lines = cart.map((i) => ({ ...i, product: findProduct(i.id) })).filter((l) => l.product);
    const subtotal = lines.reduce((s, l) => s + l.product.price * l.qty, 0);
    let discount = 0;
    const v = voucher && STORE_CONFIG.vouchers[voucher];
    if (v) discount = v.type === "percent" ? subtotal * v.value / 100 : Math.min(v.value, subtotal);
    return { lines, subtotal, discount: Math.round(discount), v };
  }

  function pageCart() {
    const { lines, subtotal, discount, v } = cartTotals();
    if (!lines.length) return `<section class="container section"><div class="empty">
      <h1 class="page-title">Keranjang masih kosong</h1><p class="muted">Yuk, cari pakaian favoritmu.</p>
      <a href="#/shop" class="btn btn-primary">Mulai Belanja</a></div></section>`;
    const remaining = STORE_CONFIG.freeShippingMin - (subtotal - discount);
    const pct = Math.min(100, ((subtotal - discount) / STORE_CONFIG.freeShippingMin) * 100);
    return `
    <section class="container section">
      <h1 class="page-title">Keranjang</h1>
      <div class="cart-layout">
        <div class="cart-lines">
          ${lines.map((l) => {
            const c = l.product.colors[l.color] || l.product.colors[0];
            return `<div class="line">
              <a href="#/product/${l.id}" class="line-media" style="--bg:${shade(c.hex, 0.8)}">${productArt(l.product, c.hex)}</a>
              <div class="line-info">
                <a href="#/product/${l.id}" class="card-title">${esc(l.product.name)}</a>
                <div class="muted small">${esc(c.name)} · Ukuran ${esc(l.size)}</div>
                <div class="qty sm"><button data-line-qty="-1" data-key="${l.key}">−</button><span>${l.qty}</span><button data-line-qty="1" data-key="${l.key}">+</button></div>
              </div>
              <div class="line-end">
                <strong>${rupiah(l.product.price * l.qty)}</strong>
                <button class="link small" data-remove="${l.key}">Hapus</button>
              </div>
            </div>`;
          }).join("")}
        </div>
        <aside class="summary">
          <div class="ship-progress">
            <p class="small">${remaining > 0 ? `Tambah <strong>${rupiah(remaining)}</strong> lagi untuk gratis ongkir` : "🎉 Kamu dapat gratis ongkir!"}</p>
            <div class="bar"><span style="width:${pct}%"></span></div>
          </div>
          <form class="voucher" id="voucherForm">
            <input id="voucherInput" placeholder="Kode voucher" value="${voucher ? esc(voucher) : ""}" aria-label="Kode voucher"/>
            <button class="btn btn-ghost" type="submit">${voucher ? "Ganti" : "Pakai"}</button>
          </form>
          ${v ? `<p class="small ok">Voucher ${esc(voucher)} aktif — ${esc(v.label)} <button class="link small" id="removeVoucher">hapus</button></p>` : ""}
          <dl class="totals">
            <div><dt>Subtotal</dt><dd>${rupiah(subtotal)}</dd></div>
            ${discount ? `<div><dt>Diskon</dt><dd class="ok">− ${rupiah(discount)}</dd></div>` : ""}
            <div><dt>Ongkir</dt><dd class="muted">Dihitung saat checkout</dd></div>
            <div class="grand"><dt>Total</dt><dd>${rupiah(subtotal - discount)}</dd></div>
          </dl>
          <a href="#/checkout" class="btn btn-primary full">Lanjut ke Checkout</a>
          <a href="#/shop" class="btn btn-ghost full">Lanjut Belanja</a>
        </aside>
      </div>
    </section>`;
  }

  function pageCheckout() {
    const { lines, subtotal, discount } = cartTotals();
    if (!lines.length) { location.hash = "#/cart"; return ""; }
    const saved = store.get("customer", {});
    const net = subtotal - discount;
    return `
    <section class="container section">
      <nav class="crumbs"><a href="#/cart">Keranjang</a> / <span>Checkout</span></nav>
      <h1 class="page-title">Checkout</h1>
      <div class="cart-layout">
        <form class="checkout-form" id="checkoutForm" novalidate>
          <fieldset>
            <legend>Data Penerima</legend>
            <label>Nama lengkap<input name="name" required value="${esc(saved.name || "")}" autocomplete="name"/></label>
            <label>No. WhatsApp<input name="phone" required inputmode="tel" pattern="[0-9+ ]{9,16}" value="${esc(saved.phone || "")}" autocomplete="tel" placeholder="08xxxxxxxxxx"/></label>
            <label>Alamat lengkap<textarea name="address" required rows="3" autocomplete="street-address">${esc(saved.address || "")}</textarea></label>
            <div class="two">
              <label>Kota / Kabupaten<input name="city" required value="${esc(saved.city || "")}" autocomplete="address-level2"/></label>
              <label>Kode pos<input name="zip" inputmode="numeric" value="${esc(saved.zip || "")}" autocomplete="postal-code"/></label>
            </div>
          </fieldset>
          <fieldset>
            <legend>Pengiriman</legend>
            ${STORE_CONFIG.shippingOptions.map((s, i) => {
              const free = s.cost > 0 && net >= STORE_CONFIG.freeShippingMin && s.id === "reguler";
              return `<label class="radio"><input type="radio" name="shipping" value="${s.id}" ${i === 0 ? "checked" : ""}/>
                <span>${esc(s.label)}</span><strong>${free ? "Gratis" : s.cost ? rupiah(s.cost) : "Rp 0"}</strong></label>`;
            }).join("")}
          </fieldset>
          <fieldset>
            <legend>Pembayaran</legend>
            ${["Transfer Bank", "E-Wallet (OVO / DANA / GoPay)", "QRIS", "COD (bayar di tempat)"].map((m, i) =>
              `<label class="radio"><input type="radio" name="payment" value="${m}" ${i === 0 ? "checked" : ""}/><span>${m}</span></label>`).join("")}
          </fieldset>
          <label>Catatan (opsional)<textarea name="note" rows="2" placeholder="Contoh: tolong bungkus kado"></textarea></label>
          <p class="error" id="formError" hidden></p>
        </form>
        <aside class="summary">
          <h3>Ringkasan Pesanan</h3>
          <ul class="mini-lines">${lines.map((l) => {
            const c = l.product.colors[l.color] || l.product.colors[0];
            return `<li><span>${esc(l.product.name)} <span class="muted small">(${esc(c.name)}, ${esc(l.size)}) ×${l.qty}</span></span><span>${rupiah(l.product.price * l.qty)}</span></li>`;
          }).join("")}</ul>
          <dl class="totals" id="checkoutTotals"></dl>
          <button class="btn btn-primary full" id="placeOrder" type="button">Pesan via WhatsApp</button>
          <p class="muted small center">Pesanan akan dikirim ke admin Kilana lewat WhatsApp untuk konfirmasi dan info pembayaran.</p>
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
    const shipId = ($('input[name="shipping"]:checked') || {}).value;
    const ship = shippingCost(shipId, subtotal - discount);
    box.innerHTML = `
      <div><dt>Subtotal</dt><dd>${rupiah(subtotal)}</dd></div>
      ${discount ? `<div><dt>Diskon (${esc(voucher)})</dt><dd class="ok">− ${rupiah(discount)}</dd></div>` : ""}
      <div><dt>Ongkir</dt><dd>${ship.free ? "Gratis" : rupiah(ship.cost)}</dd></div>
      <div class="grand"><dt>Total</dt><dd>${rupiah(subtotal - discount + ship.cost)}</dd></div>`;
  }

  function placeOrder() {
    const form = $("#checkoutForm");
    const err = $("#formError");
    const data = Object.fromEntries(new FormData(form).entries());
    const missing = ["name", "phone", "address", "city"].filter((k) => !String(data[k] || "").trim());
    if (missing.length || !/^[0-9+ ]{9,16}$/.test(data.phone.trim())) {
      err.textContent = missing.length ? "Mohon lengkapi nama, no. WhatsApp, alamat, dan kota." : "No. WhatsApp tidak valid.";
      err.hidden = false;
      (form.elements[missing[0] || "phone"]).focus();
      return;
    }
    err.hidden = true;
    store.set("customer", { name: data.name, phone: data.phone, address: data.address, city: data.city, zip: data.zip });

    const { lines, subtotal, discount } = cartTotals();
    const ship = shippingCost(data.shipping, subtotal - discount);
    const total = subtotal - discount + ship.cost;
    const orderId = "KLN-" + Date.now().toString(36).toUpperCase().slice(-6);
    const msg = [
      `Halo ${STORE_CONFIG.brand}, saya mau pesan 🙏`,
      `No. Pesanan: *${orderId}*`,
      "",
      ...lines.map((l, i) => {
        const c = l.product.colors[l.color] || l.product.colors[0];
        return `${i + 1}. ${l.product.name} — ${c.name}, ${l.size} ×${l.qty} = ${rupiah(l.product.price * l.qty)}`;
      }),
      "",
      `Subtotal: ${rupiah(subtotal)}`,
      discount ? `Diskon (${voucher}): -${rupiah(discount)}` : null,
      `Ongkir (${ship.label}): ${ship.free ? "Gratis" : rupiah(ship.cost)}`,
      `*Total: ${rupiah(total)}*`,
      `Pembayaran: ${data.payment}`,
      "",
      `Nama: ${data.name}`,
      `No. WA: ${data.phone}`,
      `Alamat: ${data.address}, ${data.city}${data.zip ? " " + data.zip : ""}`,
      data.note ? `Catatan: ${data.note}` : null
    ].filter((x) => x !== null).join("\n");

    const orders = store.get("orders", []);
    orders.unshift({ id: orderId, date: new Date().toISOString(), total, items: lines.map((l) => ({ id: l.id, name: l.product.name, qty: l.qty, size: l.size, color: (l.product.colors[l.color] || {}).name })) });
    store.set("orders", orders.slice(0, 20));

    window.open(`https://wa.me/${STORE_CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
    cart = []; voucher = null; store.set("voucher", null); saveCart();
    location.hash = `#/success/${orderId}`;
  }

  function pageSuccess(id) {
    const order = store.get("orders", []).find((o) => o.id === id);
    return `<section class="container section"><div class="empty success">
      <div class="check">✓</div>
      <h1 class="page-title">Terima kasih!</h1>
      <p>Pesanan <strong>${esc(id || "")}</strong> ${order ? `senilai <strong>${rupiah(order.total)}</strong> ` : ""}sudah kami teruskan ke WhatsApp admin.</p>
      <p class="muted">Kalau WhatsApp tidak terbuka otomatis, hubungi kami di <a class="link" href="https://wa.me/${STORE_CONFIG.whatsapp}" target="_blank" rel="noopener">WhatsApp Kilana</a> dengan menyebut nomor pesanan.</p>
      <a href="#/shop" class="btn btn-primary">Belanja Lagi</a>
    </div></section>`;
  }

  function pageWishlist() {
    const list = wishlist.map(findProduct).filter(Boolean);
    return `<section class="container section">
      <h1 class="page-title">Wishlist</h1>
      ${list.length ? `<div class="grid">${list.map(productCard).join("")}</div>`
        : `<div class="empty"><p class="muted">Belum ada produk yang disimpan. Tekan ♥ pada produk untuk menyimpannya.</p><a href="#/shop" class="btn btn-primary">Jelajahi Produk</a></div>`}
    </section>`;
  }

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
        <li>Pesanan diproses 1×24 jam pada hari kerja.</li>
        <li>Gratis ongkir reguler untuk belanja ≥ ${rupiah(STORE_CONFIG.freeShippingMin)}.</li>
        <li>Tukar ukuran gratis dalam 7 hari selama label masih terpasang.</li>
      </ul>
    </section>`;
  }

  function pageNotFound() {
    return `<section class="container section"><div class="empty"><h1 class="page-title">Halaman tidak ditemukan</h1><a href="#/" class="btn btn-primary">Kembali ke Beranda</a></div></section>`;
  }

  // ---------- Router ----------
  function parseHash() {
    const raw = location.hash.replace(/^#\/?/, "");
    const [path, query = ""] = raw.split("?");
    const parts = path.split("/").filter(Boolean);
    return { route: parts[0] || "", param: decodeURIComponent(parts[1] || ""), query: new URLSearchParams(query) };
  }

  function setQuery(key, value) {
    const { query } = parseHash();
    if (value) query.set(key, value); else query.delete(key);
    const qs = query.toString();
    location.hash = "#/shop" + (qs ? "?" + qs : "");
  }

  let productState = { color: 0, size: null };

  function render() {
    const { route, param, query } = parseHash();
    const pages = {
      "": () => pageHome(),
      shop: () => pageShop(query),
      product: () => pageProduct(param),
      cart: () => pageCart(),
      checkout: () => pageCheckout(),
      success: () => pageSuccess(param),
      wishlist: () => pageWishlist(),
      about: () => pageAbout()
    };
    const html = (pages[route] || pageNotFound)();
    if (route === "checkout" && !html) return;
    app.innerHTML = html;
    productState = { color: 0, size: null };

    // status nav aktif
    const cat = query.get("cat");
    $$(".nav a").forEach((a) => {
      const k = a.dataset.link;
      a.classList.toggle("active",
        (k === "home" && route === "") || (k === "about" && route === "about") ||
        (k === "shop" && route === "shop" && !cat) || (route === "shop" && k === cat));
    });
    $("#nav").classList.remove("open");
    if (route === "checkout") renderCheckoutTotals();
    document.title = (route === "product" && findProduct(param) ? findProduct(param).name + " — " : "") + STORE_CONFIG.name;
    window.scrollTo({ top: 0 });
  }

  // ---------- Aksi ----------
  function addToCart(p, buyNow) {
    if (!productState.size) {
      toast("Pilih ukuran dulu ya");
      $(".size-opts").classList.add("shake");
      setTimeout(() => $(".size-opts") && $(".size-opts").classList.remove("shake"), 500);
      return;
    }
    const qty = Math.max(1, Math.min(99, parseInt($("#qtyInput").value, 10) || 1));
    const key = `${p.id}|${productState.color}|${productState.size}`;
    const existing = cart.find((i) => i.key === key);
    if (existing) existing.qty = Math.min(99, existing.qty + qty);
    else cart.push({ key, id: p.id, color: productState.color, size: productState.size, qty });
    saveCart();
    if (buyNow) location.hash = "#/checkout";
    else toast(`${p.name} ditambahkan ke keranjang`);
  }

  document.addEventListener("click", (e) => {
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

    // halaman produk
    const { route, param } = parseHash();
    if (route === "product") {
      const p = findProduct(param);
      if (t.dataset.color !== undefined) {
        productState.color = Number(t.dataset.color);
        $$(".color-opt").forEach((b) => b.classList.toggle("active", b === t));
        const c = p.colors[productState.color];
        $("#colorName").textContent = c.name;
        const media = $("#pdpMedia");
        media.style.setProperty("--bg", shade(c.hex, 0.82));
        media.innerHTML = productArt(p, c.hex);
      }
      if (t.dataset.size) {
        productState.size = t.dataset.size;
        $$(".size-opt").forEach((b) => b.classList.toggle("active", b === t));
      }
      if (t.dataset.qty) {
        const inp = $("#qtyInput");
        inp.value = Math.max(1, Math.min(99, (parseInt(inp.value, 10) || 1) + Number(t.dataset.qty)));
      }
      if (t.id === "addToCart") addToCart(p, false);
      if (t.id === "buyNow") addToCart(p, true);
    }

    // keranjang
    if (t.dataset.lineQty) {
      const item = cart.find((i) => i.key === t.dataset.key);
      if (item) {
        item.qty += Number(t.dataset.lineQty);
        if (item.qty < 1) cart = cart.filter((i) => i !== item);
        saveCart(); render();
      }
    }
    if (t.dataset.remove) { cart = cart.filter((i) => i.key !== t.dataset.remove); saveCart(); render(); toast("Produk dihapus"); }
    if (t.id === "removeVoucher") { voucher = null; store.set("voucher", null); render(); }
    if (t.id === "placeOrder") placeOrder();
    if (t.id === "menuToggle") $("#nav").classList.toggle("open");
  });

  document.addEventListener("change", (e) => {
    if (e.target.id === "sortSelect") setQuery("sort", e.target.value === "popular" ? "" : e.target.value);
    if (e.target.name === "shipping") renderCheckoutTotals();
  });

  document.addEventListener("submit", (e) => {
    if (e.target.id === "voucherForm") {
      e.preventDefault();
      const code = $("#voucherInput").value.trim().toUpperCase();
      if (STORE_CONFIG.vouchers[code]) { voucher = code; store.set("voucher", code); render(); toast("Voucher berhasil dipakai"); }
      else toast("Kode voucher tidak valid");
    }
    if (e.target.id === "searchForm") {
      e.preventDefault();
      const q = $("#searchInput").value.trim();
      location.hash = "#/shop" + (q ? "?q=" + encodeURIComponent(q) : "");
    }
    if (e.target.id === "checkoutForm") { e.preventDefault(); placeOrder(); }
  });

  // ---------- Init ----------
  $("#year").textContent = new Date().getFullYear();
  $("#footerWa").href = `https://wa.me/${STORE_CONFIG.whatsapp}`;
  $("#footerIg").href = STORE_CONFIG.instagram;
  window.addEventListener("hashchange", render);
  updateBadges();
  render();
})();
