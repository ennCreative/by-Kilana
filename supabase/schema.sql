-- =====================================================================
--  e-Commerce by Kilana — Skema database Supabase
--  Jalankan seluruh file ini di Supabase Dashboard → SQL Editor → Run.
--  Aman dijalankan ulang (idempotent).
-- =====================================================================

-- ---------- 1. PROFIL USER ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  phone       text,
  address     text,
  city        text,
  zip         text,
  role        text not null default 'customer' check (role in ('customer', 'admin')),
  created_at  timestamptz not null default now()
);

-- Cek apakah user yang sedang login adalah admin
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Buat baris profil otomatis saat user mendaftar
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'phone')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
drop policy if exists "profil: lihat milik sendiri atau admin" on public.profiles;
create policy "profil: lihat milik sendiri atau admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
drop policy if exists "profil: ubah milik sendiri" on public.profiles;
create policy "profil: ubah milik sendiri" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- User hanya boleh mengubah kolom data diri, BUKAN kolom role
revoke update on public.profiles from anon, authenticated;
grant update (full_name, phone, address, city, zip) on public.profiles to authenticated;


-- ---------- 2. PRODUK ----------
create table if not exists public.products (
  id           text primary key,               -- slug, contoh: kaos-basic-oversize
  name         text not null,
  type         text not null check (type in ('kaos', 'kemeja', 'hoodie', 'jaket', 'celana', 'dress')),
  category     text not null check (category in ('wanita', 'pria', 'unisex')),
  price        integer not null check (price >= 0),
  compare_at   integer check (compare_at is null or compare_at > 0),
  colors       jsonb not null default '[]'::jsonb,   -- [{ "name": "Hitam", "hex": "#222222" }]
  sizes        text[] not null default '{}',
  description  text not null default '',
  image_url    text,
  stock        integer not null default 0 check (stock >= 0),
  is_new       boolean not null default false,
  featured     boolean not null default false,
  rating       numeric(2,1) not null default 0,
  sold         integer not null default 0,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

alter table public.products enable row level security;
drop policy if exists "produk: semua bisa lihat produk aktif" on public.products;
create policy "produk: semua bisa lihat produk aktif" on public.products
  for select using (active or public.is_admin());
drop policy if exists "produk: admin tambah" on public.products;
create policy "produk: admin tambah" on public.products
  for insert with check (public.is_admin());
drop policy if exists "produk: admin ubah" on public.products;
create policy "produk: admin ubah" on public.products
  for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "produk: admin hapus" on public.products;
create policy "produk: admin hapus" on public.products
  for delete using (public.is_admin());


-- ---------- 3. VOUCHER ----------
create table if not exists public.vouchers (
  code    text primary key,
  type    text not null check (type in ('percent', 'fixed')),
  value   integer not null check (value > 0),
  label   text not null default '',
  active  boolean not null default true
);
alter table public.vouchers enable row level security;
drop policy if exists "voucher: lihat yang aktif" on public.vouchers;
create policy "voucher: lihat yang aktif" on public.vouchers
  for select using (active or public.is_admin());
drop policy if exists "voucher: admin kelola" on public.vouchers;
create policy "voucher: admin kelola" on public.vouchers
  for all using (public.is_admin()) with check (public.is_admin());


-- ---------- 4. PESANAN ----------
create table if not exists public.orders (
  id               text primary key default ('KLN-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))),
  user_id          uuid not null references auth.users(id) on delete cascade,
  items            jsonb not null,
  subtotal         integer not null,
  discount         integer not null default 0,
  shipping_cost    integer not null default 0,
  total            integer not null,
  voucher_code     text,
  shipping_method  text not null,
  payment_method   text not null,
  recipient_name   text not null,
  phone            text not null,
  address          text not null,
  city             text not null,
  zip              text,
  note             text,
  status           text not null default 'menunggu_pembayaran'
                   check (status in ('menunggu_pembayaran', 'diproses', 'dikirim', 'selesai', 'dibatalkan')),
  created_at       timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);

alter table public.orders enable row level security;
drop policy if exists "pesanan: lihat milik sendiri atau admin" on public.orders;
create policy "pesanan: lihat milik sendiri atau admin" on public.orders
  for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "pesanan: admin ubah status" on public.orders;
create policy "pesanan: admin ubah status" on public.orders
  for update using (public.is_admin()) with check (public.is_admin());
-- Tidak ada policy INSERT: pesanan hanya bisa dibuat lewat fungsi place_order()
-- supaya harga, diskon, ongkir, dan stok dihitung di server (tidak bisa dimanipulasi dari browser).

-- Ongkir di sini harus sama dengan js/config.js
create or replace function public.place_order(
  p_items    jsonb,
  p_shipping text,
  p_payment  text,
  p_voucher  text,
  p_name     text,
  p_phone    text,
  p_address  text,
  p_city     text,
  p_zip      text,
  p_note     text
) returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  v_uid       uuid := auth.uid();
  v_item      jsonb;
  v_prod      public.products%rowtype;
  v_voucher   public.vouchers%rowtype;
  v_order     public.orders%rowtype;
  v_qty       integer;
  v_color     text;
  v_lines     jsonb := '[]'::jsonb;
  v_subtotal  integer := 0;
  v_discount  integer := 0;
  v_ship      integer;
  v_code      text := nullif(upper(trim(coalesce(p_voucher, ''))), '');
begin
  if v_uid is null then raise exception 'Silakan login terlebih dahulu'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Keranjang kosong';
  end if;
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_phone), '') = ''
     or coalesce(trim(p_address), '') = '' or coalesce(trim(p_city), '') = '' then
    raise exception 'Data penerima belum lengkap';
  end if;
  if p_shipping not in ('reguler', 'express', 'ambil') then p_shipping := 'reguler'; end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := greatest(1, least(99, coalesce((v_item->>'qty')::int, 1)));

    select * into v_prod from public.products
      where id = v_item->>'id' and active
      for update;
    if not found then raise exception 'Produk "%" tidak tersedia', v_item->>'id'; end if;
    if v_item->>'size' is null or not ((v_item->>'size') = any (v_prod.sizes)) then
      raise exception 'Ukuran tidak valid untuk %', v_prod.name;
    end if;
    if v_prod.stock < v_qty then
      raise exception 'Stok % tidak cukup (sisa %)', v_prod.name, v_prod.stock;
    end if;

    v_color := coalesce(v_prod.colors -> coalesce((v_item->>'color')::int, 0) ->> 'name',
                        v_prod.colors -> 0 ->> 'name', '-');

    update public.products set stock = stock - v_qty, sold = sold + v_qty where id = v_prod.id;

    v_subtotal := v_subtotal + v_prod.price * v_qty;
    v_lines := v_lines || jsonb_build_object(
      'id', v_prod.id, 'name', v_prod.name, 'price', v_prod.price, 'qty', v_qty,
      'size', v_item->>'size', 'color', v_color, 'image_url', v_prod.image_url);
  end loop;

  if v_code is not null then
    select * into v_voucher from public.vouchers where code = v_code and active;
    if found then
      v_discount := case when v_voucher.type = 'percent'
                         then round(v_subtotal * v_voucher.value / 100.0)
                         else least(v_voucher.value, v_subtotal) end;
    else
      v_code := null;
    end if;
  end if;

  v_ship := case p_shipping when 'express' then 30000 when 'ambil' then 0 else 15000 end;
  if p_shipping = 'reguler' and (v_subtotal - v_discount) >= 300000 then v_ship := 0; end if;

  insert into public.orders (user_id, items, subtotal, discount, shipping_cost, total, voucher_code,
                             shipping_method, payment_method, recipient_name, phone, address, city, zip, note)
  values (v_uid, v_lines, v_subtotal, v_discount, v_ship, v_subtotal - v_discount + v_ship, v_code,
          p_shipping, coalesce(nullif(p_payment, ''), 'Transfer Bank'), trim(p_name), trim(p_phone),
          trim(p_address), trim(p_city), nullif(trim(coalesce(p_zip, '')), ''), nullif(trim(coalesce(p_note, '')), ''))
  returning * into v_order;

  return v_order;
end;
$$;

revoke execute on function public.place_order(jsonb, text, text, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.place_order(jsonb, text, text, text, text, text, text, text, text, text) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;


-- ---------- 5. PENYIMPANAN FOTO PRODUK ----------
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

-- Bucket publik: foto bisa dibuka lewat URL publik tanpa policy SELECT.
-- Policy SELECT hanya untuk admin (agar daftar file tidak bisa di-list publik).
drop policy if exists "foto produk: admin lihat daftar" on storage.objects;
create policy "foto produk: admin lihat daftar" on storage.objects
  for select using (bucket_id = 'product-images' and public.is_admin());
drop policy if exists "foto produk: admin upload" on storage.objects;
create policy "foto produk: admin upload" on storage.objects
  for insert with check (bucket_id = 'product-images' and public.is_admin());
drop policy if exists "foto produk: admin ubah" on storage.objects;
create policy "foto produk: admin ubah" on storage.objects
  for update using (bucket_id = 'product-images' and public.is_admin());
drop policy if exists "foto produk: admin hapus" on storage.objects;
create policy "foto produk: admin hapus" on storage.objects
  for delete using (bucket_id = 'product-images' and public.is_admin());


-- ---------- 6. HAK AKSES API ----------
-- Project Supabase baru tidak otomatis memberi akses tabel ke role API.
-- RLS di atas tetap membatasi baris mana yang boleh dibaca/diubah.
grant usage on schema public to anon, authenticated;
grant select on public.products, public.vouchers to anon, authenticated;
grant insert, update, delete on public.products, public.vouchers to authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, phone, address, city, zip) on public.profiles to authenticated;
grant select, update on public.orders to authenticated;
grant execute on function public.is_admin() to anon, authenticated;


-- ---------- 7. PENGAMAN PROFIL ----------
create or replace function public.ensure_profile()
returns public.profiles language plpgsql security definer set search_path = public as $$
declare v public.profiles%rowtype;
begin
  if auth.uid() is null then raise exception 'Silakan login terlebih dahulu'; end if;
  insert into public.profiles (id, email, full_name, phone)
  select u.id, u.email, u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'phone'
  from auth.users u where u.id = auth.uid()
  on conflict (id) do nothing;
  select * into v from public.profiles where id = auth.uid();
  return v;
end;
$$;
revoke execute on function public.ensure_profile() from public, anon;
grant execute on function public.ensure_profile() to authenticated;


-- ---------- 8. PEMBAYARAN (QRIS + BUKTI BAYAR) ----------
alter table public.orders
  add column if not exists payment_status text not null default 'belum_bayar',
  add column if not exists paid_amount integer,
  add column if not exists payment_proof text,
  add column if not exists payment_note text,
  add column if not exists paid_at timestamptz;
alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders add constraint orders_payment_status_check
  check (payment_status in ('belum_bayar', 'menunggu_verifikasi', 'diterima', 'ditolak', 'cod'));

create or replace function public.orders_set_payment_default()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.payment_method ilike 'COD%' then new.payment_status := 'cod'; end if;
  return new;
end;
$$;
drop trigger if exists orders_payment_default on public.orders;
create trigger orders_payment_default before insert on public.orders
  for each row execute function public.orders_set_payment_default();

-- Bucket PRIVAT untuk bukti bayar (maks 5 MB, hanya gambar)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs', 'payment-proofs', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "bukti bayar: pembeli upload ke folder sendiri" on storage.objects;
create policy "bukti bayar: pembeli upload ke folder sendiri" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "bukti bayar: pemilik atau admin lihat" on storage.objects;
create policy "bukti bayar: pemilik atau admin lihat" on storage.objects
  for select to authenticated
  using (bucket_id = 'payment-proofs' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists "bukti bayar: admin hapus" on storage.objects;
create policy "bukti bayar: admin hapus" on storage.objects
  for delete to authenticated
  using (bucket_id = 'payment-proofs' and public.is_admin());

create or replace function public.rupiah(n integer) returns text language sql immutable set search_path = public as $$
  select 'Rp ' || replace(to_char(coalesce(n, 0), 'FM999,999,999,999'), ',', '.');
$$;

-- Hasil baca otomatis (OCR) bukti bayar dari browser
alter table public.orders
  add column if not exists proof_check text,
  add column if not exists proof_amounts integer[];
alter table public.orders drop constraint if exists orders_proof_check_check;
alter table public.orders add constraint orders_proof_check_check
  check (proof_check is null or proof_check in ('cocok', 'tidak_dicek'));

-- Pembeli kirim bukti bayar. Nominal harus PERSIS sama dengan tagihan, kalau tidak -> ditolak.
drop function if exists public.submit_payment(text, integer, text);
create or replace function public.submit_payment(
  p_order_id text, p_amount integer, p_proof_path text,
  p_check text default null, p_detected integer[] default null
) returns public.orders language plpgsql security definer set search_path = public as $$
declare v public.orders%rowtype;
begin
  if auth.uid() is null then raise exception 'Silakan login terlebih dahulu'; end if;
  select * into v from public.orders where id = p_order_id and user_id = auth.uid() for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if v.status = 'dibatalkan' then raise exception 'Pesanan sudah dibatalkan'; end if;
  if v.payment_status not in ('belum_bayar', 'ditolak') then
    raise exception 'Pembayaran untuk pesanan ini sudah dikirim atau diterima';
  end if;
  if p_amount is null or p_amount <> v.total then
    raise exception 'PEMBAYARAN DITOLAK: nominal % tidak sesuai tagihan %', public.rupiah(p_amount), public.rupiah(v.total);
  end if;
  if p_check = 'cocok' and (p_detected is null or not (v.total = any (p_detected))) then
    raise exception 'PEMBAYARAN DITOLAK: nominal pada bukti tidak sesuai tagihan %', public.rupiah(v.total);
  end if;
  if p_proof_path is null or split_part(p_proof_path, '/', 1) <> auth.uid()::text
     or not exists (select 1 from storage.objects where bucket_id = 'payment-proofs' and name = p_proof_path) then
    raise exception 'Bukti pembayaran belum terupload';
  end if;
  update public.orders
     set payment_status = 'menunggu_verifikasi', paid_amount = p_amount, payment_proof = p_proof_path,
         payment_note = null, paid_at = now(),
         proof_check = case when p_check = 'cocok' then 'cocok' else 'tidak_dicek' end,
         proof_amounts = p_detected[1:20]
   where id = v.id
  returning * into v;
  return v;
end;
$$;
revoke execute on function public.submit_payment(text, integer, text, text, integer[]) from public, anon;
grant execute on function public.submit_payment(text, integer, text, text, integer[]) to authenticated;


-- ---------- 9. JADIKAN AKUN KAMU ADMIN ----------
-- Daftar dulu lewat halaman #/register di website, lalu jalankan baris ini
-- (ganti emailnya) di SQL Editor:
--
--   update public.profiles set role = 'admin' where email = 'emailkamu@gmail.com';
