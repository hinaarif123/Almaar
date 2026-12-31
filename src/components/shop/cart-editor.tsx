"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { applyDiscount, changeCartShade, updateCartQuantity } from "@/actions/cart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { CatalogueImage } from "@/components/shop/catalogue-image";
import { formatMoney } from "@/lib/format";
import type { CartQuote } from "@/lib/commerce";
import type { Shade } from "@/services/catalog";

export function CartEditor({
  quote,
  shadesByProduct,
}: {
  quote: CartQuote;
  shadesByProduct: Record<string, Shade[]>;
}) {
  const [message, setMessage] = useState<string | null>(quote.discountError);
  const [pending, start] = useTransition();
  const [discountState, discountAction] = useActionState(applyDiscount, { ok: true, message: "" });

  return (
    <div className="grid gap-10 lg:grid-cols-[1.4fr_0.8fr]">
      <div className="space-y-6">
        {quote.blocked ? <p className="text-sm text-wine">A selected shade does not have enough stock for everything in the cart.</p> : null}
        {quote.lines.map((line) => {
          const shades = line.kind === "product" && line.productId ? shadesByProduct[line.productId] ?? [] : [];
          return (
            <article key={line.itemId} className="glass grid grid-cols-[88px_1fr] gap-4 rounded-[1.5rem] p-4 sm:grid-cols-[112px_1fr]">
              <div className="aspect-[4/5] overflow-hidden rounded-[1.1rem] bg-paper" style={{ background: line.shadeHex ?? "#F6EBDD" }}>
                <CatalogueImage path={line.imagePath} alt="" className="h-full w-full object-cover" />
              </div>
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl">{line.productName}</h2>
                    <p className="mt-1 flex items-center gap-2 text-sm text-charcoal/70">
                      {line.shadeHex ? <span className="inline-block h-3 w-3 rounded-full border border-charcoal/15" style={{ background: line.shadeHex }} /> : null}
                      {line.pairedShadeHex ? <span className="inline-block h-3 w-3 rounded-full border border-charcoal/15" style={{ background: line.pairedShadeHex }} /> : null}
                      {line.variantName}
                    </p>
                    {!line.purchasable ? <p className="mt-1 text-sm text-wine">This shade is no longer available at this quantity.</p> : null}
                  </div>
                  <p className="text-sm">{formatMoney(line.lineTotal, quote.currency)}</p>
                </div>
                {shades.length > 1 ? (
                  <label className="mt-3 block text-xs tracking-[0.14em] uppercase">
                    Shade
                    <select
                      className="glass-input mt-2 w-full rounded-2xl px-3 py-2 text-sm normal-case"
                      value={line.variantId}
                      onChange={(event) => {
                        start(async () => {
                          const result = await changeCartShade(line.itemId, event.target.value);
                          setMessage(result?.message ?? null);
                        });
                      }}
                    >
                      {shades.map((shade) => (
                        <option key={shade.id} value={shade.id}>{shade.name}</option>
                      ))}
                    </select>
                  </label>
                ) : null}
                <div className="mt-3 flex items-center gap-3">
                  <button type="button" className="glass-input h-8 w-8 rounded-full" onClick={() => start(async () => setMessage((await updateCartQuantity(line.itemId, line.quantity - 1))?.message ?? null))} aria-label="Decrease">–</button>
                  <span className="text-sm">{line.quantity}</span>
                  <button type="button" className="glass-input h-8 w-8 rounded-full" onClick={() => start(async () => setMessage((await updateCartQuantity(line.itemId, line.quantity + 1))?.message ?? null))} aria-label="Increase">+</button>
                  <button type="button" className="text-xs tracking-[0.14em] uppercase" onClick={() => start(async () => setMessage((await updateCartQuantity(line.itemId, 0))?.message ?? null))}>Remove</button>
                </div>
              </div>
            </article>
          );
        })}
        <Link href="/shop" className="inline-block text-xs tracking-[0.18em] uppercase">Continue shopping</Link>
      </div>
      <aside className="glass h-fit rounded-[1.75rem] p-6">
        <h2 className="font-display text-3xl">Summary</h2>
        <dl className="mt-6 space-y-3 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatMoney(quote.subtotal, quote.currency)}</dd></div>
          <div className="flex justify-between"><dt>Discount</dt><dd>{formatMoney(quote.discountAmount, quote.currency)}</dd></div>
          <div className="flex justify-between"><dt>Shipping</dt><dd>{quote.shippingAmount === 0 ? "Complimentary" : formatMoney(quote.shippingAmount, quote.currency)}</dd></div>
          <div className="flex justify-between border-t border-line pt-3 text-base"><dt>Total</dt><dd>{formatMoney(quote.total, quote.currency)}</dd></div>
        </dl>
        {quote.freeShippingThreshold > 0 && quote.amountUntilFreeShipping > 0 ? (
          <p className="mt-4 text-sm text-charcoal/70">{formatMoney(quote.amountUntilFreeShipping, quote.currency)} away from complimentary shipping.</p>
        ) : null}
        <form action={discountAction} className="mt-6 flex gap-2">
          <Input name="code" defaultValue={quote.discountCode ?? ""} placeholder="Discount code" aria-label="Discount code" />
          <Button type="submit" variant="outline" size="sm">Apply</Button>
        </form>
        {discountState.message ? <p className="mt-3 text-sm text-wine">{discountState.message}</p> : null}
        {message ? <p className="mt-3 text-sm text-wine">{message}</p> : null}
        <Button asChild className="mt-6 w-full" disabled={pending}>
          <Link href="/checkout">Proceed to checkout</Link>
        </Button>
      </aside>
    </div>
  );
}
