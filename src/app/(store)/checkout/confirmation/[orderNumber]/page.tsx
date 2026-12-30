import Link from "next/link";
import { notFound } from "next/navigation";
import { ORDER_STATUS_LABELS, PAYMENT_LABELS, type OrderStatus } from "@/lib/constants";
import { formatMoney } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSettings } from "@/services/settings";

export const metadata = { title: "Order confirmed" };

export default async function ConfirmationPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { orderNumber } = await params;
  const query = await searchParams;
  const token = Array.isArray(query.token) ? query.token[0] : query.token;
  if (!token) notFound();
  const admin = createAdminClient();
  if (!admin) notFound();
  const { data } = await admin
    .from("orders")
    .select("order_number, status, payment_method, payment_status, subtotal, discount_amount, shipping_amount, total, currency, full_name, city, order_items(product_name, variant_name, quantity, line_total, shade_hex)")
    .eq("order_number", orderNumber)
    .eq("access_token", token)
    .maybeSingle();
  if (!data) notFound();
  const settings = await getSettings();
  const items = (data.order_items ?? []) as Array<Record<string, unknown>>;
  const method = data.payment_method as keyof typeof PAYMENT_LABELS;

  return (
    <div className="mx-auto max-w-3xl px-5 py-16">
      <p className="text-xs tracking-[0.22em] uppercase">Order received</p>
      <h1 className="mt-3 font-display text-6xl">{data.order_number}</h1>
      <p className="mt-4 text-sm leading-7">
        Thank you, {data.full_name}. This order is {ORDER_STATUS_LABELS[data.status as OrderStatus]}. It is not treated as confirmed until the studio accepts it. Keep this page or the order number. We use your phone number if delivery details need a check. A confirmation email is not sent automatically.
      </p>
      <div className="mt-8 border border-line bg-paper p-6">
        <ul className="space-y-3 text-sm">
          {items.map((item, index) => (
            <li key={index} className="flex justify-between gap-4">
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full" style={{ background: String(item.shade_hex ?? "#ddd") }} />
                {String(item.product_name)} · {String(item.variant_name)} · {String(item.quantity)}
              </span>
              <span>{formatMoney(item.line_total as number, String(data.currency))}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-6 space-y-2 border-t border-line pt-4 text-sm">
          <div className="flex justify-between"><dt>Shipping</dt><dd>{formatMoney(data.shipping_amount as number, String(data.currency))}</dd></div>
          <div className="flex justify-between"><dt>Total</dt><dd>{formatMoney(data.total as number, String(data.currency))}</dd></div>
          <div className="flex justify-between"><dt>Payment</dt><dd>{PAYMENT_LABELS[method]}</dd></div>
          <div className="flex justify-between"><dt>City</dt><dd>{data.city}</dd></div>
        </dl>
        {method === "bank_transfer" && settings?.bankTransferInstructions ? (
          <p className="mt-4 text-sm leading-6 whitespace-pre-wrap">{settings.bankTransferInstructions}</p>
        ) : null}
      </div>
      <Link href="/shop" className="mt-8 inline-block text-xs tracking-[0.18em] uppercase">Continue shopping</Link>
    </div>
  );
}
