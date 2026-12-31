"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { addToCart } from "@/actions/cart";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/format";
import type { CatalogueProduct } from "@/services/catalog";
import { useActionState } from "react";

function SubmitButtons({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return (
    <div className="mt-6 grid gap-3 sm:grid-cols-2">
      <Button type="submit" name="intent" value="cart" disabled={disabled || pending}>
        {pending ? "Adding…" : "Add to Cart"}
      </Button>
      <Button type="submit" name="intent" value="buy" variant="outline" disabled={disabled || pending}>
        Buy Now
      </Button>
    </div>
  );
}

export function PurchasePanel({
  product,
  currency,
  initialShade,
}: {
  product: CatalogueProduct;
  currency: string;
  initialShade?: string;
}) {
  const initial = product.shades.find((shade) => shade.id === initialShade) ?? product.shades.find((shade) => shade.quantity > 0) ?? product.shades[0];
  const [shadeId, setShadeId] = useState(initial?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [state, action] = useActionState(addToCart, { ok: true, message: "" });
  const shade = product.shades.find((item) => item.id === shadeId) ?? product.shades[0];
  const max = Math.min(10, shade?.quantity ?? 0);

  return (
    <form action={action} className="glass rounded-[1.75rem] p-6 sm:p-8">
      <input type="hidden" name="variantId" value={shade?.id ?? ""} />
      <input type="hidden" name="quantity" value={quantity} />
      <p className="text-xs tracking-[0.22em] text-charcoal/50 uppercase">{product.categoryName}</p>
      <h1 className="mt-2 font-display text-5xl leading-none">{product.name}</h1>
      <div className="mt-4 flex items-baseline gap-3">
        <p className="text-lg">{shade ? formatMoney(shade.unitPrice, currency) : "—"}</p>
        {shade?.salePrice ? <p className="text-sm text-charcoal/45 line-through">{formatMoney(shade.price, currency)}</p> : null}
      </div>
      {product.isSample ? (
        <p className="mt-4 text-sm leading-6 text-wine">Sample catalogue product. Details, price and stock are placeholders until edited in admin.</p>
      ) : null}
      <div className="mt-8">
        <p className="text-xs tracking-[0.18em] uppercase">Shade</p>
        <div className="mt-3 flex flex-wrap gap-3">
          {product.shades.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === shade?.id}
              onClick={() => {
                setShadeId(item.id);
                setQuantity(1);
              }}
              className={`glass-input flex items-center gap-2 rounded-full px-2 py-1 pr-3 text-left text-xs ${item.id === shade?.id ? "border-burgundy" : ""} ${item.quantity < 1 ? "opacity-60" : ""}`}
            >
              <span className="h-8 w-8 rounded-full border border-charcoal/10" style={{ background: item.shadeHex }} />
              <span>
                {item.name}
                {item.quantity < 1 ? <span className="block text-[10px] tracking-[0.14em] uppercase">Sold out</span> : null}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-4 text-sm">
          <span className="block text-[11px] tracking-[0.18em] text-charcoal/50 uppercase">Selected shade</span>
          <span className="mt-1 block">{shade?.name ?? "Choose a shade"}</span>
        </p>
      </div>
      <div className="mt-6 flex items-center gap-4">
        <p className="text-xs tracking-[0.18em] uppercase">Quantity</p>
        <div className="glass-input flex items-center rounded-full">
          <button type="button" className="h-10 w-10" onClick={() => setQuantity((value) => Math.max(1, value - 1))} aria-label="Decrease quantity">–</button>
          <span className="w-8 text-center text-sm">{quantity}</span>
          <button type="button" className="h-10 w-10" onClick={() => setQuantity((value) => Math.min(max || 1, value + 1))} aria-label="Increase quantity">+</button>
        </div>
        <p className="text-sm text-charcoal/60">
          {shade && shade.quantity > 0 ? (shade.quantity <= 5 ? `Low stock · ${shade.quantity} left` : "In stock") : "Out of stock"}
        </p>
      </div>
      <SubmitButtons disabled={!shade || shade.quantity < 1} />
      {state.message ? <p className={`mt-4 text-sm ${state.ok ? "text-burgundy" : "text-wine"}`}>{state.message}</p> : null}
      <div className="mt-10 space-y-6 border-t border-line pt-8 text-sm leading-7 text-charcoal/80">
        <div>
          <h2 className="font-display text-2xl text-charcoal">Description</h2>
          <p className="mt-2 whitespace-pre-wrap">{product.description || "A description has not been added yet."}</p>
        </div>
        <div>
          <h2 className="font-display text-2xl text-charcoal">Product information</h2>
          <dl className="mt-2 space-y-1">
            <div className="flex gap-3"><dt className="text-charcoal/50">Category</dt><dd>{product.categoryName ?? "—"}</dd></div>
            <div className="flex gap-3"><dt className="text-charcoal/50">Shade</dt><dd>{shade?.name ?? "—"}</dd></div>
            <div className="flex gap-3"><dt className="text-charcoal/50">SKU</dt><dd>{shade?.sku ?? "—"}</dd></div>
          </dl>
        </div>
        <div>
          <h2 className="font-display text-2xl text-charcoal">Ingredients</h2>
          <p className="mt-2 whitespace-pre-wrap">{product.ingredients || "Ingredients appear here only when LMAR adds the verified manufacturer list."}</p>
        </div>
      </div>
    </form>
  );
}
