import { Kpi } from "@/components/admin/kpi";
import { RangeFilter } from "@/components/admin/range-filter";
import { resolveRange } from "@/lib/format";
import { getAnalytics } from "@/services/admin";
import { getSettings } from "@/services/settings";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const read = (key: string) => {
    const value = params[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const settings = await getSettings();
  const range = resolveRange({ range: read("range"), from: read("from"), to: read("to") }, settings?.timezone);
  const data = await getAnalytics(range.from, range.to);
  const currency = settings?.currency ?? "PKR";
  return (
    <div>
      <h1 className="font-display text-5xl">Overview</h1>
      <p className="mt-2 text-sm text-charcoal/70">{range.label}. Revenue is delivered orders only. Pending orders are not counted as sales.</p>
      <div className="mt-6"><RangeFilter base="/admin" active={range.key} /></div>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Total revenue" money={data.revenue} currency={currency} current={data.revenue} previous={data.previousRevenue} />
        <Kpi label="Total orders" value={String(data.ordersPlaced)} current={data.ordersPlaced} previous={data.previousOrdersPlaced} hint="Placed in this period" />
        <Kpi label="Pending orders" value={String(data.pendingOpen)} hint="Open now, any date" />
        <Kpi label="Confirmed" value={String(data.confirmed)} hint="Placed in this period" />
        <Kpi label="Delivered" value={String(data.delivered)} current={data.deliveredOrders} previous={data.previousDelivered} />
        <Kpi label="Cancelled" value={String(data.cancelled)} />
        <Kpi label="Total products" value={String(data.productCount)} hint="Not archived" />
        <Kpi label="Low stock" value={String(data.lowStockCount)} hint="Variants at or below the threshold" />
      </div>
    </div>
  );
}
