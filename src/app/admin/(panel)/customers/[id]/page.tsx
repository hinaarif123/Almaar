import Link from "next/link";
import { notFound } from "next/navigation";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/constants";
import { formatDateTime, formatMoney } from "@/lib/format";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";

export const metadata = { title: "Customer" };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const settings = await getSettings();
  const { data: customer } = await supabase.from("customers").select("*").eq("id", id).maybeSingle();
  if (!customer) notFound();
  const { data: orders } = await supabase.from("orders").select("id, order_number, created_at, status, total, currency").eq("customer_id", id).order("created_at", { ascending: false });
  const list = (orders ?? []) as Array<Record<string, unknown>>;
  const spend = list.filter((order) => order.status === "delivered").reduce((sum, order) => sum + Number(order.total), 0);
  return (
    <div>
      <h1 className="font-display text-5xl">{customer.full_name}</h1>
      <p className="mt-3 text-sm leading-7">{customer.phone}<br />{customer.email || "No email"}<br />{customer.city || ""}</p>
      <p className="mt-4 text-sm">{list.length} orders · {formatMoney(spend, settings?.currency)} delivered spend · {list.filter((order) => order.status !== "cancelled").length >= 2 ? "Repeat customer" : "Not yet a repeat customer"}</p>
      <ul className="mt-8 space-y-3 text-sm">
        {list.map((order) => (
          <li key={String(order.id)} className="flex justify-between border-b border-line py-3">
            <Link href={`/admin/orders/${order.id}`}>{String(order.order_number)}</Link>
            <span>{ORDER_STATUS_LABELS[order.status as OrderStatus]} · {formatMoney(order.total as number, String(order.currency))} · {formatDateTime(String(order.created_at), settings?.timezone)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
