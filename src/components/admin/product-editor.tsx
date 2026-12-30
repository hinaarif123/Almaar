"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveProduct } from "@/actions/admin";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/field";
import { slugify } from "@/lib/utils";

type Variant = {
  id?: string | null;
  sku: string;
  name: string;
  shadeHex: string;
  price: number;
  salePrice: number | null;
  isActive: boolean;
  sortOrder: number;
  quantity: number;
};

export type ProductDraft = {
  id?: string | null;
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  ingredients: string;
  isPublished: boolean;
  isArchived: boolean;
  isFeatured: boolean;
  isBestSeller: boolean;
  isSample: boolean;
  variants: Variant[];
};

const blankVariant = (index: number): Variant => ({
  sku: "",
  name: "",
  shadeHex: "#C4506A",
  price: 0,
  salePrice: null,
  isActive: true,
  sortOrder: index,
  quantity: 0,
});

export function ProductEditor({
  categories,
  initial,
}: {
  categories: Array<{ id: string; name: string }>;
  initial?: ProductDraft;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<ProductDraft>(initial ?? {
    categoryId: categories[0]?.id ?? "",
    name: "",
    slug: "",
    description: "",
    ingredients: "",
    isPublished: false,
    isArchived: false,
    isFeatured: false,
    isBestSeller: false,
    isSample: false,
    variants: [blankVariant(1)],
  });
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function patch(partial: Partial<ProductDraft>) {
    setDraft((current) => ({ ...current, ...partial }));
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => {
          const result = await saveProduct({
            ...draft,
            variants: draft.variants.map((variant) => ({
              ...variant,
              salePrice: variant.salePrice && variant.salePrice > 0 ? variant.salePrice : null,
            })),
          });
          setMessage(result.message);
          if (result.ok && result.id && !draft.id) router.push(`/admin/products/${result.id}`);
          if (result.ok) router.refresh();
        });
      }}
    >
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <Label htmlFor="name">Name</Label>
          <Input id="name" value={draft.name} onChange={(event) => patch({ name: event.target.value, slug: draft.id ? draft.slug : slugify(event.target.value) })} required />
        </div>
        <div>
          <Label htmlFor="slug">URL slug</Label>
          <Input id="slug" value={draft.slug} onChange={(event) => patch({ slug: slugify(event.target.value) })} required />
        </div>
        <div>
          <Label htmlFor="category">Category</Label>
          <select id="category" className="w-full rounded-2xl border border-line bg-paper px-4 py-3 text-sm" value={draft.categoryId} onChange={(event) => patch({ categoryId: event.target.value })}>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </div>
      </div>
      <div>
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" value={draft.description} onChange={(event) => patch({ description: event.target.value })} />
      </div>
      <div>
        <Label htmlFor="ingredients">Ingredients</Label>
        <Textarea id="ingredients" value={draft.ingredients} onChange={(event) => patch({ ingredients: event.target.value })} placeholder="Leave blank until the real list is available." />
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        {([
          ["isPublished", "Published"],
          ["isFeatured", "Featured"],
          ["isBestSeller", "Best seller"],
          ["isSample", "Sample catalogue"],
          ["isArchived", "Archived"],
        ] as const).map(([key, label]) => (
          <label key={key} className="flex items-center gap-2">
            <input type="checkbox" checked={draft[key]} onChange={(event) => patch({ [key]: event.target.checked })} />
            {label}
          </label>
        ))}
      </div>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-3xl">Shades</h2>
          <Button type="button" variant="outline" size="sm" onClick={() => patch({ variants: [...draft.variants, blankVariant(draft.variants.length + 1)] })}>Add shade</Button>
        </div>
        {draft.variants.map((variant, index) => (
          <div key={variant.id ?? index} className="grid gap-3 border border-line bg-paper p-4 md:grid-cols-6">
            <label className="text-xs uppercase md:col-span-2">Shade name
              <Input className="mt-2" value={variant.name} onChange={(event) => updateVariant(index, { name: event.target.value })} />
            </label>
            <label className="text-xs uppercase">SKU
              <Input className="mt-2" value={variant.sku} onChange={(event) => updateVariant(index, { sku: event.target.value })} />
            </label>
            <label className="text-xs uppercase">Colour
              <input type="color" className="mt-2 h-11 w-full" value={variant.shadeHex} onChange={(event) => updateVariant(index, { shadeHex: event.target.value })} />
            </label>
            <label className="text-xs uppercase">Price
              <Input className="mt-2" type="number" min="1" step="0.01" value={variant.price || ""} onChange={(event) => updateVariant(index, { price: Number(event.target.value) })} />
            </label>
            <label className="text-xs uppercase">Sale price
              <Input className="mt-2" type="number" min="0" step="0.01" value={variant.salePrice ?? ""} onChange={(event) => updateVariant(index, { salePrice: event.target.value ? Number(event.target.value) : null })} />
            </label>
            <label className="text-xs uppercase">Stock
              <Input className="mt-2" type="number" min="0" value={variant.quantity} onChange={(event) => updateVariant(index, { quantity: Number(event.target.value) })} />
            </label>
            <label className="flex items-center gap-2 text-sm md:col-span-2">
              <input type="checkbox" checked={variant.isActive} onChange={(event) => updateVariant(index, { isActive: event.target.checked })} />
              Active
            </label>
            <button type="button" className="text-left text-xs tracking-[0.14em] uppercase" onClick={() => patch({ variants: draft.variants.filter((_, item) => item !== index) })}>Remove</button>
          </div>
        ))}
      </div>
      {message ? <p className="text-sm">{message}</p> : null}
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save product"}</Button>
    </form>
  );

  function updateVariant(index: number, partial: Partial<Variant>) {
    setDraft((current) => ({
      ...current,
      variants: current.variants.map((variant, item) => item === index ? { ...variant, ...partial } : variant),
    }));
  }
}
