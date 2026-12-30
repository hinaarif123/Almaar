"use client";

import { useState } from "react";
import { localCatalogueFallback, storagePublicUrl } from "@/lib/utils";

export function CatalogueImage({
  path,
  alt,
  className,
  fallback = null,
}: {
  path?: string | null;
  alt: string;
  className?: string;
  fallback?: React.ReactNode;
}) {
  const remote = storagePublicUrl("product-media", path);
  const local = localCatalogueFallback(path);
  const [src, setSrc] = useState(remote || local);
  const [failed, setFailed] = useState(false);
  if (!path || !src || failed) return fallback;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => {
        if (local && src !== local) setSrc(local);
        else setFailed(true);
      }}
    />
  );
}
