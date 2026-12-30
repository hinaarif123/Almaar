import Link from "next/link";
import { archiveProduct, saveCategory } from "@/actions/admin";
import { LipDuoEditor } from "@/components/admin/lip-duo-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { formatMoney } from "@/lib/format";
import { requireAdmin } from "@/lib/auth";
import { asNumber, one, unitPrice } from "@/lib/utils";
import { getSettings } from "@/services/settings";

export const metadata = { title: "Products" };

export default async function ProductsPage() {
  const { supabase } = await requireAdmin();
  const settings = await getSettings();
  const [{ data }, bundleResult] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, slug, is_published, is_archived, is_sample, category:categories(name), variants:product_variants(price, sale_price, is_active, inventory(quantity))")
      .order("updated_at", { ascending: false }),
    supabase
      .from("bundles")
      .select("name, description, price, is_published")
      .eq("slug", "lmar-lip-duo")
      .maybeSingle(),
  ]);
  const products = (data ?? []) as Array<Record<string, unknown>>;
  const bundle = bundleResult.data;

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <h1 className="font-display text-5xl">Products</h1>
        <Button asChild><Link href="/admin/products/new">Add product</Link></Button>
      </div>
      <form action={saveCategory} className="mt-6 grid gap-3 border border-line bg-paper p-4 md:grid-cols-4">
        <Input name="name" placeholder="New category" required aria-label="Category name" />
        <Input name="slug" placeholder="category-slug" required aria-label="Category slug" />
        <Input name="description" placeholder="Description" aria-label="Category description" />
        <Button type="submit" variant="outline">Add category</Button>
      </form>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-[11px] tracking-[0.14em] uppercase"><tr><th className="py-2">Product</th><th>Category</th><th>From</th><th>Stock</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {products.map((product) => {
              const variants = (product.variants as Array<Record<string, unknown>> | null) ?? [];
              const active = variants.filter((variant) => variant.is_active);
              const prices = active.map((variant) => unitPrice(asNumber(variant.price as number), variant.sale_price == null ? null : asNumber(variant.sale_price as number)));
              const stock = active.reduce((sum, variant) => sum + (one(variant.inventory as { quantity: number } | { quantity: number }[])?.quantity ?? 0), 0);
              const category = one(product.category as { name: string } | { name: string }[]);
              return (
                <tr key={String(product.id)} className="border-t border-line">
                  <td className="py-3">{String(product.name)}{product.is_sample ? " · Sample" : ""}</td>
                  <td>{category?.name ?? "—"}</td>
                  <td>{prices.length ? formatMoney(Math.min(...prices), settings?.currency) : "—"}</td>
                  <td>{stock}</td>
                  <td>{product.is_archived ? "Archived" : product.is_published ? "Published" : "Draft"}</td>
                  <td className="space-x-3">
                    <Link href={`/admin/products/${product.id}`}>Edit</Link>
                    <form className="inline" action={async () => {
                      "use server";
                      await archiveProduct(String(product.id), !product.is_archived);
                    }}>
                      <button type="submit">{product.is_archived ? "Restore" : "Archive"}</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {bundleResult.error ? (
        <p className="mt-8 text-sm">Run the catalogue migration before managing the Lip Duo.</p>
      ) : bundle ? (
        <LipDuoEditor
          bundle={{
            name: String(bundle.name),
            description: bundle.description ? String(bundle.description) : "",
            price: bundle.price == null ? "" : String(bundle.price),
            isPublished: Boolean(bundle.is_published),
          }}
        />
      ) : (
        <p className="mt-8 text-sm">The Lip Duo appears after the catalogue seed.</p>
      )}
    </div>
  );
}
