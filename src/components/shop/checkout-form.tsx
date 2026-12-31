"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { placeOrder } from "@/actions/checkout";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/field";
import { formatMoney } from "@/lib/format";
import type { CartQuote } from "@/lib/commerce";

function PlaceButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="mt-6 w-full" disabled={disabled || pending}>
      {pending ? "Placing order…" : "Place Order"}
    </Button>
  );
}

export function CheckoutForm({ quote }: { quote: CartQuote }) {
  const [state, action] = useActionState(placeOrder, { ok: true, message: "" });
  const methods = [
    quote.codEnabled ? ["cod", "Cash on delivery"] : null,
    quote.bankTransferEnabled ? ["bank_transfer", "Bank transfer"] : null,
  ].filter((item): item is [string, string] => Boolean(item));
  const blocked = quote.empty || quote.blocked || Boolean(quote.discountError) || methods.length === 0;

  return (
    <div className="grid gap-10 lg:grid-cols-[1.15fr_0.85fr]">
      <form action={action} className="glass space-y-5 rounded-[1.75rem] p-6">
        <div className="hidden" aria-hidden="true">
          <label htmlFor="company">Company</label>
          <input id="company" name="company" tabIndex={-1} autoComplete="off" />
        </div>
        <div>
          <Label htmlFor="fullName">Full name</Label>
          <Input id="fullName" name="fullName" required autoComplete="name" />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="phone">Phone number</Label>
            <Input id="phone" name="phone" required autoComplete="tel" placeholder="03xx or +92" />
          </div>
          <div>
            <Label htmlFor="email">Email, optional</Label>
            <Input id="email" name="email" type="email" autoComplete="email" />
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="city">City</Label>
            <Input id="city" name="city" required autoComplete="address-level2" />
          </div>
          <div>
            <Label htmlFor="postalCode">Postal code, optional</Label>
            <Input id="postalCode" name="postalCode" autoComplete="postal-code" />
          </div>
        </div>
        <div>
          <Label htmlFor="address">Complete delivery address</Label>
          <Textarea id="address" name="address" required autoComplete="street-address" />
        </div>
        <div>
          <Label htmlFor="notes">Order notes, optional</Label>
          <Textarea id="notes" name="notes" />
        </div>
        <fieldset>
          <legend className="mb-3 text-xs tracking-[0.16em] uppercase">Payment method</legend>
          <div className="grid gap-3">
            {methods.map(([value, label], index) => (
              <label key={value} className="glass-input flex items-start gap-3 rounded-2xl px-4 py-3 text-sm">
                <input type="radio" name="paymentMethod" value={value} defaultChecked={index === 0} className="mt-1" />
                <span>
                  {label}
                  {value === "cod" ? <span className="mt-1 block text-charcoal/60">Pay when the order arrives. Available for Pakistan.</span> : null}
                </span>
              </label>
            ))}
          </div>
          {quote.bankTransferEnabled && quote.bankTransferInstructions ? (
            <p className="mt-3 text-sm leading-6 whitespace-pre-wrap text-charcoal/70">{quote.bankTransferInstructions}</p>
          ) : null}
        </fieldset>
        {state && !state.ok ? <p className="text-sm text-wine">{state.message}</p> : null}
        {quote.discountError ? <p className="text-sm text-wine">{quote.discountError}</p> : null}
        <PlaceButton disabled={blocked} />
      </form>
      <aside className="glass h-fit rounded-[1.75rem] p-6">
        <h2 className="font-display text-3xl">Order summary</h2>
        <ul className="mt-6 space-y-4 text-sm">
          {quote.lines.map((line) => (
            <li key={line.itemId} className="flex justify-between gap-4">
              <span>
                {line.productName}
                <span className="mt-1 flex items-center gap-2 text-charcoal/60">
                  {line.shadeHex ? <span className="inline-block h-3 w-3 rounded-full border border-charcoal/15" style={{ background: line.shadeHex }} /> : null}
                  {line.pairedShadeHex ? <span className="inline-block h-3 w-3 rounded-full border border-charcoal/15" style={{ background: line.pairedShadeHex }} /> : null}
                  {line.variantName} · {line.quantity}
                </span>
              </span>
              <span>{formatMoney(line.lineTotal, quote.currency)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-6 space-y-2 border-t border-line pt-4 text-sm">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatMoney(quote.subtotal, quote.currency)}</dd></div>
          <div className="flex justify-between"><dt>Shipping</dt><dd>{formatMoney(quote.shippingAmount, quote.currency)}</dd></div>
          <div className="flex justify-between"><dt>Discount</dt><dd>{formatMoney(quote.discountAmount, quote.currency)}</dd></div>
          <div className="flex justify-between pt-2 text-base"><dt>Total</dt><dd>{formatMoney(quote.total, quote.currency)}</dd></div>
        </dl>
      </aside>
    </div>
  );
}
