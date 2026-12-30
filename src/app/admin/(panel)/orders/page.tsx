import Link from "next/link";
import { ORDER_STATUSES, ORDER_STATUS_LABELS, PAYMENT_LABELS, PAYMENT_STATUS_LABELS, type OrderStatus } from "@/lib/constants";
import { formatDateTime, formatMoney } from "@/lib/format";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";

export const metadata = { title: "Orders" };

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const read = (key: string) => {
    const value = params[key];
    return Array.isArray(value) ? value[0] ?? "" : value ?? "";
  };
  const { supabase } = await requireAdmin();
  const settings = await getSettings();
  let query = supabase
    .from("orders")
    .select("id, order_number, created_at, full_name, phone, total, currency, payment_method, payment_status, status, order_items(id)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (read("status")) query = query.eq("status", read("status"));
  const safe = read("q").replace(/[%_,]/g, "");
  if (safe) query = query.or(`order_number.ilike.%${safe}%,full_name.ilike.%${safe}%,phone.ilike.%${safe}%`);
  const { data } = await query;
  const orders = (data ?? []) as Array<Record<string, unknown>>;

  return (
    <div>
      <h1 className="font-display text-5xl">Orders</h1>
      <form className="mt-6 flex flex-wrap gap-3" action="/admin/orders">
        <input name="q" defaultValue={read("q")} placeholder="Order, name or phone" className="rounded-full border border-line bg-paper px-4 py-2 text-sm" />
        <select name="status" defaultValue={read("status")} className="rounded-full border border-line bg-paper px-4 py-2 text-sm" aria-label="Status">
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((status) => <option key={status} value={status}>{ORDER_STATUS_LABELS[status]}</option>)}
        </select>
        <button className="rounded-full bg-burgundy px-4 py-2 text-xs tracking-[0.14em] text-ivory uppercase" type="submit">Filter</button>
      </form>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[880px] text-left text-sm">
          <thead className="text-[11px] tracking-[0.14em] uppercase">
            <tr>
              {["Order", "Date", "Customer", "Phone", "Items", "Total", "Payment", "Payment status", "Status", ""].map((heading) => <th key={heading} className="py-2 pr-3">{heading}</th>)}
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={String(order.id)} className="border-t border-line">
                <td className="py-3 pr-3">{String(order.order_number)}</td>
                <td className="pr-3">{formatDateTime(String(order.created_at), settings?.timezone)}</td>
                <td className="pr-3">{String(order.full_name)}</td>
                <td className="pr-3">{String(order.phone)}</td>
                <td className="pr-3">{Array.isArray(order.order_items) ? order.order_items.length : 0}</td>
                <td className="pr-3">{formatMoney(order.total as number, String(order.currency))}</td>
                <td className="pr-3">{PAYMENT_LABELS[order.payment_method as keyof typeof PAYMENT_LABELS]}</td>
                <td className="pr-3">{PAYMENT_STATUS_LABELS[order.payment_status as keyof typeof PAYMENT_STATUS_LABELS]}</td>
                <td className="pr-3">{ORDER_STATUS_LABELS[order.status as OrderStatus]}</td>
                <td><Link href={`/admin/orders/${order.id}`} className="text-xs tracking-[0.14em] uppercase">Open</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
        {orders.length === 0 ? <p className="mt-6 text-sm text-charcoal/70">No orders match.</p> : null}
      </div>
    </div>
  );
}
