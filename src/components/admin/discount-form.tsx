"use client";

import { useState, useTransition } from "react";
import { saveDiscount, setDiscountActive } from "@/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

type Discount = {
  id: string;
  code: string;
  discountType: "percentage" | "fixed";
  value: number;
  minOrderValue: number | null;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  startsAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
  usedCount: number;
};

export function DiscountManager({ discounts }: { discounts: Discount[] }) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-8">
      <form className="grid gap-3 border border-line bg-paper p-4 md:grid-cols-4" onSubmit={(event) => {
        event.preventDefault();
        const formElement = event.currentTarget;
        const form = new FormData(formElement);
        start(async () => {
          const result = await saveDiscount({
            code: String(form.get("code")),
            discountType: String(form.get("discountType")),
            value: Number(form.get("value")),
            minOrderValue: form.get("minOrderValue") ? Number(form.get("minOrderValue")) : null,
            usageLimit: form.get("usageLimit") ? Number(form.get("usageLimit")) : null,
            perCustomerLimit: form.get("perCustomerLimit") ? Number(form.get("perCustomerLimit")) : null,
            startsAt: String(form.get("startsAt") || "") || null,
            expiresAt: String(form.get("expiresAt") || "") || null,
            isActive: true,
          });
          setMessage(result.message);
          if (result.ok) formElement.reset();
        });
      }}>
        <Input name="code" placeholder="Code" required aria-label="Code" />
        <select name="discountType" className="rounded-2xl border border-line bg-paper px-3" aria-label="Type"><option value="percentage">Percentage</option><option value="fixed">Fixed amount</option></select>
        <Input name="value" type="number" step="0.01" min="1" placeholder="Value" required aria-label="Value" />
        <Input name="minOrderValue" type="number" min="0" placeholder="Minimum subtotal" aria-label="Minimum subtotal" />
        <Input name="usageLimit" type="number" min="1" placeholder="Usage limit" aria-label="Usage limit" />
        <Input name="perCustomerLimit" type="number" min="1" placeholder="Per phone" aria-label="Per customer limit" />
        <Input name="startsAt" type="datetime-local" aria-label="Starts" />
        <Input name="expiresAt" type="datetime-local" aria-label="Expires" />
        <Button type="submit" disabled={pending}>Add code</Button>
      </form>
      {message ? <p className="text-sm">{message}</p> : null}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs tracking-[0.14em] uppercase"><tr><th className="py-2">Code</th><th>Value</th><th>Used</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {discounts.map((discount) => (
              <tr key={discount.id} className="border-t border-line">
                <td className="py-3">{discount.code}</td>
                <td>{discount.discountType === "percentage" ? `${discount.value}%` : discount.value}</td>
                <td>{discount.usedCount}{discount.usageLimit ? ` / ${discount.usageLimit}` : ""}</td>
                <td>{discount.isActive ? "Active" : "Paused"}</td>
                <td><button type="button" className="text-xs tracking-[0.14em] uppercase" onClick={() => start(async () => setMessage((await setDiscountActive(discount.id, !discount.isActive)).message))}>{discount.isActive ? "Pause" : "Activate"}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        {discounts.length === 0 ? <p className="mt-4 text-sm text-charcoal/70">No discount codes yet.</p> : null}
      </div>
    </div>
  );
}
