import { cn } from "@/lib/utils";

export function Badge({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span className={cn("glass inline-flex items-center rounded-full px-2.5 py-1 text-[10px] tracking-[0.18em] text-burgundy uppercase", className)}>
      {children}
    </span>
  );
}
