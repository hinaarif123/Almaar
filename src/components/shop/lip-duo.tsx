"use client";

import { useState } from "react";
import { useActionState } from "react";
import { addBundleToCart } from "@/actions/cart";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/format";
import type { CatalogueProduct } from "@/services/catalog";

function ShadePicker({
  label,
  shades,
  selectedId,
  onSelect,
}: {
  label: string;
  shades: CatalogueProduct["shades"];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const selected = shades.find((shade) => shade.id === selectedId);
  return (
    <div>
      <p className="text-xs tracking-[0.18em] uppercase">{label}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {shades.map((shade) => (
          <button
            key={shade.id}
            type="button"
            aria-pressed={shade.id === selectedId}
            disabled={shade.quantity < 1}
            onClick={() => onSelect(shade.id)}
            className={`flex items-center gap-2 rounded-full border px-2 py-1 pr-3 text-left text-xs disabled:cursor-not-allowed disabled:opacity-40 ${shade.id === selectedId ? "border-burgundy" : "border-line"}`}
          >
            <span className="h-7 w-7 rounded-full border border-charcoal/10" style={{ background: shade.shadeHex }} />
            <span>
              {shade.name}
              {shade.quantity < 1 ? <span className="block text-[10px] tracking-[0.14em] uppercase">Sold out</span> : null}
            </span>
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-charcoal/70">{selected?.name}</p>
    </div>
  );
}

export function LipDuoPanel({
  bundleId,
  name,
  description,
  price,
  currency,
  gloss,
  liner,
  initialGlossId,
  initialLinerId,
}: {
  bundleId: string;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  gloss: CatalogueProduct;
  liner: CatalogueProduct;
  initialGlossId?: string;
  initialLinerId?: string;
}) {
  const glossDefault = gloss.shades.find((shade) => shade.id === initialGlossId && shade.quantity > 0) ?? gloss.shades.find((shade) => shade.quantity > 0);
  const linerDefault = liner.shades.find((shade) => shade.id === initialLinerId && shade.quantity > 0) ?? liner.shades.find((shade) => shade.quantity > 0);
  const [glossId, setGlossId] = useState(glossDefault?.id ?? "");
  const [linerId, setLinerId] = useState(linerDefault?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [state, action] = useActionState(addBundleToCart, { ok: true, message: "" });
  const glossShade = gloss.shades.find((shade) => shade.id === glossId);
  const linerShade = liner.shades.find((shade) => shade.id === linerId);
  const max = Math.min(10, glossShade?.quantity ?? 0, linerShade?.quantity ?? 0);
  const ready = Boolean(glossShade && linerShade && max > 0);

  return (
    <form action={action} className="border border-line bg-paper p-6 md:p-8">
      <input type="hidden" name="bundleId" value={bundleId} />
      <input type="hidden" name="glossVariantId" value={glossId} />
      <input type="hidden" name="linerVariantId" value={linerId} />
      <input type="hidden" name="quantity" value={quantity} />
      <p className="text-xs tracking-[0.22em] text-wine uppercase">Worn together</p>
      <h2 className="mt-2 font-display text-4xl">{name}</h2>
      {description ? <p className="mt-3 max-w-2xl text-sm leading-7 text-charcoal/75">{description}</p> : null}
      <p className="mt-4 text-lg">{formatMoney(price, currency)}</p>
      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <ShadePicker label={gloss.name} shades={gloss.shades} selectedId={glossId} onSelect={(id) => { setGlossId(id); setQuantity(1); }} />
        <ShadePicker label={liner.name} shades={liner.shades} selectedId={linerId} onSelect={(id) => { setLinerId(id); setQuantity(1); }} />
      </div>
      <div className="mt-6 flex items-center gap-4">
        <p className="text-xs tracking-[0.18em] uppercase">Quantity</p>
        <div className="flex items-center border border-line bg-ivory">
          <button type="button" className="h-10 w-10" onClick={() => setQuantity((value) => Math.max(1, value - 1))} aria-label="Decrease quantity">–</button>
          <span className="w-8 text-center text-sm">{quantity}</span>
          <button type="button" className="h-10 w-10" onClick={() => setQuantity((value) => Math.min(max || 1, value + 1))} aria-label="Increase quantity">+</button>
        </div>
        <p className="text-sm text-charcoal/60">{ready ? "In stock" : "Out of stock"}</p>
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <Button type="submit" name="intent" value="cart" disabled={!ready}>Add to Cart</Button>
        <Button type="submit" name="intent" value="buy" variant="outline" disabled={!ready}>Buy Now</Button>
      </div>
      {state.message ? <p className={`mt-4 text-sm ${state.ok ? "text-burgundy" : "text-wine"}`}>{state.message}</p> : null}
    </form>
  );
}
