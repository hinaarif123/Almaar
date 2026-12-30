import Link from "next/link";

const presets = [
  ["today", "Today"],
  ["7d", "Last 7 days"],
  ["30d", "Last 30 days"],
  ["90d", "Last 90 days"],
] as const;

export function RangeFilter({ base, active }: { base: string; active: string }) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-wrap gap-2">
        {presets.map(([key, label]) => (
          <Link key={key} href={`${base}?range=${key}`} className={`rounded-full px-3 py-2 text-xs tracking-[0.12em] uppercase ${active === key ? "bg-burgundy text-ivory" : "border border-line"}`}>
            {label}
          </Link>
        ))}
      </div>
      <form className="flex flex-wrap items-end gap-2" action={base}>
        <input type="hidden" name="range" value="custom" />
        <label className="text-xs uppercase">From<input type="date" name="from" className="mt-1 block rounded-full border border-line bg-paper px-3 py-2" required /></label>
        <label className="text-xs uppercase">To<input type="date" name="to" className="mt-1 block rounded-full border border-line bg-paper px-3 py-2" required /></label>
        <button className="rounded-full border border-burgundy px-3 py-2 text-xs tracking-[0.12em] uppercase" type="submit">Apply</button>
      </form>
    </div>
  );
}
