import { cn } from "@/lib/utils";

export function Wordmark({
  tone = "burgundy",
  className,
}: {
  tone?: "burgundy" | "ivory";
  className?: string;
}) {
  const color = tone === "ivory" ? "text-ivory" : "text-burgundy";
  return (
    <span className={cn("inline-flex flex-col items-center leading-none", color, className)}>
      <span className="font-display text-[1.7rem] font-medium tracking-[0.28em]">LMAR</span>
      <span className="font-pashto text-base leading-snug" lang="ps" dir="rtl">لمر</span>
      <span className="mt-1 text-[0.58rem] font-medium tracking-[0.46em]">BEAUTY</span>
    </span>
  );
}
