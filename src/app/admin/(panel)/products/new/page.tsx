import { ProductEditor } from "@/components/admin/product-editor";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "New product" };

export default async function NewProductPage() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("categories").select("id, name").order("sort_order");
  return (
    <div>
      <h1 className="font-display text-5xl">New product</h1>
      <p className="mt-2 mb-8 text-sm text-charcoal/70">Save the product first, then add photographs on the edit screen. Leave ingredients empty until you have the real list.</p>
      <ProductEditor categories={(data ?? []) as Array<{ id: string; name: string }>} />
    </div>
  );
}
