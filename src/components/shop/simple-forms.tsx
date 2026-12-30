"use client";

import { useActionState } from "react";
import { sendContact, submitReview, subscribeNewsletter } from "@/actions/storefront";
import { trackOrder } from "@/actions/checkout";
import type { ActionState } from "@/actions/cart";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/field";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/constants";
import { formatDateTime, formatMoney } from "@/lib/format";

function Note({ state }: { state: ActionState }) {
  if (!state.message) return null;
  return <p className={`text-sm ${state.ok ? "text-burgundy" : "text-wine"}`}>{state.message}</p>;
}

export function NewsletterForm() {
  const [state, action, pending] = useActionState(subscribeNewsletter, { ok: true, message: "" });
  return (
    <form action={action} className="mt-6 flex flex-col gap-3 sm:flex-row">
      <input className="hidden" name="company" tabIndex={-1} autoComplete="off" />
      <Input name="email" type="email" required placeholder="Email address" aria-label="Email address" className="bg-transparent text-ivory placeholder:text-ivory/40" />
      <Button type="submit" variant="ivory" disabled={pending}>{pending ? "Joining…" : "Join"}</Button>
      <div className="sm:basis-full"><Note state={state} /></div>
    </form>
  );
}

export function ContactForm() {
  const [state, action, pending] = useActionState(sendContact, { ok: true, message: "" });
  return (
    <form action={action} className="space-y-4">
      <input className="hidden" name="company" tabIndex={-1} autoComplete="off" />
      <div><Label htmlFor="fullName">Name</Label><Input id="fullName" name="fullName" required /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" /></div>
        <div><Label htmlFor="phone">Phone</Label><Input id="phone" name="phone" /></div>
      </div>
      <div><Label htmlFor="message">Message</Label><Textarea id="message" name="message" required /></div>
      <Button type="submit" disabled={pending}>{pending ? "Sending…" : "Send message"}</Button>
      <Note state={state} />
    </form>
  );
}

export function ReviewForm({ productId }: { productId: string }) {
  const [state, action, pending] = useActionState(submitReview, { ok: true, message: "" });
  return (
    <form action={action} className="mt-8 space-y-4 border-t border-line pt-8">
      <input type="hidden" name="productId" value={productId} />
      <input className="hidden" name="company" tabIndex={-1} autoComplete="off" />
      <h3 className="font-display text-3xl">Leave a review</h3>
      <div><Label htmlFor="customerName">Name</Label><Input id="customerName" name="customerName" required /></div>
      <div>
        <Label htmlFor="rating">Rating</Label>
        <select id="rating" name="rating" className="w-full rounded-2xl border border-line bg-paper px-4 py-3 text-sm" defaultValue="5">
          {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating}</option>)}
        </select>
      </div>
      <div><Label htmlFor="body">Review</Label><Textarea id="body" name="body" required minLength={10} /></div>
      <Button type="submit" disabled={pending}>{pending ? "Sending…" : "Submit review"}</Button>
      <Note state={state} />
    </form>
  );
}

type TrackResult = {
  ok: boolean;
  order_number?: string;
  status?: OrderStatus;
  payment_method?: string;
  payment_status?: string;
  tracking_number?: string | null;
  currency?: string;
  total?: number;
  created_at?: string;
  timezone?: string;
  items?: Array<{ product_name: string; variant_name: string; quantity: number }>;
  timeline?: Array<{ to_status: OrderStatus; created_at: string }>;
};

export function TrackForm() {
  const [state, action, pending] = useActionState(trackOrder, { ok: false, message: "", result: undefined as TrackResult | undefined });
  const result = state?.ok ? (state.result as TrackResult | undefined) : undefined;
  return (
    <div>
      <form action={action} className="grid gap-4 sm:grid-cols-2">
        <div><Label htmlFor="orderNumber">Order number</Label><Input id="orderNumber" name="orderNumber" required placeholder="LMAR-260316-A1B2C3" /></div>
        <div><Label htmlFor="phone">Phone number</Label><Input id="phone" name="phone" required /></div>
        <Button type="submit" disabled={pending}>{pending ? "Looking…" : "Track order"}</Button>
      </form>
      <div className="mt-4"><Note state={state} /></div>
      {result?.order_number ? (
        <div className="mt-8 border border-line bg-paper p-6">
          <p className="text-xs tracking-[0.18em] uppercase">{result.order_number}</p>
          <h2 className="mt-2 font-display text-4xl">{ORDER_STATUS_LABELS[result.status ?? "pending_confirmation"]}</h2>
          <p className="mt-2 text-sm">{formatMoney(result.total, result.currency)} · {formatDateTime(result.created_at, result.timezone)}</p>
          {result.tracking_number ? <p className="mt-2 text-sm">Tracking {result.tracking_number}</p> : null}
          <ul className="mt-6 space-y-2 text-sm">
            {result.items?.map((item, index) => (
              <li key={`${item.product_name}-${index}`}>{item.product_name} · {item.variant_name} · {item.quantity}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
