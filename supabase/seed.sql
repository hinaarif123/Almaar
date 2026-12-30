-- Launch catalogue for LMAR Lip Gloss and LMAR Lip Liner.
-- Inserts are skipped when the slug, SKU, or inventory row already exists.
-- Existing prices, shades, stock, images, and publish flags are not updated.
-- The two launch products are published because their names, descriptions, and prices were set for the storefront.
-- Products created later in admin stay unpublished until an admin publishes them.
-- LMAR Lip Duo is inserted unpublished and without a price. It stays off the store until an admin sets a price and publishes it.
-- Opening stock is 20 units of each shade so the shades can be purchased. Change it in admin. Ingredients stay empty until a verified manufacturer list is added.
-- Placeholder art lives in public/catalogue and is also stored at product-media/catalogue when scripts/seed-catalogue.mjs runs.

insert into public.categories (id, slug, name, description, sort_order, is_published)
values
  (
    '11111111-1111-4111-8111-111111111111',
    'lip-gloss',
    'LMAR Lip Gloss',
    'Everyday lip gloss shades.',
    1,
    true
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'lip-liner',
    'LMAR Lip Liner',
    'Lip liner shades that sit beside the glosses.',
    2,
    true
  )
on conflict (slug) do nothing;

insert into public.products (
  id, category_id, slug, name, description, ingredients,
  is_published, is_archived, is_featured, is_best_seller, is_sample
)
select
  v.id,
  v.category_id,
  v.slug,
  v.name,
  v.description,
  null,
  true,
  false,
  true,
  false,
  false
from (
  values
    (
      '33333333-3333-4333-8333-333333333333'::uuid,
      '11111111-1111-4111-8111-111111111111'::uuid,
      'lmar-lip-gloss',
      'LMAR Lip Gloss',
      'Discover the LMAR Lip Gloss Collection, inspired by the warmth, beauty and radiance of our heritage. Explore versatile shades designed to complement your everyday beauty look.'
    ),
    (
      '44444444-4444-4444-8444-444444444444'::uuid,
      '22222222-2222-4222-8222-222222222222'::uuid,
      'lmar-lip-liner',
      'LMAR Lip Liner',
      'Complete your lip look with the LMAR Lip Liner Collection. Explore versatile shades that complement the LMAR lip gloss range.'
    )
) as v(id, category_id, slug, name, description)
where exists (select 1 from public.categories c where c.id = v.category_id)
on conflict (slug) do nothing;

insert into public.product_variants (id, product_id, sku, name, shade_hex, price, sale_price, is_active, sort_order)
select
  v.id,
  v.product_id,
  v.sku,
  v.name,
  v.shade_hex,
  v.price,
  null,
  true,
  v.sort_order
from (
  values
    ('55555555-5555-4555-8555-555555555501'::uuid, '33333333-3333-4333-8333-333333333333'::uuid, 'LMAR-GLOSS-SPOGMAI', 'Spogmai — Moonlight Nude', '#D9A58F', 1290::numeric, 1),
    ('55555555-5555-4555-8555-555555555502'::uuid, '33333333-3333-4333-8333-333333333333'::uuid, 'LMAR-GLOSS-MEENA', 'Meena — Love Pink', '#D77C91', 1290::numeric, 2),
    ('55555555-5555-4555-8555-555555555503'::uuid, '33333333-3333-4333-8333-333333333333'::uuid, 'LMAR-GLOSS-GUL', 'Gul — Rose Bloom', '#A94D68', 1290::numeric, 3),
    ('55555555-5555-4555-8555-555555555504'::uuid, '33333333-3333-4333-8333-333333333333'::uuid, 'LMAR-GLOSS-KHAISTA', 'Khaista — Soft Peach', '#E6A184', 1290::numeric, 4),
    ('66666666-6666-4666-8666-666666666601'::uuid, '44444444-4444-4444-8444-444444444444'::uuid, 'LMAR-LINER-SANDSTONE', 'Sandstone Nude — Warm Nude Brown', '#9A6654', 890::numeric, 1),
    ('66666666-6666-4666-8666-666666666602'::uuid, '44444444-4444-4444-8444-444444444444'::uuid, 'LMAR-LINER-ROSEWOOD', 'Rosewood — Rose Brown', '#98605F', 890::numeric, 2),
    ('66666666-6666-4666-8666-666666666603'::uuid, '44444444-4444-4444-8444-444444444444'::uuid, 'LMAR-LINER-MAUVE', 'Mauve Muse — Muted Mauve', '#936477', 890::numeric, 3),
    ('66666666-6666-4666-8666-666666666604'::uuid, '44444444-4444-4444-8444-444444444444'::uuid, 'LMAR-LINER-BERRY', 'Deep Berry — Deep Berry', '#68263F', 890::numeric, 4)
) as v(id, product_id, sku, name, shade_hex, price, sort_order)
where exists (select 1 from public.products p where p.id = v.product_id)
on conflict (sku) do nothing;

insert into public.inventory (variant_id, quantity)
select v.variant_id, v.quantity
from (
  values
    ('55555555-5555-4555-8555-555555555501'::uuid, 20),
    ('55555555-5555-4555-8555-555555555502'::uuid, 20),
    ('55555555-5555-4555-8555-555555555503'::uuid, 20),
    ('55555555-5555-4555-8555-555555555504'::uuid, 20),
    ('66666666-6666-4666-8666-666666666601'::uuid, 20),
    ('66666666-6666-4666-8666-666666666602'::uuid, 20),
    ('66666666-6666-4666-8666-666666666603'::uuid, 20),
    ('66666666-6666-4666-8666-666666666604'::uuid, 20)
) as v(variant_id, quantity)
where exists (select 1 from public.product_variants pv where pv.id = v.variant_id)
on conflict (variant_id) do nothing;

insert into public.inventory_movements (variant_id, quantity_delta, quantity_after, reason, note)
select i.variant_id, i.quantity, i.quantity, 'opening_stock', 'Opening stock for the launch catalogue'
from public.inventory i
where i.variant_id in (
  '55555555-5555-4555-8555-555555555501',
  '55555555-5555-4555-8555-555555555502',
  '55555555-5555-4555-8555-555555555503',
  '55555555-5555-4555-8555-555555555504',
  '66666666-6666-4666-8666-666666666601',
  '66666666-6666-4666-8666-666666666602',
  '66666666-6666-4666-8666-666666666603',
  '66666666-6666-4666-8666-666666666604'
)
and not exists (
  select 1 from public.inventory_movements m
  where m.variant_id = i.variant_id
    and m.reason = 'opening_stock'
);

insert into public.product_images (product_id, storage_path, alt_text, is_primary, sort_order)
select p.id, img.storage_path, img.alt_text, true, 0
from (
  values
    (
      '33333333-3333-4333-8333-333333333333'::uuid,
      'catalogue/lmar-lip-gloss.svg',
      'LMAR Lip Gloss studio placeholder'
    ),
    (
      '44444444-4444-4444-8444-444444444444'::uuid,
      'catalogue/lmar-lip-liner.svg',
      'LMAR Lip Liner studio placeholder'
    )
) as img(product_id, storage_path, alt_text)
join public.products p on p.id = img.product_id
where not exists (
  select 1 from public.product_images existing
  where existing.product_id = p.id
);

do $$
begin
  if to_regclass('public.bundles') is null then
    raise notice 'Skip LMAR Lip Duo: run supabase/migrations/20261216010000_catalogue.sql first.';
    return;
  end if;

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
end $$;
