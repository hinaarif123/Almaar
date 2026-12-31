import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { CardActions } from "@/components/shop/card-actions";
import { CatalogueImage } from "@/components/shop/catalogue-image";
import { formatMoney } from "@/lib/format";
import type { CatalogueProduct } from "@/services/catalog";

export function ProductCard({ product, currency }: { product: CatalogueProduct; currency: string }) {
  const image = product.images[0];
  const availableShade = product.shades.find((shade) => shade.quantity > 0) ?? null;
  const available = product.stock > 0;
  return (
    <article className="glass group flex flex-col rounded-[1.75rem] p-3 transition duration-500 hover:-translate-y-1 hover:shadow-[0_24px_56px_rgb(75_7_25/0.12)]">
      <Link href={`/shop/${product.slug}`} className="relative block aspect-[4/5] overflow-hidden rounded-[1.35rem] bg-paper">
        <CatalogueImage
          path={image?.path}
          alt={image?.alt || product.name}
          className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]"
          fallback={<ShadeField shades={product.shades.map((shade) => shade.shadeHex)} />}
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-2">
          {product.isBestSeller ? <Badge>Best Seller</Badge> : null}
          {product.isSample ? <Badge>Sample</Badge> : null}
          {!available ? <Badge>Out of stock</Badge> : null}
        </div>
      </Link>
      <div className="mt-4 flex items-start justify-between gap-4 px-1">
        <div>
          <p className="text-[11px] tracking-[0.18em] text-charcoal/55 uppercase">{product.categoryName}</p>
          <Link href={`/shop/${product.slug}`} className="font-display text-2xl leading-tight">
            {product.name}
          </Link>
        </div>
        <div className="text-right text-sm">
          <p className="text-[10px] tracking-[0.16em] text-charcoal/45 uppercase">From</p>
          <p>{product.fromPrice > 0 ? formatMoney(product.fromPrice, currency) : "—"}</p>
          {product.compareFrom ? <p className="text-xs text-charcoal/45 line-through">{formatMoney(product.compareFrom, currency)}</p> : null}
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-2 px-1">
        {product.shades.map((shade) => (
          <li key={shade.id}>
            <Link
              href={`/shop/${product.slug}?shade=${shade.id}`}
              title={shade.name}
              className="flex items-center gap-1.5 text-[11px] text-charcoal/70"
            >
              <span className="h-3.5 w-3.5 rounded-full border border-charcoal/15" style={{ background: shade.shadeHex }} />
              {shade.name.split(" — ")[0]}
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-3 px-1 text-xs tracking-wide text-charcoal/60">
        {available ? (product.stock <= 5 ? "Low stock" : "In stock") : "Currently unavailable"}
      </p>
      <CardActions slug={product.slug} variantId={availableShade?.id ?? null} disabled={!availableShade} />
    </article>
  );
}

export function ShadeField({ shades }: { shades: string[] }) {
  const colors = shades.length ? shades : ["#4B0719", "#C6A15B", "#D9A0A2"];
  return (
    <div className="grid h-full w-full grid-cols-2">
      {colors.slice(0, 4).map((color) => (
        <div key={color} style={{ background: color }} />
      ))}
    </div>
  );
}
