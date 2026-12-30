import Link from "next/link";
import { formatMoney } from "@/lib/format";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";

export const metadata = { title: "Customers" };

export default async function CustomersPage() {
  const { supabase } = await requireAdmin();
  const settings = await getSettings();
  const { data } = await supabase.from("customer_summaries").select("*").order("created_at", { ascending: false });
  const customers = (data ?? []) as Array<Record<string, unknown>>;
  return (
    <div>
      <h1 className="font-display text-5xl">Customers</h1>
      <p className="mt-2 text-sm text-charcoal/70">Lifetime spend counts delivered orders. A repeat customer has two or more orders that were not cancelled.</p>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-[11px] tracking-[0.14em] uppercase"><tr><th className="py-2">Name</th><th>Phone</th><th>Orders</th><th>Delivered spend</th><th>Repeat</th><th></th></tr></thead>
          <tbody>
            {customers.map((customer) => (
              <tr key={String(customer.id)} className="border-t border-line">
                <td className="py-3">{String(customer.full_name)}</td>
                <td>{String(customer.phone)}</td>
                <td>{String(customer.order_count)}</td>
                <td>{formatMoney(customer.lifetime_spend as number, settings?.currency)}</td>
                <td>{customer.is_repeat ? "Yes" : "No"}</td>
                <td><Link href={`/admin/customers/${customer.id}`}>View</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
        {customers.length === 0 ? <p className="mt-6 text-sm">No customers yet. A customer record is created when an order is placed.</p> : null}
      </div>
    </div>
  );
}
