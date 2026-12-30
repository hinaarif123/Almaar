import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !key) {
  console.error("Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to .env.local, then run npm run seed:catalogue.");
  console.error("Or run supabase/migrations and supabase/seed.sql in the Supabase SQL editor.");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const glossDescription = "Discover the LMAR Lip Gloss Collection, inspired by the warmth, beauty and radiance of our heritage. Explore versatile shades designed to complement your everyday beauty look.";
const linerDescription = "Complete your lip look with the LMAR Lip Liner Collection. Explore versatile shades that complement the LMAR lip gloss range.";

const categories = [
  { id: "11111111-1111-4111-8111-111111111111", slug: "lip-gloss", name: "LMAR Lip Gloss", description: "Everyday lip gloss shades.", sort_order: 1, is_published: true },
  { id: "22222222-2222-4222-8222-222222222222", slug: "lip-liner", name: "LMAR Lip Liner", description: "Lip liner shades that sit beside the glosses.", sort_order: 2, is_published: true },
];

const products = [
  {
    id: "33333333-3333-4333-8333-333333333333",
    categorySlug: "lip-gloss",
    slug: "lmar-lip-gloss",
    name: "LMAR Lip Gloss",
    description: glossDescription,
    image: "catalogue/lmar-lip-gloss.svg",
    alt: "LMAR Lip Gloss studio placeholder",
    file: "public/catalogue/lmar-lip-gloss.svg",
  },
  {
    id: "44444444-4444-4444-8444-444444444444",
    categorySlug: "lip-liner",
    slug: "lmar-lip-liner",
    name: "LMAR Lip Liner",
    description: linerDescription,
    image: "catalogue/lmar-lip-liner.svg",
    alt: "LMAR Lip Liner studio placeholder",
    file: "public/catalogue/lmar-lip-liner.svg",
  },
];

const shades = [
  ["55555555-5555-4555-8555-555555555501", "lmar-lip-gloss", "LMAR-GLOSS-SPOGMAI", "Spogmai — Moonlight Nude", "#D9A58F", 1290, 1],
  ["55555555-5555-4555-8555-555555555502", "lmar-lip-gloss", "LMAR-GLOSS-MEENA", "Meena — Love Pink", "#D77C91", 1290, 2],
  ["55555555-5555-4555-8555-555555555503", "lmar-lip-gloss", "LMAR-GLOSS-GUL", "Gul — Rose Bloom", "#A94D68", 1290, 3],
  ["55555555-5555-4555-8555-555555555504", "lmar-lip-gloss", "LMAR-GLOSS-KHAISTA", "Khaista — Soft Peach", "#E6A184", 1290, 4],
  ["66666666-6666-4666-8666-666666666601", "lmar-lip-liner", "LMAR-LINER-SANDSTONE", "Sandstone Nude — Warm Nude Brown", "#9A6654", 890, 1],
  ["66666666-6666-4666-8666-666666666602", "lmar-lip-liner", "LMAR-LINER-ROSEWOOD", "Rosewood — Rose Brown", "#98605F", 890, 2],
  ["66666666-6666-4666-8666-666666666603", "lmar-lip-liner", "LMAR-LINER-MAUVE", "Mauve Muse — Muted Mauve", "#936477", 890, 3],
  ["66666666-6666-4666-8666-666666666604", "lmar-lip-liner", "LMAR-LINER-BERRY", "Deep Berry — Deep Berry", "#68263F", 890, 4],
];

function fail(error, label) {
  if (!error) return;
  console.error(label, error.message ?? error);
  process.exit(1);
}

const categoryIds = new Map();
for (const category of categories) {
  const { data: existing, error } = await supabase.from("categories").select("id").eq("slug", category.slug).maybeSingle();
  fail(error, category.slug);
  if (existing) {
    categoryIds.set(category.slug, existing.id);
    console.log(`category ${category.slug} already exists; left unchanged`);
    continue;
  }
  const { error: insertError } = await supabase.from("categories").insert(category);
  fail(insertError, category.slug);
  categoryIds.set(category.slug, category.id);
  console.log(`inserted category ${category.slug}`);
}

const productIds = new Map();
for (const product of products) {
  const { data: existing, error } = await supabase.from("products").select("id").eq("slug", product.slug).maybeSingle();
  fail(error, product.slug);
  if (existing) {
    productIds.set(product.slug, existing.id);
    console.log(`product ${product.slug} already exists; left unchanged`);
    continue;
  }
  const categoryId = categoryIds.get(product.categorySlug);
  if (!categoryId) {
    console.log(`skipped ${product.slug}; its category is missing`);
    continue;
  }
  const { error: insertError } = await supabase.from("products").insert({
    id: product.id,
    category_id: categoryId,
    slug: product.slug,
    name: product.name,
    description: product.description,
    ingredients: null,
    is_published: true,
    is_archived: false,
    is_featured: true,
    is_best_seller: false,
    is_sample: false,
  });
  fail(insertError, product.slug);
  productIds.set(product.slug, product.id);
  console.log(`inserted product ${product.slug}`);
}

for (const [id, slug, sku, name, shadeHex, price, sortOrder] of shades) {
  const { data: existing, error } = await supabase.from("product_variants").select("id").eq("sku", sku).maybeSingle();
  fail(error, sku);
  if (existing) {
    console.log(`sku ${sku} already exists; left unchanged`);
    continue;
  }
  const productId = productIds.get(slug);
  if (productId !== products.find((product) => product.slug === slug)?.id) {
    console.log(`skipped ${sku}; the existing product was not the launch row`);
    continue;
  }
  const { error: insertError } = await supabase.from("product_variants").insert({
    id,
    product_id: productId,
    sku,
    name,
    shade_hex: shadeHex,
    price,
    sale_price: null,
    is_active: true,
    sort_order: sortOrder,
  });
  fail(insertError, sku);
  const { error: stockError } = await supabase.from("inventory").insert({ variant_id: id, quantity: 20 });
  if (stockError && !/duplicate|already exists/i.test(stockError.message)) fail(stockError, sku);
  const { data: movements } = await supabase
    .from("inventory_movements")
    .select("id")
    .eq("variant_id", id)
    .eq("reason", "opening_stock")
    .limit(1);
  if (!movements?.length) {
    await supabase.from("inventory_movements").insert({
      variant_id: id,
      quantity_delta: 20,
      quantity_after: 20,
      reason: "opening_stock",
      note: "Opening stock for the launch catalogue",
    });
  }
  console.log(`inserted shade ${sku}`);
}

for (const product of products) {
  const productId = productIds.get(product.slug);
  if (!productId) continue;
  const { data: images, error } = await supabase.from("product_images").select("id, storage_path").eq("product_id", productId);
  fail(error, product.slug);
  const rows = images ?? [];
  if (rows.length > 0 && rows.every((image) => image.storage_path !== product.image)) {
    console.log(`images for ${product.slug} already exist; left unchanged`);
    continue;
  }
  const body = readFileSync(resolve(root, product.file));
  const { error: uploadError } = await supabase.storage.from("product-media").upload(product.image, body, {
    contentType: "image/svg+xml",
    upsert: false,
  });
  if (uploadError && !/already exists|duplicate/i.test(uploadError.message)) {
    console.warn(`could not upload ${product.image}: ${uploadError.message}`);
  } else {
    console.log(uploadError ? `storage object ${product.image} already present` : `uploaded ${product.image}`);
  }
  if (rows.length === 0) {
    const { error: imageError } = await supabase.from("product_images").insert({
      product_id: productId,
      storage_path: product.image,
      alt_text: product.alt,
      is_primary: true,
      sort_order: 0,
    });
    fail(imageError, product.image);
    console.log(`attached placeholder image to ${product.slug}`);
  }
}

const glossId = productIds.get("lmar-lip-gloss");
const linerId = productIds.get("lmar-lip-liner");
const launchGlossId = products[0].id;
const launchLinerId = products[1].id;
if (glossId === launchGlossId && linerId === launchLinerId) {
  const { data: existing, error } = await supabase.from("bundles").select("id").eq("slug", "lmar-lip-duo").maybeSingle();
  if (error) {
    console.error("Lip Duo was not created. Run supabase/migrations/20261216010000_catalogue.sql first.");
    console.error(error.message);
    process.exit(1);
  }
  if (existing) {
    console.log("bundle lmar-lip-duo already exists; left unchanged");
  } else {
    const { error: insertError } = await supabase.from("bundles").insert({
      id: "77777777-7777-4777-8777-777777777777",
      slug: "lmar-lip-duo",
      name: "LMAR Lip Duo",
      description: "Choose one LMAR Lip Gloss shade and one LMAR Lip Liner shade.",
      price: null,
      currency: "PKR",
      is_published: false,
      gloss_product_id: glossId,
      liner_product_id: linerId,
    });
    fail(insertError, "lmar-lip-duo");
    console.log("inserted unpublished LMAR Lip Duo with no price");
  }
} else {
  console.log("skipped LMAR Lip Duo; the launch products were not inserted by this catalogue");
}
