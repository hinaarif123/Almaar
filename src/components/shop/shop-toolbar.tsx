"use client";

import { useRouter, useSearchParams } from "next/navigation";
import type { Category } from "@/services/catalog";

export function ShopToolbar({ categories }: { categories: Category[] }) {
  const router = useRouter();
  const params = useSearchParams();

  function update(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (!value) next.delete(key);
    else next.set(key, value);
    router.push(`/shop?${next.toString()}`);
  }

  return (
    <div className="grid gap-4 border-y border-line py-4 md:grid-cols-[1fr_auto_auto_auto]">
      <input
        defaultValue={params.get("q") ?? ""}
        placeholder="Search the collection"
        aria-label="Search products"
        className="rounded-full border border-line bg-paper px-4 py-2 text-sm"
        onKeyDown={(event) => {
          if (event.key === "Enter") update("q", event.currentTarget.value);
        }}
      />
      <select aria-label="Category" className="rounded-full border border-line bg-paper px-4 py-2 text-sm" value={params.get("category") ?? ""} onChange={(event) => update("category", event.target.value)}>
        <option value="">All categories</option>
        {categories.map((category) => <option key={category.id} value={category.slug}>{category.name}</option>)}
      </select>
      <select aria-label="Sort" className="rounded-full border border-line bg-paper px-4 py-2 text-sm" value={params.get("sort") ?? "featured"} onChange={(event) => update("sort", event.target.value)}>
        <option value="featured">Featured</option>
        <option value="popularity">Popularity</option>
        <option value="price-asc">Price, low to high</option>
        <option value="price-desc">Price, high to low</option>
      </select>
      <select aria-label="Availability" className="rounded-full border border-line bg-paper px-4 py-2 text-sm" value={params.get("availability") ?? ""} onChange={(event) => update("availability", event.target.value)}>
        <option value="">Any availability</option>
        <option value="in">In stock</option>
        <option value="out">Out of stock</option>
      </select>
    </div>
  );
}
