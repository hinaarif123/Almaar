import { InventoryForm } from "@/components/admin/inventory-form";
import { formatDateTime } from "@/lib/format";
import { requireAdmin } from "@/lib/auth";
import { one } from "@/lib/utils";
import { getSettings } from "@/services/settings";

export const metadata = { title: "Inventory" };

export default async function InventoryPage() {
  const { supabase } = await requireAdmin();
  const settings = await getSettings();
  const threshold = settings?.lowStockThreshold ?? 5;
  const [{ data: variants }, { data: movements }] = await Promise.all([
    supabase.from("product_variants").select("id, sku, name, shade_hex, is_active, product:products(name, is_archived), inventory(quantity)").order("sku"),
    supabase.from("inventory_movements").select("id, quantity_delta, quantity_after, reason, note, actor_email, created_at, variant:product_variants(sku)").order("created_at", { ascending: false }).limit(40),
  ]);
  const rows = ((variants ?? []) as Array<Record<string, unknown>>).map((variant) => {
    const product = one(variant.product as { name: string; is_archived: boolean } | Array<{ name: string; is_archived: boolean }>);
    const inventory = one(variant.inventory as { quantity: number } | Array<{ quantity: number }>);
    return {
      id: String(variant.id),
      sku: String(variant.sku),
      name: String(variant.name),
      hex: String(variant.shade_hex),
      product: product?.name ?? "Product",
      archived: Boolean(product?.is_archived),
      active: Boolean(variant.is_active),
      quantity: inventory?.quantity ?? 0,
    };
  });

  return (
    <div>
      <h1 className="font-display text-5xl">Inventory</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-charcoal/70">Stock is deducted when an order is placed and restored if that order is cancelled or returned. Adjustments need a reason and are kept in the movement log. Quantity cannot fall below zero.</p>
      <div className="mt-6"><InventoryForm variants={rows.filter((row) => row.active && !row.archived).map((row) => ({ id: row.id, label: `${row.product} · ${row.name} · ${row.sku}` }))} /></div>
      <div className="mt-8 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-[11px] tracking-[0.14em] uppercase"><tr><th className="py-2">SKU</th><th>Product</th><th>Shade</th><th>Stock</th><th>State</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-line">
                <td className="py-3">{row.sku}</td>
                <td>{row.product}</td>
                <td><span className="mr-2 inline-block h-3 w-3 rounded-full" style={{ background: row.hex }} />{row.name}</td>
                <td>{row.quantity}</td>
                <td>{row.quantity === 0 ? "Out of stock" : row.quantity <= threshold ? "Low stock" : "In stock"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2 className="mt-10 font-display text-3xl">Movement history</h2>
      <ul className="mt-4 space-y-3 text-sm">
        {((movements ?? []) as Array<Record<string, unknown>>).map((movement) => {
          const variant = one(movement.variant as { sku: string } | Array<{ sku: string }>);
          return (
            <li key={String(movement.id)} className="border-b border-line pb-3">
              {variant?.sku ?? "SKU"} · {String(movement.reason)} · {Number(movement.quantity_delta) > 0 ? "+" : ""}{String(movement.quantity_delta)} → {String(movement.quantity_after)}
              <span className="block text-charcoal/60">{formatDateTime(String(movement.created_at), settings?.timezone)} · {movement.actor_email ? String(movement.actor_email) : "System"} · {movement.note ? String(movement.note) : ""}</span>
            </li>
          );
        })}
        {(movements ?? []).length === 0 ? <li>No movements yet.</li> : null}
      </ul>
    </div>
  );
}
