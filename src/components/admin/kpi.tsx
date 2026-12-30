import { formatDelta, formatMoney } from "@/lib/format";

export function Kpi({
  label,
  value,
  hint,
  current,
  previous,
  money,
  currency,
}: {
  label: string;
  value?: string;
  hint?: string;
  current?: number;
  previous?: number;
  money?: number;
  currency?: string;
}) {
  const shown = money != null ? formatMoney(money, currency) : value;
  return (
    <article className="border border-line bg-paper p-4">
      <p className="text-[11px] tracking-[0.16em] text-charcoal/50 uppercase">{label}</p>
      <p className="mt-2 font-display text-3xl">{shown}</p>
      {current != null && previous != null ? <p className="mt-2 text-xs text-charcoal/60">{formatDelta(current, previous)}</p> : null}
      {hint ? <p className="mt-2 text-xs text-charcoal/60">{hint}</p> : null}
    </article>
  );
}
