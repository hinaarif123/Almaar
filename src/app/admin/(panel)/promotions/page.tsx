import { DiscountManager } from "@/components/admin/discount-form";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "Promotions" };

export default async function PromotionsPage() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("discount_codes").select("*").order("created_at", { ascending: false });
  const discounts = ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id),
    code: String(row.code),
    discountType: row.discount_type as "percentage" | "fixed",
    value: Number(row.value),
    minOrderValue: row.min_order_value == null ? null : Number(row.min_order_value),
    usageLimit: row.usage_limit == null ? null : Number(row.usage_limit),
    perCustomerLimit: row.per_customer_limit == null ? null : Number(row.per_customer_limit),
    startsAt: row.starts_at ? String(row.starts_at) : null,
    expiresAt: row.expires_at ? String(row.expires_at) : null,
    isActive: Boolean(row.is_active),
    usedCount: Number(row.used_count ?? 0),
  }));
  return (
    <div>
      <h1 className="font-display text-5xl">Promotions</h1>
      <p className="mt-2 mb-6 max-w-2xl text-sm text-charcoal/70">Codes are checked on the server against the live subtotal, dates, usage limit and per-phone limit. A paused or expired code cannot be redeemed.</p>
      <DiscountManager discounts={discounts} />
    </div>
  );
}
