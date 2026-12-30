"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

export function Embroidery({ className, dense = false }: { className?: string; dense?: boolean }) {
  const id = useId().replace(/:/g, "");
  const size = dense ? 28 : 72;
  return (
    <svg className={cn("h-full w-full text-current", className)} aria-hidden="true">
      <defs>
        <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse">
          <g transform={dense ? "scale(0.389)" : undefined}>
            <path d="M36 8 64 36 36 64 8 36Z" fill="none" stroke="currentColor" strokeWidth="0.7" />
            <path d="M36 24 48 36 36 48 24 36Z" fill="none" stroke="currentColor" strokeWidth="0.55" />
            <path d="M2 8 8 2M0 12 12 0M64 2 70 8M60 0 72 12M2 64 8 70M0 60 12 72M64 70 70 64M60 72 72 60" fill="none" stroke="currentColor" strokeWidth="0.4" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

export function PatternRule({ className }: { className?: string }) {
  return (
    <div className={cn("h-12 overflow-hidden text-burgundy/30", className)} aria-hidden="true">
      <Embroidery dense />
    </div>
  );
}
