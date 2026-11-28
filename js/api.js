/* =====================================================================
   Lapisan API Kilana.
   - Mode SUPABASE: aktif bila supabaseUrl & supabaseAnonKey di config.js terisi.
   - Mode DEMO: tanpa server, data disimpan di localStorage browser (untuk coba-coba).
   Kedua mode punya fungsi yang sama, jadi app.js tidak perlu tahu bedanya.
   ===================================================================== */
const API = (() => {
  "use strict";

  const cfg = STORE_CONFIG;
  const useSupabase = Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);

  // ---------- Konversi baris DB <-> objek produk ----------
  const fromRow = (r) => ({
    id: r.id, name: r.name, type: r.type, category: r.category,
    price: Number(r.price) || 0, compareAt: r.compare_at || null,
    colors: Array.isArray(r.colors) && r.colors.length ? r.colors : [{ name: "Default", hex: "#cccccc" }],
    sizes: r.sizes || [], description: r.description || "", image: r.image_url || "",
    stock: Number(r.stock) || 0, isNew: !!r.is_new, featured: !!r.featured,
    rating: Number(r.rating) || 0, sold: Number(r.sold) || 0, active: r.active !== false,
    createdAt: r.created_at
  });
  const toRow = (p) => ({
    id: p.id, name: p.name, type: p.type, category: p.category, price: p.price,
    compare_at: p.compareAt || null, colors: p.colors, sizes: p.sizes, description: p.description || "",
    image_url: p.image || null, stock: p.stock, is_new: !!p.isNew, featured: !!p.featured, active: p.active !== false
  });

  const friendly = (err) => {
    const m = (err && (err.message || err.error_description)) || String(err);
    if (/Invalid login credentials/i.test(m)) return "Email atau password salah.";
    if (/Email not confirmed/i.test(m)) return "Email belum diverifikasi. Cek kotak masuk (atau folder Spam) email kamu, lalu klik link verifikasinya.";
    if (/rate limit|over_email_send_rate_limit|429/i.test(m)) return "Server sedang sibuk mengirim email verifikasi. Coba lagi beberapa menit lagi, atau hubungi admin lewat WhatsApp.";
    if (/Unable to validate email|invalid format|email address .* is invalid/i.test(m)) return "Format email tidak valid. Periksa lagi penulisannya (contoh: nama@gmail.com).";
    if (/already registered|already been registered/i.test(m)) return "Email sudah terdaftar. Silakan login.";
    if (/Password should be/i.test(m)) return "Password minimal 6 karakter.";
    if (/duplicate key/i.test(m)) return "ID/slug produk sudah dipakai produk lain.";
    if (/row-level security|permission denied/i.test(m)) return "Akses ditolak. Pastikan akun kamu admin.";
    if (/mime type|invalid_mime_type/i.test(m)) return "Format file harus JPG, PNG, atau WebP.";
    if (/maximum allowed size|Payload too large|413/i.test(m)) return "Ukuran file bukti terlalu besar (maks 5 MB).";
    if (/Failed to fetch|NetworkError/i.test(m)) return "Tidak bisa terhubung ke server. Cek koneksi internet.";
    return m;
  };
  const fail = (err) => { throw new Error(friendly(err)); };

  // =====================================================================
  //  MODE SUPABASE
  // =====================================================================
  function supabaseApi() {
    if (!window.supabase || !window.supabase.createClient) {
      throw new Error("Library Supabase gagal dimuat. Cek koneksi internet.");
    }
    const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    const BUCKET = "product-images";

    async function loadProfile(user) {
      if (!user) return null;
      const { data, error } = await sb.from("profiles").select("*").eq("id", user.id).maybeSingle();
      if (error) fail(error);
      if (data) return data;
      // profil belum ada (mis. terhapus) -> buat otomatis
      const fix = await sb.rpc("ensure_profile");
      return fix.data || { id: user.id, email: user.email, role: "customer" };
    }

    return {
      mode: "supabase",
      async init() {
        // Bersihkan token dari URL setelah klik link verifikasi email
        const { data } = await sb.auth.getSession();
        if (/access_token=|type=signup|error_description=/.test(location.hash) || /[?&]code=/.test(location.search)) {
          history.replaceState(null, "", location.pathname + "#/account");
        }
        return data.session ? loadProfile(data.session.user) : null;
      },
      async signUp({ email, password, fullName, phone }) {
        const { data, error } = await sb.auth.signUp({
          email, password,
          options: {
            data: { full_name: fullName, phone },
            emailRedirectTo: location.origin + location.pathname
          }
        });
        if (error) fail(error);
        // Supabase mengembalikan user tanpa identitas bila email sudah terdaftar
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          fail("already registered");
        }
        if (!data.session) return { needsConfirmation: true };
        return { profile: await loadProfile(data.user) };
      },
      async signIn({ email, password }) {
        const { data, error } = await sb.auth.signInWithPassword({ email, password });
        if (error) fail(error);
        return loadProfile(data.user);
      },
      async signOut() { await sb.auth.signOut(); },
      async resetPassword(email) {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname + "#/account" });
        if (error) fail(error);
      },
      async updateProfile(id, fields) {
        const allowed = (({ full_name, phone, address, city, zip }) => ({ full_name, phone, address, city, zip }))(fields);
        Object.keys(allowed).forEach((k) => allowed[k] === undefined && delete allowed[k]);
        const { data, error } = await sb.from("profiles").update(allowed).eq("id", id).select().single();
        if (error) fail(error);
        return data;
      },

      async listProducts({ includeInactive = false } = {}) {
        let q = sb.from("products").select("*").order("created_at", { ascending: false });
        if (!includeInactive) q = q.eq("active", true);
        const { data, error } = await q;
        if (error) fail(error);
        return data.map(fromRow);
      },
      async saveProduct(product, imageBlob, isNew) {
        let image = product.image || null;
        if (imageBlob) {
          const path = `${product.id}/${Date.now()}.jpg`;
          const up = await sb.storage.from(BUCKET).upload(path, imageBlob, { contentType: "image/jpeg", upsert: true });
          if (up.error) fail(up.error);
          image = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
        }
        const row = toRow({ ...product, image });
        const res = isNew
          ? await sb.from("products").insert(row).select().single()
          : await sb.from("products").update(row).eq("id", product.id).select().single();
        if (res.error) fail(res.error);
        return fromRow(res.data);
      },
      async setProductActive(id, active) {
        const { error } = await sb.from("products").update({ active }).eq("id", id);
        if (error) fail(error);
      },
      async deleteProduct(id) {
        const { error } = await sb.from("products").delete().eq("id", id);
        if (error) fail(error);
        const files = await sb.storage.from(BUCKET).list(id);
        if (files.data && files.data.length) await sb.storage.from(BUCKET).remove(files.data.map((f) => `${id}/${f.name}`));
      },

      async getVoucher(code) {
        const { data, error } = await sb.from("vouchers").select("*").eq("code", code.toUpperCase()).eq("active", true).maybeSingle();
        if (error) fail(error);
        return data ? { code: data.code, type: data.type, value: data.value, label: data.label } : null;
      },
      async placeOrder(o) {
        const { data, error } = await sb.rpc("place_order", {
          p_items: o.items, p_shipping: o.shipping, p_payment: o.payment, p_voucher: o.voucher || null,
          p_name: o.name, p_phone: o.phone, p_address: o.address, p_city: o.city, p_zip: o.zip || null, p_note: o.note || null
        });
        if (error) fail(error);
        return data;
      },
      async getOrder(id) {
        const { data, error } = await sb.from("orders").select("*").eq("id", id).maybeSingle();
        if (error) fail(error);
        return data;
      },
      async submitPayment(order, amount, blob, userId, check, detected) {
        const path = `${userId}/${order.id}-${Date.now()}.jpg`;
        const up = await sb.storage.from("payment-proofs").upload(path, blob, { contentType: "image/jpeg" });
        if (up.error) fail(up.error);
        const { data, error } = await sb.rpc("submit_payment", { p_order_id: order.id, p_amount: amount, p_proof_path: path, p_check: check || null, p_detected: detected && detected.length ? detected.slice(0, 20) : null });
        if (error) fail(error);
        return data;
      },
      async proofUrl(path) {
        if (!path) return null;
        const { data, error } = await sb.storage.from("payment-proofs").createSignedUrl(path, 3600);
        return error ? null : data.signedUrl;
      },
      async reviewPayment(id, accept, note) {
        const patch = accept
          ? { payment_status: "diterima", payment_note: null, status: "diproses" }
          : { payment_status: "ditolak", payment_note: note || "Bukti pembayaran tidak valid" };
        const { data, error } = await sb.from("orders").update(patch).eq("id", id).select().single();
        if (error) fail(error);
        return data;
      },
      async listMyOrders(userId) {
        const { data, error } = await sb.from("orders").select("*").eq("user_id", userId).order("created_at", { ascending: false });
        if (error) fail(error);
        return data;
      },
      async listAllOrders() {
        const { data, error } = await sb.from("orders").select("*").order("created_at", { ascending: false }).limit(200);
        if (error) fail(error);
        return data;
      },
      async updateOrderStatus(id, status) {
        const { error } = await sb.from("orders").update({ status }).eq("id", id);
        if (error) fail(error);
      }
    };
  }

  // =====================================================================
  //  MODE DEMO (localStorage)
  // =====================================================================
  function demoApi() {
    const K = (k) => "kilana_db_" + k;
    const read = (k, d) => { try { const v = localStorage.getItem(K(k)); return v ? JSON.parse(v) : d; } catch { return d; } };
    const write = (k, v) => {
      try { localStorage.setItem(K(k), JSON.stringify(v)); }
      catch { throw new Error("Penyimpanan browser penuh. Gunakan foto yang lebih kecil atau hubungkan Supabase."); }
    };
    const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
    const wait = (ms = 150) => new Promise((r) => setTimeout(r, ms));
    async function hash(s) {
      if (crypto.subtle) {
        const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("kilana:" + s));
        return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
      }
      let h = 0; for (const c of "kilana:" + s) h = (h * 31 + c.charCodeAt(0)) | 0; return "x" + h;
    }
    const publicProfile = (u) => { if (!u) return null; const { password, ...rest } = u; return rest; };

    async function seed() {
      if (!read("products")) {
        write("products", SEED_PRODUCTS.map((p) => toRow({ ...p, stock: 50, active: true }))
          .map((r, i) => ({ ...r, rating: SEED_PRODUCTS[i].rating, sold: SEED_PRODUCTS[i].sold, created_at: new Date(Date.now() - i * 1000).toISOString() })));
      }
      const users = read("users", []);
      if (!users.some((u) => u.email === cfg.demoAdmin.email)) {
        users.push({ id: uid(), email: cfg.demoAdmin.email, password: await hash(cfg.demoAdmin.password), full_name: "Admin Kilana", phone: "", role: "admin", created_at: new Date().toISOString() });
        write("users", users);
      }
    }
    const currentUser = () => { const id = read("session", null); return read("users", []).find((u) => u.id === id) || null; };

    return {
      mode: "demo",
      async init() { await seed(); return publicProfile(currentUser()); },
      async signUp({ email, password, fullName, phone }) {
        await wait();
        email = email.trim().toLowerCase();
        const users = read("users", []);
        if (users.some((u) => u.email === email)) fail("already registered");
        if (password.length < 6) fail("Password should be at least 6 characters");
        const user = { id: uid(), email, password: await hash(password), full_name: fullName, phone, role: "customer", created_at: new Date().toISOString() };
        users.push(user); write("users", users); write("session", user.id);
        return { profile: publicProfile(user) };
      },
      async signIn({ email, password }) {
        await wait();
        const u = read("users", []).find((x) => x.email === email.trim().toLowerCase());
        if (!u || u.password !== (await hash(password))) fail("Invalid login credentials");
        write("session", u.id);
        return publicProfile(u);
      },
      async signOut() { localStorage.removeItem(K("session")); },
      async resetPassword() { fail("Reset password hanya tersedia setelah Supabase terhubung."); },
      async updateProfile(id, fields) {
        const users = read("users", []);
        const u = users.find((x) => x.id === id);
        if (!u) fail("User tidak ditemukan");
        ["full_name", "phone", "address", "city", "zip"].forEach((k) => { if (fields[k] !== undefined) u[k] = fields[k]; });
        write("users", users);
        return publicProfile(u);
      },

      async listProducts({ includeInactive = false } = {}) {
        const rows = read("products", []);
        return rows.filter((r) => includeInactive || r.active !== false)
          .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).map(fromRow);
      },
      async saveProduct(product, imageBlob, isNew) {
        await wait();
        const me = currentUser(); if (!me || me.role !== "admin") fail("row-level security");
        let image = product.image || null;
        if (imageBlob) {
          image = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(imageBlob); });
        }
        const rows = read("products", []);
        const idx = rows.findIndex((r) => r.id === product.id);
        if (isNew && idx >= 0) fail("duplicate key");
        const prev = idx >= 0 ? rows[idx] : { rating: 0, sold: 0, created_at: new Date().toISOString() };
        const row = { ...prev, ...toRow({ ...product, image }), updated_at: new Date().toISOString() };
        if (idx >= 0) rows[idx] = row; else rows.push(row);
        write("products", rows);
        return fromRow(row);
      },
      async setProductActive(id, active) {
        const rows = read("products", []); const r = rows.find((x) => x.id === id);
        if (r) { r.active = active; write("products", rows); }
      },
      async deleteProduct(id) { write("products", read("products", []).filter((r) => r.id !== id)); },

      async getVoucher(code) {
        const v = cfg.demoVouchers[code.toUpperCase()];
        return v ? { code: code.toUpperCase(), ...v } : null;
      },
      async placeOrder(o) {
        await wait();
        const me = currentUser(); if (!me) fail("Silakan login terlebih dahulu");
        const rows = read("products", []);
        let subtotal = 0; const lines = [];
        for (const it of o.items) {
          const p = rows.find((r) => r.id === it.id && r.active !== false);
          if (!p) fail(`Produk "${it.id}" tidak tersedia`);
          const qty = Math.max(1, Math.min(99, it.qty | 0));
          if (!p.sizes.includes(it.size)) fail(`Ukuran tidak valid untuk ${p.name}`);
          if (p.stock < qty) fail(`Stok ${p.name} tidak cukup (sisa ${p.stock})`);
          p.stock -= qty; p.sold = (p.sold || 0) + qty;
          subtotal += p.price * qty;
          lines.push({ id: p.id, name: p.name, price: p.price, qty, size: it.size, color: (p.colors[it.color] || p.colors[0] || {}).name || "-", image_url: p.image_url });
        }
        const v = o.voucher ? await this.getVoucher(o.voucher) : null;
        const discount = v ? (v.type === "percent" ? Math.round(subtotal * v.value / 100) : Math.min(v.value, subtotal)) : 0;
        const shipOpt = cfg.shippingOptions.find((s) => s.id === o.shipping) || cfg.shippingOptions[0];
        const ship = shipOpt.id === "reguler" && subtotal - discount >= cfg.freeShippingMin ? 0 : shipOpt.cost;
        const order = {
          id: "KLN-" + Math.random().toString(36).slice(2, 10).toUpperCase(), user_id: me.id, items: lines,
          subtotal, discount, shipping_cost: ship, total: subtotal - discount + ship, voucher_code: v ? v.code : null,
          shipping_method: shipOpt.id, payment_method: o.payment, recipient_name: o.name, phone: o.phone,
          address: o.address, city: o.city, zip: o.zip || null, note: o.note || null,
          status: "menunggu_pembayaran", created_at: new Date().toISOString(),
          payment_status: /^COD/i.test(o.payment || "") ? "cod" : "belum_bayar"
        };
        write("products", rows);
        const orders = read("orders", []); orders.unshift(order); write("orders", orders);
        return order;
      },
      async listMyOrders(userId) { return read("orders", []).filter((o) => o.user_id === userId); },
      async getOrder(id) {
        const me = currentUser(); const o = read("orders", []).find((x) => x.id === id);
        return o && me && (o.user_id === me.id || me.role === "admin") ? o : null;
      },
      async submitPayment(order, amount, blob, userId, check, detected) {
        await wait();
        const me = currentUser(); if (!me) fail("Silakan login terlebih dahulu");
        const orders = read("orders", []); const o = orders.find((x) => x.id === order.id && x.user_id === me.id);
        if (!o) fail("Pesanan tidak ditemukan");
        if (!["belum_bayar", "ditolak"].includes(o.payment_status)) fail("Pembayaran untuk pesanan ini sudah dikirim atau diterima");
        const rp = (n) => "Rp " + Math.round(n).toLocaleString("id-ID");
        if (amount !== o.total) fail(`PEMBAYARAN DITOLAK: nominal ${rp(amount)} tidak sesuai tagihan ${rp(o.total)}`);
        o.payment_proof = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); });
        if (check === "cocok" && !(detected || []).includes(o.total)) fail(`PEMBAYARAN DITOLAK: nominal pada bukti tidak sesuai tagihan ${rp(o.total)}`);
        Object.assign(o, { payment_status: "menunggu_verifikasi", paid_amount: amount, payment_note: null, paid_at: new Date().toISOString(),
          proof_check: check === "cocok" ? "cocok" : "tidak_dicek", proof_amounts: (detected || []).slice(0, 20) });
        write("orders", orders);
        return o;
      },
      async proofUrl(path) { return path || null; },
      async reviewPayment(id, accept, note) {
        const orders = read("orders", []); const o = orders.find((x) => x.id === id);
        if (!o) fail("Pesanan tidak ditemukan");
        Object.assign(o, accept ? { payment_status: "diterima", payment_note: null, status: "diproses" }
                                : { payment_status: "ditolak", payment_note: note || "Bukti pembayaran tidak valid" });
        write("orders", orders);
        return o;
      },
      async listAllOrders() {
        const me = currentUser(); if (!me || me.role !== "admin") fail("row-level security");
        return read("orders", []);
      },
      async updateOrderStatus(id, status) {
        const orders = read("orders", []); const o = orders.find((x) => x.id === id);
        if (o) { o.status = status; write("orders", orders); }
      }
    };
  }

  if (!useSupabase) return demoApi();
  try { return supabaseApi(); }
  catch (e) { return { mode: "error", async init() { throw e; } }; }
})();
