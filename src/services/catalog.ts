import "server-only";
import { createClient } from "@/lib/supabase/server";
import { asNumber, one, unitPrice } from "@/lib/utils";

export type Shade = {
  id: string;
  sku: string;
  name: string;
  shadeHex: string;
  price: number;
  salePrice: number | null;
  unitPrice: number;
  quantity: number;
  isActive: boolean;
  sortOrder: number;
};

export type ProductImage = {
  id: string;
  path: string;
  alt: string | null;
  isPrimary: boolean;
  sortOrder: number;
};

export type CatalogueProduct = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  ingredients: string | null;
  isFeatured: boolean;
  isBestSeller: boolean;
  isSample: boolean;
  isPublished: boolean;
  isArchived: boolean;
  unitsSold: number;
  categoryId: string | null;
  categoryName: string | null;
  categorySlug: string | null;
  shades: Shade[];
  images: ProductImage[];
  fromPrice: number;
  compareFrom: number | null;
  stock: number;
};

export type Category = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  sortOrder: number;
};

type VariantRow = {
  id: string;
  sku: string;
  name: string;
  shade_hex: string;
  price: number | string;
  sale_price: number | string | null;
  is_active: boolean;
  sort_order: number;
  inventory: { quantity: number } | { quantity: number }[] | null;
};

type ImageRow = {
  id: string;
  storage_path: string;
  alt_text: string | null;
  is_primary: boolean;
  sort_order: number;
};

type ProductRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  ingredients: string | null;
  is_featured: boolean;
  is_best_seller: boolean;
  is_sample: boolean;
  is_published: boolean;
  is_archived: boolean;
  units_sold: number;
  category: { id: string; name: string; slug: string } | { id: string; name: string; slug: string }[] | null;
  variants: VariantRow[] | null;
  images: ImageRow[] | null;
};

const productSelect = `
  id, slug, name, description, ingredients, is_featured, is_best_seller, is_sample,
  is_published, is_archived, units_sold, display_price,
  category:categories(id, name, slug),
  variants:product_variants(
    id, sku, name, shade_hex, price, sale_price, is_active, sort_order,
    inventory(quantity)
  ),
  images:product_images(id, storage_path, alt_text, is_primary, sort_order)
`;

function mapProduct(row: ProductRow): CatalogueProduct {
  const category = one(row.category);
  const shades = (row.variants ?? [])
    .filter((variant) => variant.is_active)
    .map((variant) => {
      const price = asNumber(variant.price);
      const salePrice = variant.sale_price == null ? null : asNumber(variant.sale_price);
      const inventory = one(variant.inventory);
      return {
        id: variant.id,
        sku: variant.sku,
        name: variant.name,
        shadeHex: variant.shade_hex,
        price,
        salePrice,
        unitPrice: unitPrice(price, salePrice),
        quantity: inventory?.quantity ?? 0,
        isActive: variant.is_active,
        sortOrder: variant.sort_order,
      };
    })
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const images = (row.images ?? [])
    .map((image) => ({
      id: image.id,
      path: image.storage_path,
      alt: image.alt_text,
      isPrimary: image.is_primary,
      sortOrder: image.sort_order,
    }))
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder);
  const priced = shades.filter((shade) => shade.unitPrice > 0);
  const fromPrice = priced.reduce((min, shade) => Math.min(min, shade.unitPrice), priced[0]?.unitPrice ?? 0);
  const onSale = priced.some((shade) => shade.salePrice != null && shade.unitPrice === fromPrice);
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    ingredients: row.ingredients,
    isFeatured: row.is_featured,
    isBestSeller: row.is_best_seller,
    isSample: row.is_sample,
    isPublished: row.is_published,
    isArchived: row.is_archived,
    unitsSold: row.units_sold,
    categoryId: category?.id ?? null,
    categoryName: category?.name ?? null,
    categorySlug: category?.slug ?? null,
    shades,
    images,
    fromPrice,
    compareFrom: onSale ? Math.min(...priced.filter((shade) => shade.unitPrice === fromPrice).map((shade) => shade.price)) : null,
    stock: shades.reduce((sum, shade) => sum + shade.quantity, 0),
  };
}

export async function getCategories() {
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase
    .from("categories")
    .select("id, slug, name, description, sort_order")
    .eq("is_published", true)
    .order("sort_order");
  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    slug: String(row.slug),
    name: String(row.name),
    description: row.description ? String(row.description) : null,
    sortOrder: Number(row.sort_order ?? 0),
  })) satisfies Category[];
}

export async function getPublishedProducts() {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("products")
    .select(productSelect)
    .eq("is_published", true)
    .eq("is_archived", false);
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as ProductRow[]).map(mapProduct);
}

export async function getProductBySlug(slug: string) {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("products")
    .select(productSelect)
    .eq("slug", slug)
    .eq("is_published", true)
    .eq("is_archived", false)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return mapProduct(data as unknown as ProductRow);
}

export type Review = {
  id: string;
  productId: string;
  customerName: string;
  rating: number;
  body: string;
  createdAt: string;
};

export async function getPublishedReviews(productId?: string) {
  const supabase = await createClient();
  if (!supabase) return [];
  let query = supabase
    .from("product_reviews")
    .select("id, product_id, customer_name, rating, body, created_at")
    .eq("is_published", true)
    .order("created_at", { ascending: false })
    .limit(productId ? 20 : 6);
  if (productId) query = query.eq("product_id", productId);
  const { data } = await query;
  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    productId: String(row.product_id),
    customerName: String(row.customer_name),
    rating: Number(row.rating),
    body: String(row.body),
    createdAt: String(row.created_at),
  })) satisfies Review[];
}

export type LipDuo = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  price: number;
  glossProductId: string;
  linerProductId: string;
};

export async function getPublicLipDuo(): Promise<LipDuo | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("bundles")
    .select("id, slug, name, description, price, is_published, gloss_product_id, liner_product_id")
    .eq("slug", "lmar-lip-duo")
    .maybeSingle();
  if (error || !data?.is_published || data.price == null) return null;
  const price = asNumber(data.price);
  if (price <= 0) return null;
  return {
    id: String(data.id),
    slug: String(data.slug),
    name: String(data.name),
    description: data.description ? String(data.description) : null,
    price,
    glossProductId: String(data.gloss_product_id),
    linerProductId: String(data.liner_product_id),
  };
}
