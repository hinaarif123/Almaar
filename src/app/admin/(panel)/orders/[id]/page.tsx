import { notFound } from "next/navigation";
import { OrderManager } from "@/components/admin/order-manager";
import { ORDER_STATUS_LABELS, PAYMENT_LABELS, type OrderStatus } from "@/lib/constants";
import { formatDateTime, formatMoney } from "@/lib/format";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";

export const metadata = { title: "Order" };

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const settings = await getSettings();
  const { data } = await supabase
    .from("orders")
    .select("*, order_items(*), order_status_history(*)")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const items = (data.order_items ?? []) as Array<Record<string, unknown>>;
  const history = ((data.order_status_history ?? []) as Array<Record<string, unknown>>).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const zone = settings?.timezone;

  return (
    <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
      <div>
        <p className="text-xs tracking-[0.18em] uppercase">{ORDER_STATUS_LABELS[data.status as OrderStatus]}</p>
        <h1 className="mt-2 font-display text-5xl">{data.order_number}</h1>
        <p className="mt-2 text-sm text-charcoal/70">{formatDateTime(data.created_at, zone)}</p>
        <section className="mt-8">
          <h2 className="font-display text-3xl">Customer</h2>
          <p className="mt-2 text-sm leading-7">{data.full_name}<br />{data.phone}<br />{data.email || "No email"}<br />{data.address_line}<br />{data.city} {data.postal_code} · {data.country_code}</p>
          {data.customer_notes ? <p className="mt-3 text-sm">Note: {data.customer_notes}</p> : null}
        </section>
        <section className="mt-8">
          <h2 className="font-display text-3xl">Items</h2>
          <ul className="mt-3 space-y-3 text-sm">
            {items.map((item) => (
              <li key={String(item.id)} className="flex justify-between gap-4 border-b border-line pb-3">
                <span>
                  <span className="mr-2 inline-block h-3 w-3 rounded-full align-middle" style={{ background: String(item.shade_hex ?? "#ddd") }} />
                  {String(item.product_name)} · {String(item.variant_name)}
                  <span className="block text-charcoal/50">{String(item.sku)} · {String(item.quantity)} × {formatMoney(item.unit_price as number, data.currency)}</span>
                </span>
                <span>{formatMoney(item.line_total as number, data.currency)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm">Shipping {formatMoney(data.shipping_amount, data.currency)} · Discount {formatMoney(data.discount_amount, data.currency)} · Total {formatMoney(data.total, data.currency)}</p>
          <p className="mt-1 text-sm">{PAYMENT_LABELS[data.payment_method as keyof typeof PAYMENT_LABELS]} · {data.payment_status}</p>
        </section>
        <section className="mt-8">
          <h2 className="font-display text-3xl">Timeline</h2>
          <ol className="mt-4 space-y-4 border-l border-gold/60 pl-4">
            {history.map((entry) => (
              <li key={String(entry.id)}>
                <p className="text-sm">{entry.from_status ? `${ORDER_STATUS_LABELS[entry.from_status as OrderStatus] ?? entry.from_status} → ` : ""}{ORDER_STATUS_LABELS[entry.to_status as OrderStatus] ?? entry.to_status}</p>
                <p className="text-xs text-charcoal/60">{formatDateTime(String(entry.created_at), zone)} · {entry.actor_email ? String(entry.actor_email) : "Customer checkout"}</p>
                {entry.note ? <p className="text-sm">{String(entry.note)}</p> : null}
              </li>
            ))}
          </ol>
        </section>
      </div>
      <aside className="h-fit border border-line bg-paper p-5">
        <h2 className="font-display text-3xl">Update</h2>
        <div className="mt-4">
          <OrderManager
            orderId={data.id}
            status={data.status as OrderStatus}
            tracking={data.tracking_number ?? ""}
            notes={data.internal_notes ?? ""}
            paymentStatus={data.payment_status}
          />
        </div>
      </aside>
    </div>
  );
}
