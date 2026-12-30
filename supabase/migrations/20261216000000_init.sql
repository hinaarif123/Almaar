-- LMAR BEAUTY commerce schema
--
-- Stock policy
-- Sellable quantity is stored on inventory.quantity and cannot go below zero.
-- Placing an order deducts stock in the same transaction as the order insert.
-- A pending order therefore holds stock and cannot oversell.
-- Cancelling an order, or marking a delivered order returned, restores the
-- deducted quantity and writes an inventory movement.
-- Manual changes go through admin_adjust_inventory or admin_save_product and
-- are written to inventory_movements with the acting admin.
-- Revenue analytics count delivered orders only. Placed, confirmed, shipped
-- and cancelled orders are reported separately and are not treated as revenue.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.variant_unit_price(p_price numeric, p_sale numeric)
returns numeric
language sql
immutable
as $$
  select case
    when p_sale is not null and p_sale > 0 and p_sale < p_price then round(p_sale, 2)
    else round(p_price, 2)
  end;
$$;

create or replace function public.can_transition(p_from text, p_to text)
returns boolean
language sql
immutable
as $$
  select case
    when p_from = 'pending_confirmation' and p_to in ('confirmed', 'cancelled') then true
    when p_from = 'confirmed' and p_to in ('processing', 'cancelled') then true
    when p_from = 'processing' and p_to in ('shipped', 'cancelled') then true
    when p_from = 'shipped' and p_to = 'delivered' then true
    when p_from = 'delivered' and p_to = 'returned' then true
    else false
  end;
$$;

-- ---------------------------------------------------------------------------
-- Identity
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  role text not null check (role in ('admin')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = auth.uid()
      and role = 'admin'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------------

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  sort_order int not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id),
  slug text not null unique,
  name text not null,
  description text,
  ingredients text,
  is_published boolean not null default false,
  is_archived boolean not null default false,
  is_featured boolean not null default false,
  is_best_seller boolean not null default false,
  is_sample boolean not null default false,
  display_price numeric(12, 2),
  units_sold int not null default 0 check (units_sold >= 0),
  search_text text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  storage_path text not null,
  alt_text text,
  sort_order int not null default 0,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index product_images_one_primary
  on public.product_images (product_id)
  where is_primary;

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  sku text not null unique,
  name text not null,
  shade_hex text not null,
  price numeric(12, 2) not null check (price > 0),
  sale_price numeric(12, 2),
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (shade_hex ~ '^#[0-9A-Fa-f]{6}$'),
  check (sale_price is null or (sale_price > 0 and sale_price < price))
);

create index product_variants_product_id_idx on public.product_variants (product_id);

create table public.inventory (
  variant_id uuid primary key references public.product_variants (id) on delete cascade,
  quantity int not null default 0 check (quantity >= 0),
  updated_at timestamptz not null default now()
);

create table public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants (id) on delete restrict,
  quantity_delta int not null,
  quantity_after int not null check (quantity_after >= 0),
  reason text not null check (reason in (
    'opening_stock', 'adjustment', 'order_placed', 'order_cancelled', 'order_returned'
  )),
  order_id uuid,
  note text,
  actor_id uuid,
  actor_email text,
  created_at timestamptz not null default now()
);

create index inventory_movements_variant_idx
  on public.inventory_movements (variant_id, created_at desc);

create or replace function public.refresh_product_listing(p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.products p
  set
    display_price = (
      select min(public.variant_unit_price(v.price, v.sale_price))
      from public.product_variants v
      where v.product_id = p.id
        and v.is_active
    ),
    search_text = lower(
      p.name || ' ' || coalesce(p.description, '') || ' ' || coalesce((
        select string_agg(v.name || ' ' || v.sku, ' ')
        from public.product_variants v
        where v.product_id = p.id
      ), '')
    )
  where p.id = p_product_id;
end;
$$;

create or replace function public.on_variant_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.refresh_product_listing(coalesce(new.product_id, old.product_id));
  return null;
end;
$$;

create trigger product_variants_listing
  after insert or update or delete on public.product_variants
  for each row execute function public.on_variant_change();

-- ---------------------------------------------------------------------------
-- Cart
-- The cart id is an unguessable secret stored in an httpOnly cookie.
-- There are no anon policies. Only server code using the service role
-- reads or writes carts, and it only uses the id from that cookie.
-- ---------------------------------------------------------------------------

create table public.carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  discount_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.carts (id) on delete cascade,
  variant_id uuid not null references public.product_variants (id),
  quantity int not null check (quantity > 0 and quantity <= 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cart_id, variant_id)
);

create index cart_items_cart_idx on public.cart_items (cart_id);

create or replace function public.touch_cart()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.carts set updated_at = now() where id = coalesce(new.cart_id, old.cart_id);
  return null;
end;
$$;

create trigger cart_items_touch
  after insert or update or delete on public.cart_items
  for each row execute function public.touch_cart();

-- ---------------------------------------------------------------------------
-- Customers, discounts, orders
-- ---------------------------------------------------------------------------

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  email text,
  full_name text not null,
  user_id uuid unique references auth.users (id) on delete set null,
  city text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  discount_type text not null check (discount_type in ('percentage', 'fixed')),
  value numeric(12, 2) not null,
  min_order_value numeric(12, 2) check (min_order_value is null or min_order_value >= 0),
  usage_limit int check (usage_limit is null or usage_limit > 0),
  per_customer_limit int check (per_customer_limit is null or per_customer_limit > 0),
  used_count int not null default 0 check (used_count >= 0),
  starts_at timestamptz,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (discount_type = 'percentage' and value > 0 and value <= 100)
    or (discount_type = 'fixed' and value > 0)
  )
);

create unique index discount_codes_code_upper_idx on public.discount_codes (upper(code));

create table public.store_settings (
  id int primary key default 1 check (id = 1),
  store_name text not null default 'LMAR BEAUTY',
  tagline text not null default 'HERITAGE IN EVERY GLOW',
  logo_path text,
  contact_email text not null default '',
  contact_phone text not null default '',
  contact_address text not null default '',
  currency text not null default 'PKR',
  country_code text not null default 'PK',
  timezone text not null default 'Asia/Karachi',
  shipping_flat_rate numeric(12, 2) not null default 250 check (shipping_flat_rate >= 0),
  free_shipping_threshold numeric(12, 2) not null default 3500 check (free_shipping_threshold >= 0),
  cod_enabled boolean not null default true,
  bank_transfer_enabled boolean not null default false,
  bank_transfer_instructions text not null default '',
  low_stock_threshold int not null default 5 check (low_stock_threshold >= 0),
  instagram_url text not null default '',
  facebook_url text not null default '',
  tiktok_url text not null default '',
  announcement_enabled boolean not null default true,
  announcement_text text not null default 'The Lip Collection is open. Gloss and liner, named for light, love, and bloom.',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (currency ~ '^[A-Z]{3}$'),
  check (country_code ~ '^[A-Z]{2}$')
);

insert into public.store_settings (id) values (1);

-- Shipping zones keep the model ready for Saudi Arabia and the UAE.
-- Checkout currently prices the zone that matches store_settings.country_code.
create table public.shipping_zones (
  id uuid primary key default gen_random_uuid(),
  country_code text not null unique,
  name text not null,
  currency text not null,
  flat_rate numeric(12, 2) not null check (flat_rate >= 0),
  free_shipping_threshold numeric(12, 2) check (free_shipping_threshold is null or free_shipping_threshold >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (currency ~ '^[A-Z]{3}$'),
  check (country_code ~ '^[A-Z]{2}$')
);

insert into public.shipping_zones (country_code, name, currency, flat_rate, free_shipping_threshold)
values ('PK', 'Pakistan', 'PKR', 250, 3500);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  access_token text not null unique,
  customer_id uuid references public.customers (id),
  user_id uuid references auth.users (id) on delete set null,
  full_name text not null,
  phone text not null,
  email text,
  city text not null,
  address_line text not null,
  postal_code text,
  country_code text not null default 'PK',
  customer_notes text,
  internal_notes text,
  payment_method text not null check (payment_method in ('cod', 'bank_transfer')),
  payment_status text not null check (payment_status in ('unpaid', 'pending_verification', 'paid', 'refunded')),
  status text not null check (status in (
    'pending_confirmation', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'
  )),
  subtotal numeric(12, 2) not null check (subtotal >= 0),
  discount_amount numeric(12, 2) not null default 0 check (discount_amount >= 0),
  shipping_amount numeric(12, 2) not null default 0 check (shipping_amount >= 0),
  total numeric(12, 2) not null check (total >= 0),
  currency text not null,
  discount_code_id uuid references public.discount_codes (id),
  discount_code_snapshot text,
  tracking_number text,
  stock_deducted boolean not null default true,
  stock_restored boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (total = subtotal - discount_amount + shipping_amount)
);

create index orders_created_idx on public.orders (created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_phone_idx on public.orders (phone);
create index orders_customer_idx on public.orders (customer_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  product_id uuid references public.products (id) on delete set null,
  variant_id uuid references public.product_variants (id) on delete set null,
  product_name text not null,
  variant_name text not null,
  sku text not null,
  shade_hex text,
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  quantity int not null check (quantity > 0),
  line_total numeric(12, 2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

create index order_items_order_idx on public.order_items (order_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  from_status text,
  to_status text not null,
  note text,
  actor_id uuid,
  actor_email text,
  created_at timestamptz not null default now()
);

create index order_status_history_order_idx
  on public.order_status_history (order_id, created_at);

alter table public.inventory_movements
  add constraint inventory_movements_order_fk
  foreign key (order_id) references public.orders (id) on delete set null;

create table public.discount_redemptions (
  id uuid primary key default gen_random_uuid(),
  discount_code_id uuid not null references public.discount_codes (id),
  order_id uuid not null unique references public.orders (id),
  phone text not null,
  amount numeric(12, 2) not null check (amount >= 0),
  created_at timestamptz not null default now()
);

create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  created_at timestamptz not null default now()
);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text,
  phone text,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  customer_name text not null,
  rating int not null check (rating between 1 and 5),
  body text not null,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create index product_reviews_product_idx
  on public.product_reviews (product_id, is_published, created_at desc);

create view public.customer_summaries
with (security_invoker = true) as
select
  c.id,
  c.full_name,
  c.phone,
  c.email,
  c.city,
  c.created_at,
  count(o.id)::int as order_count,
  count(o.id) filter (where o.status not in ('cancelled'))::int as kept_order_count,
  coalesce(sum(o.total) filter (where o.status = 'delivered'), 0)::numeric(12, 2) as lifetime_spend,
  (count(o.id) filter (where o.status not in ('cancelled')) >= 2) as is_repeat
from public.customers c
left join public.orders o on o.customer_id = c.id
group by c.id;

-- ---------------------------------------------------------------------------
-- Updated-at triggers
-- ---------------------------------------------------------------------------

create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger categories_updated before update on public.categories
  for each row execute function public.set_updated_at();
create trigger products_updated before update on public.products
  for each row execute function public.set_updated_at();
create trigger variants_updated before update on public.product_variants
  for each row execute function public.set_updated_at();
create trigger inventory_updated before update on public.inventory
  for each row execute function public.set_updated_at();
create trigger carts_updated before update on public.carts
  for each row execute function public.set_updated_at();
create trigger cart_items_updated before update on public.cart_items
  for each row execute function public.set_updated_at();
create trigger customers_updated before update on public.customers
  for each row execute function public.set_updated_at();
create trigger discounts_updated before update on public.discount_codes
  for each row execute function public.set_updated_at();
create trigger settings_updated before update on public.store_settings
  for each row execute function public.set_updated_at();
create trigger zones_updated before update on public.shipping_zones
  for each row execute function public.set_updated_at();
create trigger orders_updated before update on public.orders
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Checkout. Prices, shipping, discounts and stock are resolved here.
-- The browser never supplies a price. p_commit false returns a quote.
-- p_commit true writes the order and deducts stock, or raises.
-- Free shipping is based on the pre-discount subtotal.
-- ---------------------------------------------------------------------------

create or replace function public.checkout_cart(
  p_cart_id uuid,
  p_payload jsonb,
  p_commit boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_settings public.store_settings%rowtype;
  v_zone public.shipping_zones%rowtype;
  v_currency text;
  v_flat numeric(12, 2);
  v_threshold numeric(12, 2);
  v_item record;
  v_lines jsonb := '[]'::jsonb;
  v_line_count int := 0;
  v_subtotal numeric(12, 2) := 0;
  v_unit numeric(12, 2);
  v_line_total numeric(12, 2);
  v_available int;
  v_purchasable boolean;
  v_compare numeric(12, 2);
  v_image text;
  v_blocked boolean := false;
  v_code text;
  v_discount public.discount_codes%rowtype;
  v_discount_amount numeric(12, 2) := 0;
  v_discount_error text;
  v_discount_id uuid;
  v_discount_snapshot text;
  v_phone_uses int;
  v_shipping numeric(12, 2) := 0;
  v_total numeric(12, 2) := 0;
  v_name text;
  v_phone text;
  v_email text;
  v_city text;
  v_address text;
  v_postal text;
  v_notes text;
  v_payment text;
  v_payment_status text;
  v_customer_id uuid;
  v_user_id uuid;
  v_order_id uuid;
  v_order_number text;
  v_token text;
  v_attempt int := 0;
  v_inserted int;
begin
  select * into v_settings from public.store_settings where id = 1;
  if not found then
    raise exception 'SETTINGS_MISSING';
  end if;

  select * into v_zone
  from public.shipping_zones
  where country_code = v_settings.country_code
    and is_active
  limit 1;

  if found then
    v_currency := v_zone.currency;
    v_flat := v_zone.flat_rate;
    v_threshold := coalesce(v_zone.free_shipping_threshold, 0);
  else
    v_currency := v_settings.currency;
    v_flat := v_settings.shipping_flat_rate;
    v_threshold := v_settings.free_shipping_threshold;
  end if;

  if p_cart_id is null or not exists (select 1 from public.carts where id = p_cart_id) then
    return jsonb_build_object(
      'ok', true,
      'empty', true,
      'currency', v_currency,
      'lines', '[]'::jsonb,
      'subtotal', 0,
      'discount_amount', 0,
      'shipping_amount', 0,
      'total', 0,
      'free_shipping_threshold', v_threshold,
      'amount_until_free_shipping', v_threshold,
      'cod_enabled', v_settings.cod_enabled,
      'bank_transfer_enabled', v_settings.bank_transfer_enabled,
      'bank_transfer_instructions', v_settings.bank_transfer_instructions,
      'country_code', v_settings.country_code
    );
  end if;

  if p_commit then
    perform 1 from public.carts where id = p_cart_id for update;
  end if;

  for v_item in
    select
      ci.id as item_id,
      ci.variant_id,
      ci.quantity,
      v.id as live_variant_id,
      v.sku,
      v.name as variant_name,
      v.shade_hex,
      v.price,
      v.sale_price,
      v.is_active,
      p.id as product_id,
      p.slug as product_slug,
      p.name as product_name,
      p.is_published,
      p.is_archived,
      i.quantity as stock_quantity
    from public.cart_items ci
    left join public.product_variants v on v.id = ci.variant_id
    left join public.products p on p.id = v.product_id
    left join public.inventory i on i.variant_id = v.id
    where ci.cart_id = p_cart_id
    order by ci.created_at
  loop
    v_line_count := v_line_count + 1;
    v_available := coalesce(v_item.stock_quantity, 0);
    v_purchasable := v_item.live_variant_id is not null
      and coalesce(v_item.is_active, false)
      and coalesce(v_item.is_published, false)
      and not coalesce(v_item.is_archived, true)
      and v_item.quantity between 1 and 10
      and v_available >= v_item.quantity;

    if v_item.live_variant_id is null then
      v_unit := 0;
      v_compare := null;
      v_line_total := 0;
    else
      v_unit := public.variant_unit_price(v_item.price, v_item.sale_price);
      v_compare := case when v_unit < v_item.price then v_item.price else null end;
      v_line_total := round(v_unit * v_item.quantity, 2);
    end if;

    if not v_purchasable then
      v_blocked := true;
      v_line_total := 0;
    else
      v_subtotal := v_subtotal + v_line_total;
    end if;

    select pi.storage_path into v_image
    from public.product_images pi
    where pi.product_id = v_item.product_id
    order by pi.is_primary desc, pi.sort_order, pi.created_at
    limit 1;

    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'item_id', v_item.item_id,
      'variant_id', v_item.variant_id,
      'product_id', v_item.product_id,
      'product_slug', v_item.product_slug,
      'product_name', coalesce(v_item.product_name, 'Unavailable shade'),
      'variant_name', coalesce(v_item.variant_name, 'Unavailable'),
      'shade_hex', v_item.shade_hex,
      'sku', v_item.sku,
      'unit_price', v_unit,
      'compare_at_price', v_compare,
      'quantity', v_item.quantity,
      'line_total', case when v_purchasable then v_line_total else 0 end,
      'available_quantity', v_available,
      'purchasable', v_purchasable,
      'image_path', v_image
    ));
  end loop;

  if v_line_count > 20 then
    raise exception 'CART_TOO_LARGE';
  end if;

  v_code := upper(trim(coalesce(p_payload ->> 'discount_code', '')));
  if v_code = '' then
    select upper(trim(coalesce(discount_code, ''))) into v_code from public.carts where id = p_cart_id;
  end if;

  if v_code is not null and v_code <> '' then
    if p_commit then
      select * into v_discount from public.discount_codes where upper(code) = v_code for update;
    else
      select * into v_discount from public.discount_codes where upper(code) = v_code;
    end if;

    if not found or not v_discount.is_active then
      v_discount_error := 'This code is not valid.';
    elsif v_discount.starts_at is not null and v_discount.starts_at > now() then
      v_discount_error := 'This code is not active yet.';
    elsif v_discount.expires_at is not null and v_discount.expires_at <= now() then
      v_discount_error := 'This code has expired.';
    elsif v_discount.usage_limit is not null and v_discount.used_count >= v_discount.usage_limit then
      v_discount_error := 'This code has reached its usage limit.';
    elsif v_discount.min_order_value is not null and v_subtotal < v_discount.min_order_value then
      v_discount_error := 'This code needs a higher subtotal.';
    else
      v_phone := nullif(trim(coalesce(p_payload ->> 'phone', '')), '');
      if v_discount.per_customer_limit is not null and v_phone is not null then
        select count(*) into v_phone_uses
        from public.discount_redemptions
        where discount_code_id = v_discount.id
          and phone = v_phone;
        if v_phone_uses >= v_discount.per_customer_limit then
          v_discount_error := 'This code has already been used on this phone number.';
        end if;
      end if;

      if v_discount_error is null then
        if v_discount.discount_type = 'percentage' then
          v_discount_amount := round(v_subtotal * v_discount.value / 100, 2);
        else
          v_discount_amount := least(v_discount.value, v_subtotal);
        end if;
        v_discount_id := v_discount.id;
        v_discount_snapshot := v_discount.code;
      end if;
    end if;
  end if;

  if v_subtotal >= v_threshold and v_threshold > 0 then
    v_shipping := 0;
  else
    v_shipping := v_flat;
  end if;

  if v_subtotal = 0 then
    v_shipping := 0;
    v_discount_amount := 0;
  end if;

  v_total := v_subtotal - v_discount_amount + v_shipping;

  if not p_commit then
    return jsonb_build_object(
      'ok', true,
      'empty', v_line_count = 0,
      'blocked', v_blocked,
      'currency', v_currency,
      'lines', v_lines,
      'subtotal', v_subtotal,
      'discount_amount', v_discount_amount,
      'discount_code', v_discount_snapshot,
      'discount_error', v_discount_error,
      'shipping_amount', v_shipping,
      'free_shipping_threshold', v_threshold,
      'amount_until_free_shipping', greatest(0, v_threshold - v_subtotal),
      'total', v_total,
      'cod_enabled', v_settings.cod_enabled,
      'bank_transfer_enabled', v_settings.bank_transfer_enabled,
      'bank_transfer_instructions', v_settings.bank_transfer_instructions,
      'country_code', v_settings.country_code
    );
  end if;

  if v_line_count = 0 then
    raise exception 'CART_EMPTY';
  end if;
  if v_blocked then
    raise exception 'VARIANT_UNAVAILABLE';
  end if;
  if v_discount_error is not null then
    raise exception 'DISCOUNT_INVALID';
  end if;

  v_name := trim(coalesce(p_payload ->> 'full_name', ''));
  v_phone := trim(coalesce(p_payload ->> 'phone', ''));
  v_email := nullif(trim(coalesce(p_payload ->> 'email', '')), '');
  v_city := trim(coalesce(p_payload ->> 'city', ''));
  v_address := trim(coalesce(p_payload ->> 'address', ''));
  v_postal := nullif(trim(coalesce(p_payload ->> 'postal_code', '')), '');
  v_notes := nullif(trim(coalesce(p_payload ->> 'notes', '')), '');
  v_payment := trim(coalesce(p_payload ->> 'payment_method', ''));

  if char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'INVALID_CUSTOMER';
  end if;
  if v_phone !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'INVALID_PHONE';
  end if;
  if v_email is not null and (char_length(v_email) > 200 or position('@' in v_email) < 2) then
    raise exception 'INVALID_CUSTOMER';
  end if;
  if char_length(v_city) < 2 or char_length(v_city) > 80 then
    raise exception 'INVALID_CUSTOMER';
  end if;
  if char_length(v_address) < 8 or char_length(v_address) > 300 then
    raise exception 'INVALID_CUSTOMER';
  end if;
  if v_postal is not null and char_length(v_postal) > 20 then
    raise exception 'INVALID_CUSTOMER';
  end if;
  if v_notes is not null and char_length(v_notes) > 500 then
    raise exception 'INVALID_CUSTOMER';
  end if;
  if v_payment = 'cod' and not v_settings.cod_enabled then
    raise exception 'PAYMENT_UNAVAILABLE';
  elsif v_payment = 'bank_transfer' and not v_settings.bank_transfer_enabled then
    raise exception 'PAYMENT_UNAVAILABLE';
  elsif v_payment not in ('cod', 'bank_transfer') then
    raise exception 'PAYMENT_UNAVAILABLE';
  end if;

  if v_discount.per_customer_limit is not null and v_discount_id is not null then
    select count(*) into v_phone_uses
    from public.discount_redemptions
    where discount_code_id = v_discount_id
      and phone = v_phone;
    if v_phone_uses >= v_discount.per_customer_limit then
      raise exception 'DISCOUNT_INVALID';
    end if;
  end if;

  v_payment_status := case
    when v_payment = 'bank_transfer' then 'pending_verification'
    else 'unpaid'
  end;

  v_user_id := nullif(p_payload ->> 'user_id', '')::uuid;
  if v_user_id is not null and exists (
    select 1 from public.customers where user_id = v_user_id and phone <> v_phone
  ) then
    v_user_id := null;
  end if;

  insert into public.customers (phone, email, full_name, city, user_id)
  values (v_phone, v_email, v_name, v_city, v_user_id)
  on conflict (phone) do update
    set email = coalesce(excluded.email, public.customers.email),
        full_name = excluded.full_name,
        city = excluded.city,
        user_id = coalesce(public.customers.user_id, excluded.user_id),
        updated_at = now()
  returning id into v_customer_id;

  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

  loop
    v_attempt := v_attempt + 1;
    v_order_number := 'LMAR-' || to_char(now() at time zone v_settings.timezone, 'YYMMDD')
      || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    begin
      insert into public.orders (
        order_number, access_token, customer_id, user_id, full_name, phone, email,
        city, address_line, postal_code, country_code, customer_notes,
        payment_method, payment_status, status, subtotal, discount_amount,
        shipping_amount, total, currency, discount_code_id, discount_code_snapshot,
        stock_deducted, stock_restored
      ) values (
        v_order_number, v_token, v_customer_id, v_user_id, v_name, v_phone, v_email,
        v_city, v_address, v_postal, v_settings.country_code, v_notes,
        v_payment, v_payment_status, 'pending_confirmation', v_subtotal, v_discount_amount,
        v_shipping, v_total, v_currency, v_discount_id, v_discount_snapshot,
        true, false
      )
      returning id into v_order_id;
      exit;
    exception
      when unique_violation then
        if v_attempt >= 5 then
          raise exception 'ORDER_NUMBER_FAILED';
        end if;
    end;
  end loop;

  insert into public.order_items (
    order_id, product_id, variant_id, product_name, variant_name, sku, shade_hex,
    unit_price, quantity, line_total
  )
  select
    v_order_id,
    (line ->> 'product_id')::uuid,
    (line ->> 'variant_id')::uuid,
    line ->> 'product_name',
    line ->> 'variant_name',
    line ->> 'sku',
    line ->> 'shade_hex',
    (line ->> 'unit_price')::numeric,
    (line ->> 'quantity')::int,
    (line ->> 'line_total')::numeric
  from jsonb_array_elements(v_lines) as line;

  for v_item in
    select
      (line ->> 'variant_id')::uuid as variant_id,
      (line ->> 'product_id')::uuid as product_id,
      (line ->> 'quantity')::int as quantity
    from jsonb_array_elements(v_lines) as line
  loop
    update public.inventory
    set quantity = quantity - v_item.quantity
    where variant_id = v_item.variant_id
      and quantity >= v_item.quantity
    returning quantity into v_available;

    get diagnostics v_inserted = row_count;
    if v_inserted <> 1 then
      raise exception 'STOCK_UNAVAILABLE';
    end if;

    insert into public.inventory_movements (
      variant_id, quantity_delta, quantity_after, reason, order_id, note
    ) values (
      v_item.variant_id, -v_item.quantity, v_available, 'order_placed', v_order_id, v_order_number
    );

    update public.products
    set units_sold = units_sold + v_item.quantity
    where id = v_item.product_id;
  end loop;

  insert into public.order_status_history (order_id, from_status, to_status, note)
  values (v_order_id, null, 'pending_confirmation', 'Order placed');

  if v_discount_id is not null then
    insert into public.discount_redemptions (discount_code_id, order_id, phone, amount)
    values (v_discount_id, v_order_id, v_phone, v_discount_amount);
    update public.discount_codes
    set used_count = used_count + 1
    where id = v_discount_id;
  end if;

  delete from public.cart_items where cart_id = p_cart_id;
  update public.carts set discount_code = null where id = p_cart_id;

  return jsonb_build_object(
    'ok', true,
    'order_number', v_order_number,
    'access_token', v_token,
    'total', v_total,
    'currency', v_currency,
    'payment_method', v_payment
  );
end;
$$;

create or replace function public.transition_order_status(
  p_order_id uuid,
  p_to_status text,
  p_note text default null,
  p_tracking text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_item record;
  v_after int;
  v_email text;
  v_note text;
begin
  if not public.is_admin() then
    raise exception 'NOT_AUTHORIZED';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;
  if v_order.status = p_to_status then
    raise exception 'ALREADY_IN_STATUS';
  end if;
  if not public.can_transition(v_order.status, p_to_status) then
    raise exception 'INVALID_TRANSITION';
  end if;

  v_note := nullif(trim(coalesce(p_note, '')), '');
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'INVALID_NOTE';
  end if;

  if p_to_status in ('cancelled', 'returned') and v_order.stock_deducted and not v_order.stock_restored then
    for v_item in
      select variant_id, product_id, quantity
      from public.order_items
      where order_id = v_order.id
        and variant_id is not null
    loop
      update public.inventory
      set quantity = quantity + v_item.quantity
      where variant_id = v_item.variant_id
      returning quantity into v_after;

      if found then
        insert into public.inventory_movements (
          variant_id, quantity_delta, quantity_after, reason, order_id, note, actor_id, actor_email
        ) values (
          v_item.variant_id,
          v_item.quantity,
          v_after,
          case when p_to_status = 'cancelled' then 'order_cancelled' else 'order_returned' end,
          v_order.id,
          v_order.order_number,
          auth.uid(),
          (select email from auth.users where id = auth.uid())
        );
      end if;

      if v_item.product_id is not null then
        update public.products
        set units_sold = greatest(0, units_sold - v_item.quantity)
        where id = v_item.product_id;
      end if;
    end loop;
    v_order.stock_restored := true;
  end if;

  if p_to_status = 'delivered' and v_order.payment_method = 'cod' and v_order.payment_status = 'unpaid' then
    v_order.payment_status := 'paid';
  end if;

  if p_to_status = 'shipped' and nullif(trim(coalesce(p_tracking, '')), '') is not null then
    v_order.tracking_number := trim(p_tracking);
  end if;

  select email into v_email from auth.users where id = auth.uid();

  update public.orders
  set status = p_to_status,
      payment_status = v_order.payment_status,
      tracking_number = v_order.tracking_number,
      stock_restored = v_order.stock_restored
  where id = v_order.id;

  insert into public.order_status_history (
    order_id, from_status, to_status, note, actor_id, actor_email
  ) values (
    v_order.id, v_order.status, p_to_status, v_note, auth.uid(), v_email
  );
end;
$$;

create or replace function public.admin_update_order(
  p_order_id uuid,
  p_internal_notes text,
  p_tracking text,
  p_payment_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_notes text;
  v_tracking text;
begin
  if not public.is_admin() then
    raise exception 'NOT_AUTHORIZED';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;

  v_notes := nullif(trim(coalesce(p_internal_notes, '')), '');
  v_tracking := nullif(trim(coalesce(p_tracking, '')), '');
  if v_notes is not null and char_length(v_notes) > 2000 then
    raise exception 'INVALID_NOTE';
  end if;
  if v_tracking is not null and char_length(v_tracking) > 80 then
    raise exception 'INVALID_NOTE';
  end if;
  if p_payment_status is not null and p_payment_status not in ('unpaid', 'pending_verification', 'paid', 'refunded') then
    raise exception 'INVALID_PAYMENT_STATUS';
  end if;
  if p_payment_status = 'paid' and v_order.status = 'cancelled' then
    raise exception 'INVALID_PAYMENT_STATUS';
  end if;

  update public.orders
  set internal_notes = v_notes,
      tracking_number = v_tracking,
      payment_status = coalesce(p_payment_status, payment_status)
  where id = p_order_id;

  insert into public.order_status_history (
    order_id, from_status, to_status, note, actor_id, actor_email
  ) values (
    p_order_id,
    v_order.status,
    v_order.status,
    'Order details updated',
    auth.uid(),
    (select email from auth.users where id = auth.uid())
  );
end;
$$;

create or replace function public.admin_adjust_inventory(
  p_variant_id uuid,
  p_delta int,
  p_note text
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_after int;
  v_note text;
begin
  if not public.is_admin() then
    raise exception 'NOT_AUTHORIZED';
  end if;
  if p_delta = 0 then
    raise exception 'INVALID_ADJUSTMENT';
  end if;
  v_note := nullif(trim(coalesce(p_note, '')), '');
  if v_note is null or char_length(v_note) > 300 then
    raise exception 'INVALID_NOTE';
  end if;

  update public.inventory
  set quantity = quantity + p_delta
  where variant_id = p_variant_id
    and quantity + p_delta >= 0
  returning quantity into v_after;

  if not found then
    raise exception 'STOCK_UNAVAILABLE';
  end if;

  insert into public.inventory_movements (
    variant_id, quantity_delta, quantity_after, reason, note, actor_id, actor_email
  ) values (
    p_variant_id,
    p_delta,
    v_after,
    'adjustment',
    v_note,
    auth.uid(),
    (select email from auth.users where id = auth.uid())
  );

  return v_after;
end;
$$;

create or replace function public.admin_save_product(p_payload jsonb)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_category uuid;
  v_name text;
  v_slug text;
  v_row record;
  v_variant jsonb;
  v_variant_id uuid;
  v_price numeric(12, 2);
  v_sale numeric(12, 2);
  v_qty int;
  v_existing int;
  v_keep uuid[] := '{}';
  v_old uuid;
  v_has_history boolean;
begin
  if not public.is_admin() then
    raise exception 'NOT_AUTHORIZED';
  end if;

  v_category := nullif(p_payload ->> 'category_id', '')::uuid;
  v_name := trim(coalesce(p_payload ->> 'name', ''));
  v_slug := trim(coalesce(p_payload ->> 'slug', ''));
  v_id := nullif(p_payload ->> 'id', '')::uuid;

  if v_category is null or not exists (select 1 from public.categories where id = v_category) then
    raise exception 'CATEGORY_REQUIRED';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 120 then
    raise exception 'INVALID_PRODUCT';
  end if;
  if v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' or char_length(v_slug) > 80 then
    raise exception 'INVALID_SLUG';
  end if;
  if jsonb_typeof(p_payload -> 'variants') <> 'array' or jsonb_array_length(p_payload -> 'variants') < 1 then
    raise exception 'VARIANT_REQUIRED';
  end if;
  if jsonb_array_length(p_payload -> 'variants') > 30 then
    raise exception 'VARIANT_REQUIRED';
  end if;

  if v_id is null then
    insert into public.products (
      category_id, slug, name, description, ingredients, is_published, is_archived,
      is_featured, is_best_seller, is_sample
    ) values (
      v_category,
      v_slug,
      v_name,
      nullif(trim(coalesce(p_payload ->> 'description', '')), ''),
      nullif(trim(coalesce(p_payload ->> 'ingredients', '')), ''),
      coalesce((p_payload ->> 'is_published')::boolean, false),
      coalesce((p_payload ->> 'is_archived')::boolean, false),
      coalesce((p_payload ->> 'is_featured')::boolean, false),
      coalesce((p_payload ->> 'is_best_seller')::boolean, false),
      coalesce((p_payload ->> 'is_sample')::boolean, false)
    )
    returning id into v_id;
  else
    update public.products
    set category_id = v_category,
        slug = v_slug,
        name = v_name,
        description = nullif(trim(coalesce(p_payload ->> 'description', '')), ''),
        ingredients = nullif(trim(coalesce(p_payload ->> 'ingredients', '')), ''),
        is_published = coalesce((p_payload ->> 'is_published')::boolean, false),
        is_archived = coalesce((p_payload ->> 'is_archived')::boolean, false),
        is_featured = coalesce((p_payload ->> 'is_featured')::boolean, false),
        is_best_seller = coalesce((p_payload ->> 'is_best_seller')::boolean, false),
        is_sample = coalesce((p_payload ->> 'is_sample')::boolean, false)
    where id = v_id;
    if not found then
      raise exception 'PRODUCT_NOT_FOUND';
    end if;
  end if;

  for v_row in
    select value from jsonb_array_elements(p_payload -> 'variants')
  loop
    v_variant := v_row.value;
    if coalesce(v_variant ->> 'shade_hex', '') !~ '^#[0-9A-Fa-f]{6}$' then
      raise exception 'INVALID_SHADE';
    end if;
    if char_length(trim(coalesce(v_variant ->> 'name', ''))) < 2
      or char_length(trim(coalesce(v_variant ->> 'sku', ''))) < 2 then
      raise exception 'INVALID_VARIANT';
    end if;
    v_price := round((v_variant ->> 'price')::numeric, 2);
    if v_price is null or v_price <= 0 then
      raise exception 'INVALID_PRICE';
    end if;
    if nullif(v_variant ->> 'sale_price', '') is null then
      v_sale := null;
    else
      v_sale := round((v_variant ->> 'sale_price')::numeric, 2);
      if v_sale <= 0 or v_sale >= v_price then
        raise exception 'INVALID_SALE_PRICE';
      end if;
    end if;
    v_qty := coalesce((v_variant ->> 'quantity')::int, 0);
    if v_qty < 0 then
      raise exception 'STOCK_UNAVAILABLE';
    end if;

    v_variant_id := nullif(v_variant ->> 'id', '')::uuid;
    if v_variant_id is null then
      insert into public.product_variants (
        product_id, sku, name, shade_hex, price, sale_price, is_active, sort_order
      ) values (
        v_id,
        upper(trim(v_variant ->> 'sku')),
        trim(v_variant ->> 'name'),
        upper(v_variant ->> 'shade_hex'),
        v_price,
        v_sale,
        coalesce((v_variant ->> 'is_active')::boolean, true),
        coalesce((v_variant ->> 'sort_order')::int, 0)
      )
      returning id into v_variant_id;

      insert into public.inventory (variant_id, quantity) values (v_variant_id, v_qty);
      if v_qty > 0 then
        insert into public.inventory_movements (
          variant_id, quantity_delta, quantity_after, reason, note, actor_id, actor_email
        ) values (
          v_variant_id, v_qty, v_qty, 'opening_stock', 'Opening stock',
          auth.uid(), (select email from auth.users where id = auth.uid())
        );
      end if;
    else
      update public.product_variants
      set sku = upper(trim(v_variant ->> 'sku')),
          name = trim(v_variant ->> 'name'),
          shade_hex = upper(v_variant ->> 'shade_hex'),
          price = v_price,
          sale_price = v_sale,
          is_active = coalesce((v_variant ->> 'is_active')::boolean, true),
          sort_order = coalesce((v_variant ->> 'sort_order')::int, 0)
      where id = v_variant_id
        and product_id = v_id;
      if not found then
        raise exception 'INVALID_VARIANT';
      end if;

      select quantity into v_existing
      from public.inventory
      where variant_id = v_variant_id
      for update;

      if not found then
        insert into public.inventory (variant_id, quantity) values (v_variant_id, v_qty);
        v_existing := 0;
      end if;

      if v_qty <> v_existing then
        update public.inventory set quantity = v_qty where variant_id = v_variant_id;
        insert into public.inventory_movements (
          variant_id, quantity_delta, quantity_after, reason, note, actor_id, actor_email
        ) values (
          v_variant_id, v_qty - v_existing, v_qty, 'adjustment', 'Updated from product editor',
          auth.uid(), (select email from auth.users where id = auth.uid())
        );
      end if;
    end if;

    v_keep := array_append(v_keep, v_variant_id);
  end loop;

  for v_old in
    select id from public.product_variants
    where product_id = v_id
      and id <> all (v_keep)
  loop
    select exists (
      select 1 from public.inventory_movements where variant_id = v_old
      union all
      select 1 from public.order_items where variant_id = v_old
      union all
      select 1 from public.cart_items where variant_id = v_old
    ) into v_has_history;

    if v_has_history then
      update public.product_variants set is_active = false where id = v_old;
    else
      delete from public.product_variants where id = v_old;
    end if;
  end loop;

  perform public.refresh_product_listing(v_id);
  return v_id;
exception
  when unique_violation then
    if sqlerrm ilike '%slug%' or sqlerrm ilike '%products_slug%' then
      raise exception 'SLUG_TAKEN';
    end if;
    raise exception 'SKU_TAKEN';
end;
$$;

create or replace function public.admin_analytics(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_tz text;
  v_start timestamptz;
  v_end timestamptz;
  v_prev_start timestamptz;
  v_prev_end timestamptz;
  v_days int;
  v_threshold int;
begin
  if not public.is_admin() then
    raise exception 'NOT_AUTHORIZED';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'INVALID_RANGE';
  end if;
  v_days := (p_to - p_from) + 1;
  if v_days > 366 then
    raise exception 'INVALID_RANGE';
  end if;

  select coalesce(timezone, 'Asia/Karachi'), low_stock_threshold
  into v_tz, v_threshold
  from public.store_settings
  where id = 1;

  v_start := p_from::timestamp at time zone v_tz;
  v_end := (p_to + 1)::timestamp at time zone v_tz;
  v_prev_end := v_start;
  v_prev_start := (p_from - v_days)::timestamp at time zone v_tz;

  return jsonb_build_object(
    'from', p_from,
    'to', p_to,
    'timezone', v_tz,
    'revenue', coalesce((
      select sum(o.total)
      from public.orders o
      where o.status = 'delivered'
        and coalesce((
          select min(h.created_at) from public.order_status_history h
          where h.order_id = o.id and h.to_status = 'delivered'
        ), o.updated_at) >= v_start
        and coalesce((
          select min(h.created_at) from public.order_status_history h
          where h.order_id = o.id and h.to_status = 'delivered'
        ), o.updated_at) < v_end
    ), 0),
    'previous_revenue', coalesce((
      select sum(o.total)
      from public.orders o
      where o.status = 'delivered'
        and coalesce((
          select min(h.created_at) from public.order_status_history h
          where h.order_id = o.id and h.to_status = 'delivered'
        ), o.updated_at) >= v_prev_start
        and coalesce((
          select min(h.created_at) from public.order_status_history h
          where h.order_id = o.id and h.to_status = 'delivered'
        ), o.updated_at) < v_prev_end
    ), 0),
    'delivered_orders', (
      select count(*) from public.orders o
      where o.status = 'delivered'
        and coalesce((
          select min(h.created_at) from public.order_status_history h
          where h.order_id = o.id and h.to_status = 'delivered'
        ), o.updated_at) >= v_start
        and coalesce((
          select min(h.created_at) from public.order_status_history h
          where h.order_id = o.id and h.to_status = 'delivered'
        ), o.updated_at) < v_end
    ),
    'previous_delivered_orders', (
      select count(*) from public.orders o
      where o.status = 'delivered'
        and coalesce((
          select min(h.created_at) from public.order_status_history h
          where h.order_id = o.id and h.to_status = 'delivered'
        ), o.updated_at) >= v_prev_start
        and coalesce((
          select min(h.created_at) from public.order_status_history h
          where h.order_id = o.id and h.to_status = 'delivered'
        ), o.updated_at) < v_prev_end
    ),
    'orders_placed', (
      select count(*) from public.orders o
      where o.created_at >= v_start and o.created_at < v_end
    ),
    'previous_orders_placed', (
      select count(*) from public.orders o
      where o.created_at >= v_prev_start and o.created_at < v_prev_end
    ),
    'pending_confirmation', (
      select count(*) from public.orders o
      where o.status = 'pending_confirmation'
        and o.created_at >= v_start and o.created_at < v_end
    ),
    'pending_confirmation_open', (
      select count(*) from public.orders where status = 'pending_confirmation'
    ),
    'confirmed', (
      select count(*) from public.orders
      where status = 'confirmed' and created_at >= v_start and created_at < v_end
    ),
    'processing', (
      select count(*) from public.orders
      where status = 'processing' and created_at >= v_start and created_at < v_end
    ),
    'shipped', (
      select count(*) from public.orders
      where status = 'shipped' and created_at >= v_start and created_at < v_end
    ),
    'delivered', (
      select count(*) from public.orders
      where status = 'delivered' and created_at >= v_start and created_at < v_end
    ),
    'cancelled', (
      select count(*) from public.orders
      where status = 'cancelled' and created_at >= v_start and created_at < v_end
    ),
    'returned', (
      select count(*) from public.orders
      where status = 'returned' and created_at >= v_start and created_at < v_end
    ),
    'product_count', (select count(*) from public.products where not is_archived),
    'low_stock_count', (
      select count(*)
      from public.inventory i
      join public.product_variants v on v.id = i.variant_id
      join public.products p on p.id = v.product_id
      where v.is_active
        and not p.is_archived
        and i.quantity <= v_threshold
    ),
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object(
        'date', day::date,
        'revenue', coalesce((
          select sum(o.total)
          from public.orders o
          where o.status = 'delivered'
            and coalesce((
              select min(h.created_at) from public.order_status_history h
              where h.order_id = o.id and h.to_status = 'delivered'
            ), o.updated_at) >= (day::timestamp at time zone v_tz)
            and coalesce((
              select min(h.created_at) from public.order_status_history h
              where h.order_id = o.id and h.to_status = 'delivered'
            ), o.updated_at) < ((day::date + 1)::timestamp at time zone v_tz)
        ), 0),
        'orders', (
          select count(*) from public.orders o
          where o.created_at >= (day::timestamp at time zone v_tz)
            and o.created_at < ((day::date + 1)::timestamp at time zone v_tz)
        )
      ) order by day)
      from generate_series(p_from, p_to, interval '1 day') as day
    ), '[]'::jsonb),
    'monthly', coalesce((
      select jsonb_agg(jsonb_build_object('month', month, 'revenue', revenue) order by month)
      from (
        select to_char(date_trunc('month', delivered_at at time zone v_tz), 'YYYY-MM') as month,
               sum(total) as revenue
        from (
          select o.total,
            coalesce((
              select min(h.created_at) from public.order_status_history h
              where h.order_id = o.id and h.to_status = 'delivered'
            ), o.updated_at) as delivered_at
          from public.orders o
          where o.status = 'delivered'
        ) delivered_orders
        where delivered_at >= v_start and delivered_at < v_end
        group by 1
      ) months
    ), '[]'::jsonb),
    'best_sellers', coalesce((
      select jsonb_agg(jsonb_build_object('name', name, 'units', units, 'revenue', revenue) order by units desc)
      from (
        select oi.product_name as name,
               sum(oi.quantity)::int as units,
               sum(oi.line_total) as revenue
        from public.order_items oi
        join public.orders o on o.id = oi.order_id
        where o.status in ('confirmed', 'processing', 'shipped', 'delivered')
          and o.created_at >= v_start and o.created_at < v_end
        group by oi.product_name
        order by units desc
        limit 8
      ) s
    ), '[]'::jsonb),
    'category_revenue', coalesce((
      select jsonb_agg(jsonb_build_object('category', category, 'revenue', revenue) order by revenue desc)
      from (
        select coalesce(c.name, 'Uncategorised') as category, sum(oi.line_total) as revenue
        from public.order_items oi
        join public.orders o on o.id = oi.order_id
        left join public.products p on p.id = oi.product_id
        left join public.categories c on c.id = p.category_id
        where o.status = 'delivered'
          and coalesce((
            select min(h.created_at) from public.order_status_history h
            where h.order_id = o.id and h.to_status = 'delivered'
          ), o.updated_at) >= v_start
          and coalesce((
            select min(h.created_at) from public.order_status_history h
            where h.order_id = o.id and h.to_status = 'delivered'
          ), o.updated_at) < v_end
        group by 1
      ) cats
    ), '[]'::jsonb),
    'status_distribution', coalesce((
      select jsonb_agg(jsonb_build_object('status', status, 'count', count) order by count desc)
      from (
        select status, count(*)::int as count
        from public.orders
        where created_at >= v_start and created_at < v_end
        group by status
      ) statuses
    ), '[]'::jsonb),
    'top_shades', coalesce((
      select jsonb_agg(jsonb_build_object('shade', shade, 'product', product, 'units', units) order by units desc)
      from (
        select oi.variant_name as shade,
               oi.product_name as product,
               sum(oi.quantity)::int as units
        from public.order_items oi
        join public.orders o on o.id = oi.order_id
        where o.status in ('confirmed', 'processing', 'shipped', 'delivered')
          and o.created_at >= v_start and o.created_at < v_end
        group by oi.variant_name, oi.product_name
        order by units desc
        limit 8
      ) s
    ), '[]'::jsonb),
    'new_customers', (
      select count(*)
      from (
        select phone, min(created_at) as first_order
        from public.orders
        where status <> 'cancelled'
        group by phone
      ) people
      where first_order >= v_start and first_order < v_end
    ),
    'repeat_customers', (
      select count(distinct o.phone)
      from public.orders o
      where o.status <> 'cancelled'
        and o.created_at >= v_start and o.created_at < v_end
        and exists (
          select 1 from public.orders earlier
          where earlier.phone = o.phone
            and earlier.status <> 'cancelled'
            and earlier.created_at < v_start
        )
    )
  );
end;
$$;

create or replace function public.track_order(p_order_number text, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_tz text;
begin
  select timezone into v_tz from public.store_settings where id = 1;
  select * into v_order
  from public.orders
  where order_number = upper(trim(p_order_number))
    and phone = trim(p_phone);

  if not found then
    return jsonb_build_object('ok', false);
  end if;

  return jsonb_build_object(
    'ok', true,
    'order_number', v_order.order_number,
    'status', v_order.status,
    'payment_method', v_order.payment_method,
    'payment_status', v_order.payment_status,
    'tracking_number', v_order.tracking_number,
    'currency', v_order.currency,
    'total', v_order.total,
    'created_at', v_order.created_at,
    'timezone', coalesce(v_tz, 'Asia/Karachi'),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'product_name', product_name,
        'variant_name', variant_name,
        'quantity', quantity,
        'shade_hex', shade_hex
      ) order by created_at)
      from public.order_items
      where order_id = v_order.id
    ), '[]'::jsonb),
    'timeline', coalesce((
      select jsonb_agg(jsonb_build_object(
        'to_status', to_status,
        'created_at', created_at
      ) order by created_at)
      from public.order_status_history
      where order_id = v_order.id
        and (from_status is distinct from to_status)
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.cleanup_stale_carts()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  delete from public.carts where updated_at < now() - interval '60 days';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_variants enable row level security;
alter table public.inventory enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.carts enable row level security;
alter table public.cart_items enable row level security;
alter table public.customers enable row level security;
alter table public.discount_codes enable row level security;
alter table public.discount_redemptions enable row level security;
alter table public.store_settings enable row level security;
alter table public.shipping_zones enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.contact_messages enable row level security;
alter table public.product_reviews enable row level security;

create policy profiles_self_select on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

create policy profiles_self_update on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

create policy roles_read on public.user_roles
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy categories_public_read on public.categories
  for select to anon, authenticated
  using (is_published or public.is_admin());

create policy categories_admin_write on public.categories
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy products_public_read on public.products
  for select to anon, authenticated
  using ((is_published and not is_archived) or public.is_admin());

create policy products_admin_write on public.products
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy images_public_read on public.product_images
  for select to anon, authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.products p
      where p.id = product_id and p.is_published and not p.is_archived
    )
  );

create policy images_admin_write on public.product_images
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy variants_public_read on public.product_variants
  for select to anon, authenticated
  using (
    public.is_admin()
    or (
      is_active and exists (
        select 1 from public.products p
        where p.id = product_id and p.is_published and not p.is_archived
      )
    )
  );

create policy variants_admin_write on public.product_variants
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy inventory_public_read on public.inventory
  for select to anon, authenticated
  using (
    public.is_admin()
    or exists (
      select 1
      from public.product_variants v
      join public.products p on p.id = v.product_id
      where v.id = inventory.variant_id
        and v.is_active
        and p.is_published
        and not p.is_archived
    )
  );

create policy inventory_admin_write on public.inventory
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy movements_admin on public.inventory_movements
  for select to authenticated
  using (public.is_admin());

create policy customers_admin on public.customers
  for select to authenticated
  using (public.is_admin());

create policy customers_admin_update on public.customers
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy discounts_admin on public.discount_codes
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy redemptions_admin on public.discount_redemptions
  for select to authenticated
  using (public.is_admin());

create policy settings_public_read on public.store_settings
  for select to anon, authenticated
  using (true);

create policy settings_admin_update on public.store_settings
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy zones_admin on public.shipping_zones
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy orders_admin_select on public.orders
  for select to authenticated
  using (public.is_admin() or user_id = auth.uid());

create policy order_items_admin_select on public.order_items
  for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (public.is_admin() or o.user_id = auth.uid())
    )
  );

create policy history_admin_select on public.order_status_history
  for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (public.is_admin() or o.user_id = auth.uid())
    )
  );

create policy newsletter_admin on public.newsletter_subscribers
  for select to authenticated
  using (public.is_admin());

create policy messages_admin_select on public.contact_messages
  for select to authenticated
  using (public.is_admin());

create policy messages_admin_update on public.contact_messages
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy reviews_public_read on public.product_reviews
  for select to anon, authenticated
  using (is_published or public.is_admin());

create policy reviews_admin_write on public.product_reviews
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Carts stay closed to the browser roles. Service role bypasses RLS.
revoke all on public.carts from anon, authenticated;
revoke all on public.cart_items from anon, authenticated;

grant select on public.categories, public.products, public.product_images,
  public.product_variants, public.inventory, public.product_reviews, public.store_settings
  to anon, authenticated;

grant select, insert, update, delete on public.categories, public.products,
  public.product_images, public.product_variants, public.inventory, public.discount_codes,
  public.product_reviews, public.shipping_zones
  to authenticated;

grant update on public.store_settings, public.profiles, public.contact_messages, public.customers
  to authenticated;

grant select on public.profiles, public.user_roles, public.inventory_movements, public.customers,
  public.discount_codes, public.discount_redemptions, public.shipping_zones, public.orders,
  public.order_items, public.order_status_history, public.newsletter_subscribers,
  public.contact_messages, public.product_reviews
  to authenticated;

revoke all on table public.customer_summaries from public, anon;
grant select on public.customer_summaries to authenticated;
grant all on all tables in schema public to service_role;

revoke all on function public.checkout_cart(uuid, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.track_order(text, text) from public, anon, authenticated;
revoke all on function public.cleanup_stale_carts() from public, anon, authenticated;
revoke all on function public.transition_order_status(uuid, text, text, text) from public, anon;
revoke all on function public.admin_update_order(uuid, text, text, text) from public, anon;
revoke all on function public.admin_adjust_inventory(uuid, int, text) from public, anon;
revoke all on function public.admin_save_product(jsonb) from public, anon;
revoke all on function public.admin_analytics(date, date) from public, anon;
revoke all on function public.refresh_product_listing(uuid) from public, anon, authenticated;
revoke all on function public.variant_unit_price(numeric, numeric) from public, anon, authenticated;
revoke all on function public.can_transition(text, text) from public, anon, authenticated;

grant execute on function public.is_admin() to anon, authenticated, service_role;
grant execute on function public.checkout_cart(uuid, jsonb, boolean) to service_role;
grant execute on function public.track_order(text, text) to service_role;
grant execute on function public.cleanup_stale_carts() to service_role;
grant execute on function public.transition_order_status(uuid, text, text, text) to authenticated, service_role;
grant execute on function public.admin_update_order(uuid, text, text, text) to authenticated, service_role;
grant execute on function public.admin_adjust_inventory(uuid, int, text) to authenticated, service_role;
grant execute on function public.admin_save_product(jsonb) to authenticated, service_role;
grant execute on function public.admin_analytics(date, date) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Storage
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('product-media', 'product-media', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('brand-media', 'brand-media', true)
on conflict (id) do nothing;

create policy public_read_brand_media on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('product-media', 'brand-media'));

create policy admin_insert_brand_media on storage.objects
  for insert to authenticated
  with check (bucket_id in ('product-media', 'brand-media') and public.is_admin());

create policy admin_update_brand_media on storage.objects
  for update to authenticated
  using (bucket_id in ('product-media', 'brand-media') and public.is_admin())
  with check (bucket_id in ('product-media', 'brand-media') and public.is_admin());

create policy admin_delete_brand_media on storage.objects
  for delete to authenticated
  using (bucket_id in ('product-media', 'brand-media') and public.is_admin());
