"use client";

import { useState } from "react";
import { CatalogueImage } from "@/components/shop/catalogue-image";
import { ShadeField } from "@/components/shop/product-card";
import type { ProductImage } from "@/services/catalog";

export function Gallery({ images, shades, name }: { images: ProductImage[]; shades: string[]; name: string }) {
  const [active, setActive] = useState(0);
  const image = images[active];
  return (
    <div>
      <div className="glass overflow-hidden rounded-[1.75rem] p-2">
        <div className="aspect-[4/5] overflow-hidden rounded-[1.35rem] bg-paper">
        <CatalogueImage
          path={image?.path}
          alt={image?.alt || name}
          className="h-full w-full object-cover"
          fallback={<ShadeField shades={shades} />}
        />
        </div>
      </div>
      {images.length > 1 ? (
        <div className="mt-3 flex gap-3">
          {images.map((item, index) => (
            <button key={item.id} type="button" onClick={() => setActive(index)} className={`h-16 w-14 overflow-hidden rounded-xl border bg-paper ${index === active ? "border-burgundy" : "border-transparent"}`} aria-label={`Show image ${index + 1}`}>
              <CatalogueImage path={item.path} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
