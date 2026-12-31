"use client";

import { useActionState } from "react";
import Link from "next/link";
import { addToCart } from "@/actions/cart";
import { Button } from "@/components/ui/button";

export function CardActions({
  slug,
  variantId,
  disabled,
}: {
  slug: string;
  variantId: string | null;
  disabled: boolean;
}) {
  const [state, action] = useActionState(addToCart, { ok: true, message: "" });
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 px-1 pb-1">
      <Button asChild variant="outline" size="sm">
        <Link href={`/shop/${slug}`}>View Product</Link>
      </Button>
      <form action={action}>
        <input type="hidden" name="variantId" value={variantId ?? ""} />
        <input type="hidden" name="quantity" value="1" />
        <input type="hidden" name="intent" value="cart" />
        <Button type="submit" size="sm" disabled={disabled || !variantId}>
          Add to Cart
        </Button>
      </form>
      {state.message ? <p className={`w-full text-xs ${state.ok ? "text-burgundy" : "text-wine"}`}>{state.message}</p> : null}
    </div>
  );
}
