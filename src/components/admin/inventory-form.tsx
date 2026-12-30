"use client";

import { useState, useTransition } from "react";
import { adjustInventory } from "@/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

export function InventoryForm({ variants }: { variants: Array<{ id: string; label: string }> }) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="grid gap-3 border border-line bg-paper p-4 md:grid-cols-[1.4fr_0.6fr_1fr_auto]" onSubmit={(event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      start(async () => {
        const result = await adjustInventory({
          variantId: String(form.get("variantId")),
          delta: Number(form.get("delta")),
          note: String(form.get("note")),
        });
        setMessage(result.message);
      });
    }}>
      <select name="variantId" className="rounded-2xl border border-line bg-paper px-3" aria-label="Variant" required>
        {variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.label}</option>)}
      </select>
      <Input name="delta" type="number" required placeholder="+ or -" aria-label="Quantity change" />
      <Input name="note" required placeholder="Reason" aria-label="Reason" />
      <Button type="submit" disabled={pending || variants.length === 0}>Adjust</Button>
      {message ? <p className="text-sm md:col-span-4">{message}</p> : null}
    </form>
  );
}
