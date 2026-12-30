import { AnalyticsCharts } from "@/components/admin/charts";
import { Kpi } from "@/components/admin/kpi";
import { RangeFilter } from "@/components/admin/range-filter";
import { resolveRange } from "@/lib/format";
import { getAnalytics } from "@/services/admin";
import { getSettings } from "@/services/settings";

export const metadata = { title: "Analytics" };

export default async function AnalyticsPage({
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
  const customers = data.newCustomers + data.repeatCustomers;
  return (
    <div>
      <h1 className="font-display text-5xl">Analytics</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-charcoal/70">Figures come from orders in the database. Delivered revenue is separate from placed orders. Empty charts mean there were no qualifying orders.</p>
      <div className="mt-6"><RangeFilter base="/admin/analytics" active={range.key} /></div>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <Kpi label="Average order value" money={data.averageOrderValue} currency={currency} current={data.averageOrderValue} previous={data.previousAverageOrderValue} hint="Delivered orders" />
        <Kpi label="New customers" value={String(data.newCustomers)} hint="First kept order in this period" />
        <Kpi label="Repeat customers" value={String(data.repeatCustomers)} hint={customers === 0 ? "No customer orders in this period" : "Ordered before this period as well"} />
      </div>
      <div className="mt-8">
        <AnalyticsCharts data={data} currency={currency} />
      </div>
    </div>
  );
}
