import { Suspense } from "react";
import { ProductCard } from "@/components/shop/product-card";
import { ShopToolbar } from "@/components/shop/shop-toolbar";
import { getCategories, getPublishedProducts } from "@/services/catalog";
import { getSettings } from "@/services/settings";

export const metadata = { title: "Shop" };

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const read = (key: string) => {
    const value = params[key];
    return Array.isArray(value) ? value[0] ?? "" : value ?? "";
  };
  const [settings, categories, products] = await Promise.all([
    getSettings(),
    getCategories(),
    getPublishedProducts(),
  ]);
  const query = read("q").trim().toLowerCase();
  const category = read("category");
  const sort = read("sort") || "featured";
  const availability = read("availability");
  const min = Number(read("min"));
  const max = Number(read("max"));

  let list = products ?? [];
  if (category) list = list.filter((product) => product.categorySlug === category);
  if (query) {
    list = list.filter((product) => {
      const haystack = `${product.name} ${product.description ?? ""} ${product.shades.map((shade) => `${shade.name} ${shade.sku}`).join(" ")}`.toLowerCase();
      return haystack.includes(query);
    });
  }
  if (Number.isFinite(min) && read("min")) list = list.filter((product) => product.fromPrice >= min);
  if (Number.isFinite(max) && read("max")) list = list.filter((product) => product.fromPrice <= max);
  if (availability === "in") list = list.filter((product) => product.stock > 0);
  if (availability === "out") list = list.filter((product) => product.stock === 0);
  list = [...list].sort((a, b) => {
    if (sort === "price-asc") return a.fromPrice - b.fromPrice;
    if (sort === "price-desc") return b.fromPrice - a.fromPrice;
    if (sort === "popularity") return b.unitsSold - a.unitsSold || Number(b.isBestSeller) - Number(a.isBestSeller);
    return Number(b.isFeatured) - Number(a.isFeatured) || Number(b.isBestSeller) - Number(a.isBestSeller);
  });

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <p className="text-xs tracking-[0.22em] uppercase">The collection</p>
      <h1 className="mt-2 font-display text-6xl">Shop</h1>
      <p className="mt-3 max-w-xl text-sm leading-7 text-charcoal/70">Prices shown are the lowest shade. Stock is checked again when an order is placed.</p>
      <form className="mt-6 flex flex-wrap items-end gap-3" action="/shop">
        {category ? <input type="hidden" name="category" value={category} /> : null}
        {query ? <input type="hidden" name="q" value={query} /> : null}
        {sort ? <input type="hidden" name="sort" value={sort} /> : null}
        {availability ? <input type="hidden" name="availability" value={availability} /> : null}
        <label className="text-xs tracking-[0.14em] uppercase">
          Min price
          <input name="min" defaultValue={read("min")} inputMode="decimal" className="mt-2 block w-32 rounded-full border border-line bg-paper px-4 py-2 text-sm" />
        </label>
        <label className="text-xs tracking-[0.14em] uppercase">
          Max price
          <input name="max" defaultValue={read("max")} inputMode="decimal" className="mt-2 block w-32 rounded-full border border-line bg-paper px-4 py-2 text-sm" />
        </label>
        <button className="h-10 rounded-full border border-burgundy px-4 text-xs tracking-[0.14em] uppercase" type="submit">Filter price</button>
      </form>
      <div className="mt-4">
        <Suspense>
          <ShopToolbar categories={categories} />
        </Suspense>
      </div>
      {products === null ? (
        <p className="mt-12 text-sm">The catalogue is waiting for a Supabase connection.</p>
      ) : list.length === 0 ? (
        <p className="mt-12 text-sm">No products match these filters.</p>
      ) : (
        <div className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((product) => (
            <ProductCard key={product.id} product={product} currency={settings?.currency ?? "PKR"} />
          ))}
        </div>
      )}
    </div>
  );
}
