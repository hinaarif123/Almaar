import "server-only";
import { requireAdmin } from "@/lib/auth";
import { asNumber } from "@/lib/utils";

export async function getAnalytics(from: string, to: string) {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.rpc("admin_analytics", { p_from: from, p_to: to });
  if (error) throw new Error(error.message);
  const raw = (data ?? {}) as Record<string, unknown>;
  const revenue = asNumber(raw.revenue as number | string);
  const previousRevenue = asNumber(raw.previous_revenue as number | string);
  const deliveredOrders = asNumber(raw.delivered_orders as number);
  const previousDelivered = asNumber(raw.previous_delivered_orders as number);
  return {
    revenue,
    previousRevenue,
    deliveredOrders,
    previousDelivered,
    ordersPlaced: asNumber(raw.orders_placed as number),
    previousOrdersPlaced: asNumber(raw.previous_orders_placed as number),
    pendingConfirmation: asNumber(raw.pending_confirmation as number),
    pendingOpen: asNumber(raw.pending_confirmation_open as number),
    confirmed: asNumber(raw.confirmed as number),
    processing: asNumber(raw.processing as number),
    shipped: asNumber(raw.shipped as number),
    delivered: asNumber(raw.delivered as number),
    cancelled: asNumber(raw.cancelled as number),
    returned: asNumber(raw.returned as number),
    productCount: asNumber(raw.product_count as number),
    lowStockCount: asNumber(raw.low_stock_count as number),
    averageOrderValue: deliveredOrders > 0 ? revenue / deliveredOrders : 0,
    previousAverageOrderValue: previousDelivered > 0 ? previousRevenue / previousDelivered : 0,
    daily: (raw.daily as Array<Record<string, unknown>> | null) ?? [],
    monthly: (raw.monthly as Array<Record<string, unknown>> | null) ?? [],
    bestSellers: (raw.best_sellers as Array<Record<string, unknown>> | null) ?? [],
    categoryRevenue: (raw.category_revenue as Array<Record<string, unknown>> | null) ?? [],
    statusDistribution: (raw.status_distribution as Array<Record<string, unknown>> | null) ?? [],
    topShades: (raw.top_shades as Array<Record<string, unknown>> | null) ?? [],
    newCustomers: asNumber(raw.new_customers as number),
    repeatCustomers: asNumber(raw.repeat_customers as number),
    timezone: String(raw.timezone ?? "Asia/Karachi"),
  };
}

export type Analytics = Awaited<ReturnType<typeof getAnalytics>>;

export async function adminClient() {
  return requireAdmin();
}
