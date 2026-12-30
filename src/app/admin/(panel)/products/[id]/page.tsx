import { notFound } from "next/navigation";
import { deleteProductImage, makePrimaryImage, uploadProductImage } from "@/actions/admin";
import { ProductEditor, type ProductDraft } from "@/components/admin/product-editor";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { asNumber, one, storagePublicUrl } from "@/lib/utils";

export const metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const [{ data: categories }, { data: product }] = await Promise.all([
    supabase.from("categories").select("id, name").order("sort_order"),
    supabase.from("products").select("*, variants:product_variants(*, inventory(quantity)), images:product_images(*)").eq("id", id).maybeSingle(),
  ]);
  if (!product) notFound();
  const variants = ((product.variants ?? []) as Array<Record<string, unknown>>).sort((a, b) => Number(a.sort_order) - Number(b.sort_order));
  const initial: ProductDraft = {
    id: product.id,
    categoryId: product.category_id,
    name: product.name,
    slug: product.slug,
    description: product.description ?? "",
    ingredients: product.ingredients ?? "",
    isPublished: product.is_published,
    isArchived: product.is_archived,
    isFeatured: product.is_featured,
    isBestSeller: product.is_best_seller,
    isSample: product.is_sample,
    variants: variants.map((variant) => ({
      id: String(variant.id),
      sku: String(variant.sku),
      name: String(variant.name),
      shadeHex: String(variant.shade_hex),
      price: asNumber(variant.price as number),
      salePrice: variant.sale_price == null ? null : asNumber(variant.sale_price as number),
      isActive: Boolean(variant.is_active),
      sortOrder: Number(variant.sort_order ?? 0),
      quantity: one(variant.inventory as { quantity: number } | { quantity: number }[])?.quantity ?? 0,
    })),
  };
  const images = ((product.images ?? []) as Array<Record<string, unknown>>).sort((a, b) => Number(b.is_primary) - Number(a.is_primary));

  return (
    <div className="space-y-10">
      <h1 className="font-display text-5xl">Edit product</h1>
      <ProductEditor categories={(categories ?? []) as Array<{ id: string; name: string }>} initial={initial} />
      <section>
        <h2 className="font-display text-3xl">Images</h2>
        <form action={uploadProductImage} className="mt-4 flex flex-wrap items-center gap-3">
          <input type="hidden" name="productId" value={id} />
          <input name="file" type="file" accept="image/jpeg,image/png,image/webp" required />
          <input name="alt" placeholder="Alt text" className="rounded-full border border-line bg-paper px-4 py-2 text-sm" />
          <Button type="submit" variant="outline">Upload</Button>
        </form>
        <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
          {images.map((image) => {
            const src = storagePublicUrl("product-media", String(image.storage_path));
            return (
              <figure key={String(image.id)} className="border border-line bg-paper p-2">
                {src ? <img src={src} alt={String(image.alt_text ?? "")} className="aspect-square w-full object-cover" /> : null}
                <div className="mt-2 flex justify-between text-xs">
                  <form action={async () => { "use server"; await makePrimaryImage(String(image.id), id); }}>
                    <button type="submit">{image.is_primary ? "Primary" : "Make primary"}</button>
                  </form>
                  <form action={async () => { "use server"; await deleteProductImage(String(image.id), String(image.storage_path), id); }}>
                    <button type="submit">Delete</button>
                  </form>
                </div>
              </figure>
            );
          })}
        </div>
      </section>
    </div>
  );
}
