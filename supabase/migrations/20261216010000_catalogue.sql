-- Lip Duo and checkout support for a gloss shade plus a liner shade.
-- Safe to run after the initial migration. Existing product rows are not changed.
-- The duo price is stored on bundles.price. Checkout reads that price and never a browser price.
-- A duo with no price, or with is_published = false, cannot be purchased.

create table if not exists public.bundles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text,
  price numeric(12, 2),
  currency text not null default 'PKR',
  is_published boolean not null default false,
  gloss_product_id uuid not null references public.products (id),
  liner_product_id uuid not null references public.products (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (price is null or price > 0),
  check (gloss_product_id <> liner_product_id),
  check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

create table if not exists public.cart_bundle_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.carts (id) on delete cascade,
  bundle_id uuid not null references public.bundles (id),
  gloss_variant_id uuid not null references public.product_variants (id),
  liner_variant_id uuid not null references public.product_variants (id),
  quantity int not null check (quantity > 0 and quantity <= 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cart_id, bundle_id, gloss_variant_id, liner_variant_id)
);

create index if not exists cart_bundle_items_cart_idx on public.cart_bundle_items (cart_id);

alter table public.order_items
  add column if not exists paired_variant_id uuid references public.product_variants (id),
  add column if not exists paired_variant_name text,
  add column if not exists paired_sku text;

drop trigger if exists bundles_updated on public.bundles;
create trigger bundles_updated before update on public.bundles
  for each row execute function public.set_updated_at();

drop trigger if exists cart_bundle_items_updated on public.cart_bundle_items;
create trigger cart_bundle_items_updated before update on public.cart_bundle_items
  for each row execute function public.set_updated_at();

drop trigger if exists cart_bundle_items_touch on public.cart_bundle_items;
create trigger cart_bundle_items_touch
  after insert or update or delete on public.cart_bundle_items
  for each row execute function public.touch_cart();

alter table public.bundles enable row level security;
alter table public.cart_bundle_items enable row level security;

drop policy if exists bundles_public_read on public.bundles;
create policy bundles_public_read on public.bundles
  for select to anon, authenticated
  using (is_published and price is not null and price > 0);

drop policy if exists bundles_admin_write on public.bundles;
create policy bundles_admin_write on public.bundles
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

revoke all on public.cart_bundle_items from anon, authenticated;
grant select on public.bundles to anon, authenticated;
grant insert, update, delete on public.bundles to authenticated;
grant all on public.bundles, public.cart_bundle_items to service_role;

-- When a duo order is cancelled or returned, the gloss shade is restored by
-- transition_order_status. This puts the liner shade back as well.
create or replace function public.restore_paired_bundle_stock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item record;
  v_after int;
begin
  if new.status in ('cancelled', 'returned')
     and old.stock_restored is distinct from true
     and new.stock_restored then
    for v_item in
      select paired_variant_id, quantity
      from public.order_items
      where order_id = new.id
        and paired_variant_id is not null
    loop
      update public.inventory
      set quantity = quantity + v_item.quantity
      where variant_id = v_item.paired_variant_id
      returning quantity into v_after;

      if found then
        insert into public.inventory_movements (
          variant_id, quantity_delta, quantity_after, reason, order_id, note
        ) values (
          v_item.paired_variant_id,
          v_item.quantity,
          v_after,
          case when new.status = 'cancelled' then 'order_cancelled' else 'order_returned' end,
          new.id,
          new.order_number
        );

        update public.products p
        set units_sold = greatest(0, p.units_sold - v_item.quantity)
        from public.product_variants v
        where v.id = v_item.paired_variant_id
          and p.id = v.product_id;
      end if;
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists orders_restore_paired on public.orders;
create trigger orders_restore_paired
  after update of stock_restored on public.orders
  for each row execute function public.restore_paired_bundle_stock();

revoke all on function public.restore_paired_bundle_stock() from public, anon, authenticated;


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


  for v_item in
    select
      bi.id as item_id,
      bi.quantity,
      bi.gloss_variant_id,
      bi.liner_variant_id,
      b.id as bundle_id,
      b.slug as bundle_slug,
      b.name as bundle_name,
      b.price as bundle_price,
      b.is_published as bundle_published,
      (gv.product_id = b.gloss_product_id) as gloss_matches,
      (lv.product_id = b.liner_product_id) as liner_matches,
      gv.sku as gloss_sku,
      gv.name as gloss_name,
      gv.shade_hex as gloss_hex,
      gv.is_active as gloss_active,
      gp.id as gloss_product_id,
      gp.is_published as gloss_published,
      gp.is_archived as gloss_archived,
      gi.quantity as gloss_stock,
      lv.sku as liner_sku,
      lv.name as liner_name,
      lv.shade_hex as liner_hex,
      lv.is_active as liner_active,
      lp.id as liner_product_id,
      lp.is_published as liner_published,
      lp.is_archived as liner_archived,
      li.quantity as liner_stock,
      (
        select pi.storage_path
        from public.product_images pi
        where pi.product_id = gp.id
        order by pi.is_primary desc, pi.sort_order, pi.created_at
        limit 1
      ) as image_path
    from public.cart_bundle_items bi
    left join public.bundles b on b.id = bi.bundle_id
    left join public.product_variants gv on gv.id = bi.gloss_variant_id
    left join public.products gp on gp.id = gv.product_id
    left join public.inventory gi on gi.variant_id = gv.id
    left join public.product_variants lv on lv.id = bi.liner_variant_id
    left join public.products lp on lp.id = lv.product_id
    left join public.inventory li on li.variant_id = lv.id
    where bi.cart_id = p_cart_id
    order by bi.created_at
  loop
    v_line_count := v_line_count + 1;
    v_available := least(coalesce(v_item.gloss_stock, 0), coalesce(v_item.liner_stock, 0));
    v_purchasable := v_item.bundle_id is not null
      and coalesce(v_item.bundle_published, false)
      and v_item.bundle_price is not null
      and v_item.bundle_price > 0
      and v_item.gloss_variant_id is not null
      and v_item.liner_variant_id is not null
      and coalesce(v_item.gloss_matches, false)
      and coalesce(v_item.liner_matches, false)
      and coalesce(v_item.gloss_active, false)
      and coalesce(v_item.liner_active, false)
      and coalesce(v_item.gloss_published, false)
      and coalesce(v_item.liner_published, false)
      and not coalesce(v_item.gloss_archived, true)
      and not coalesce(v_item.liner_archived, true)
      and v_item.quantity between 1 and 10
      and v_available >= v_item.quantity;
    v_unit := coalesce(v_item.bundle_price, 0);
    v_line_total := round(v_unit * v_item.quantity, 2);
    if not v_purchasable then
      v_blocked := true;
      v_line_total := 0;
    else
      v_subtotal := v_subtotal + v_line_total;
    end if;

    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'item_id', v_item.item_id,
      'kind', 'bundle',
      'variant_id', v_item.gloss_variant_id,
      'paired_variant_id', v_item.liner_variant_id,
      'product_id', v_item.gloss_product_id,
      'paired_product_id', v_item.liner_product_id,
      'product_slug', v_item.bundle_slug,
      'product_name', coalesce(v_item.bundle_name, 'LMAR Lip Duo'),
      'variant_name', coalesce(v_item.gloss_name, 'Gloss') || ' + ' || coalesce(v_item.liner_name, 'Liner'),
      'shade_hex', v_item.gloss_hex,
      'paired_shade_hex', v_item.liner_hex,
      'paired_variant_name', v_item.liner_name,
      'sku', coalesce(v_item.gloss_sku, '') || ' + ' || coalesce(v_item.liner_sku, ''),
      'paired_sku', v_item.liner_sku,
      'unit_price', case when v_purchasable then v_unit else 0 end,
      'compare_at_price', null,
      'quantity', v_item.quantity,
      'line_total', case when v_purchasable then v_line_total else 0 end,
      'available_quantity', v_available,
      'purchasable', v_purchasable,
      'image_path', v_item.image_path
    ));
  end loop;

  for v_item in
    select demand.variant_id, sum(demand.quantity) as needed, inv.quantity as on_hand
    from (
      select (line ->> 'variant_id')::uuid as variant_id, (line ->> 'quantity')::int as quantity
      from jsonb_array_elements(v_lines) as line
      where coalesce((line ->> 'purchasable')::boolean, false)
        and nullif(line ->> 'variant_id', '') is not null
      union all
      select nullif(line ->> 'paired_variant_id', '')::uuid, (line ->> 'quantity')::int
      from jsonb_array_elements(v_lines) as line
      where coalesce((line ->> 'purchasable')::boolean, false)
        and nullif(line ->> 'paired_variant_id', '') is not null
    ) as demand
    left join public.inventory inv on inv.variant_id = demand.variant_id
    group by demand.variant_id, inv.quantity
  loop
    if coalesce(v_item.on_hand, 0) < v_item.needed then
      v_blocked := true;
    end if;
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
    unit_price, quantity, line_total, paired_variant_id, paired_variant_name, paired_sku
  )
  select
    v_order_id,
    nullif(line ->> 'product_id', '')::uuid,
    nullif(line ->> 'variant_id', '')::uuid,
    line ->> 'product_name',
    line ->> 'variant_name',
    line ->> 'sku',
    line ->> 'shade_hex',
    (line ->> 'unit_price')::numeric,
    (line ->> 'quantity')::int,
    (line ->> 'line_total')::numeric,
    nullif(line ->> 'paired_variant_id', '')::uuid,
    line ->> 'paired_variant_name',
    line ->> 'paired_sku'
  from jsonb_array_elements(v_lines) as line;

  for v_item in
    select
      nullif(line ->> 'variant_id', '')::uuid as variant_id,
      nullif(line ->> 'paired_variant_id', '')::uuid as paired_variant_id,
      nullif(line ->> 'product_id', '')::uuid as product_id,
      nullif(line ->> 'paired_product_id', '')::uuid as paired_product_id,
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

    if v_item.product_id is not null then
      update public.products
      set units_sold = units_sold + v_item.quantity
      where id = v_item.product_id;
    end if;

    if v_item.paired_variant_id is not null then
      update public.inventory
      set quantity = quantity - v_item.quantity
      where variant_id = v_item.paired_variant_id
        and quantity >= v_item.quantity
      returning quantity into v_available;

      get diagnostics v_inserted = row_count;
      if v_inserted <> 1 then
        raise exception 'STOCK_UNAVAILABLE';
      end if;

      insert into public.inventory_movements (
        variant_id, quantity_delta, quantity_after, reason, order_id, note
      ) values (
        v_item.paired_variant_id, -v_item.quantity, v_available, 'order_placed', v_order_id, v_order_number
      );

      if v_item.paired_product_id is not null then
        update public.products
        set units_sold = units_sold + v_item.quantity
        where id = v_item.paired_product_id;
      end if;
    end if;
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

  delete from public.cart_bundle_items where cart_id = p_cart_id;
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

insert into public.bundles (
  id, slug, name, description, price, currency, is_published, gloss_product_id, liner_product_id
)
select
  '77777777-7777-4777-8777-777777777777',
  'lmar-lip-duo',
  'LMAR Lip Duo',
  'Choose one LMAR Lip Gloss shade and one LMAR Lip Liner shade.',
  null,
  'PKR',
  false,
  '33333333-3333-4333-8333-333333333333',
  '44444444-4444-4444-8444-444444444444'
where exists (select 1 from public.products where id = '33333333-3333-4333-8333-333333333333')
  and exists (select 1 from public.products where id = '44444444-4444-4444-8444-444444444444')
  and not exists (select 1 from public.bundles where slug = 'lmar-lip-duo');
