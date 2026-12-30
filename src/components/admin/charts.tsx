"use client";

import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Analytics } from "@/services/admin";
import { formatMoney } from "@/lib/format";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/constants";

const colors = ["#4B0719", "#751D37", "#C6A15B", "#D9A0A2", "#282326", "#8C4A4A"];

function Empty({ label }: { label: string }) {
  return <p className="grid h-56 place-items-center border border-dashed border-line text-sm text-charcoal/60">{label}</p>;
}

export function AnalyticsCharts({ data, currency }: { data: Analytics; currency: string }) {
  const daily = data.daily.map((row) => ({
    date: String(row.date).slice(5),
    revenue: Number(row.revenue ?? 0),
    orders: Number(row.orders ?? 0),
  }));
  const hasDaily = daily.some((row) => row.revenue > 0 || row.orders > 0);
  const monthly = data.monthly.map((row) => ({ month: String(row.month), revenue: Number(row.revenue ?? 0) }));
  const sellers = data.bestSellers.map((row) => ({ name: String(row.name), units: Number(row.units ?? 0) }));
  const categories = data.categoryRevenue.map((row) => ({ name: String(row.category), revenue: Number(row.revenue ?? 0) }));
  const statuses = data.statusDistribution.map((row) => ({
    name: ORDER_STATUS_LABELS[String(row.status) as OrderStatus] ?? String(row.status),
    count: Number(row.count ?? 0),
  }));
  const shades = data.topShades.map((row) => ({ name: `${row.shade}`, units: Number(row.units ?? 0) }));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <article className="border border-line bg-paper p-4">
        <h3 className="font-display text-2xl">Daily sales</h3>
        <p className="text-xs text-charcoal/50">Delivered revenue and orders placed.</p>
        {hasDaily ? (
          <div className="mt-4 h-64">
            <ResponsiveContainer>
              <LineChart data={daily}>
                <CartesianGrid stroke="#E6D8C8" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value, name) => name === "revenue" ? formatMoney(Number(value), currency) : value} />
                <Line dataKey="revenue" stroke="#4B0719" strokeWidth={2} dot={false} />
                <Line dataKey="orders" stroke="#C6A15B" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : <Empty label="No sales in this period." />}
      </article>
      <article className="border border-line bg-paper p-4">
        <h3 className="font-display text-2xl">Monthly revenue</h3>
        <p className="text-xs text-charcoal/50">Delivered orders only.</p>
        {monthly.length ? (
          <div className="mt-4 h-64">
            <ResponsiveContainer>
              <BarChart data={monthly}>
                <CartesianGrid stroke="#E6D8C8" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value) => formatMoney(Number(value), currency)} />
                <Bar dataKey="revenue" fill="#751D37" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <Empty label="No delivered revenue in this period." />}
      </article>
      <article className="border border-line bg-paper p-4">
        <h3 className="font-display text-2xl">Best-selling products</h3>
        <p className="text-xs text-charcoal/50">Units from confirmed, processing, shipped and delivered orders.</p>
        {sellers.length ? (
          <div className="mt-4 h-64">
            <ResponsiveContainer>
              <BarChart data={sellers} layout="vertical" margin={{ left: 24 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="units" fill="#4B0719" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <Empty label="No confirmed product sales in this period." />}
      </article>
      <article className="border border-line bg-paper p-4">
        <h3 className="font-display text-2xl">Revenue by category</h3>
        {categories.length ? (
          <div className="mt-4 h-64">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={categories} dataKey="revenue" nameKey="name" innerRadius={50} outerRadius={80}>
                  {categories.map((entry, index) => <Cell key={entry.name} fill={colors[index % colors.length]} />)}
                </Pie>
                <Tooltip formatter={(value) => formatMoney(Number(value), currency)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        ) : <Empty label="No category revenue in this period." />}
      </article>
      <article className="border border-line bg-paper p-4">
        <h3 className="font-display text-2xl">Order status</h3>
        {statuses.length ? (
          <ul className="mt-4 space-y-2 text-sm">
            {statuses.map((status) => (
              <li key={status.name} className="flex justify-between border-b border-line py-2"><span>{status.name}</span><span>{status.count}</span></li>
            ))}
          </ul>
        ) : <Empty label="No orders in this period." />}
      </article>
      <article className="border border-line bg-paper p-4">
        <h3 className="font-display text-2xl">Top shades</h3>
        {shades.length ? (
          <ul className="mt-4 space-y-2 text-sm">
            {shades.map((shade) => (
              <li key={shade.name} className="flex justify-between border-b border-line py-2"><span>{shade.name}</span><span>{shade.units}</span></li>
            ))}
          </ul>
        ) : <Empty label="No shade sales in this period." />}
      </article>
    </div>
  );
}
