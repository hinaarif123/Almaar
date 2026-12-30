import * as React from "react";
import { cn } from "@/lib/utils";

export function Label({ className, ...props }: React.ComponentProps<"label">) {
  return <label className={cn("mb-2 block text-xs font-medium tracking-[0.16em] text-charcoal/70 uppercase", className)} {...props} />;
}

const control =
  "w-full rounded-2xl border border-line bg-paper px-4 py-3 text-sm text-charcoal outline-none transition placeholder:text-charcoal/35 focus:border-gold";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(control, className)} {...props} />;
}

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea className={cn(control, "min-h-28 resize-y", className)} {...props} />;
}

export function Select({ className, ...props }: React.ComponentProps<"select">) {
  return <select className={cn(control, "bg-paper", className)} {...props} />;
}
