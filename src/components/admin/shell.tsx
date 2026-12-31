"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/actions/admin";
import { cn } from "@/lib/utils";

const links = [
  ["/admin", "Overview"],
  ["/admin/analytics", "Analytics"],
  ["/admin/orders", "Orders"],
  ["/admin/products", "Products"],
  ["/admin/inventory", "Inventory"],
  ["/admin/customers", "Customers"],
  ["/admin/promotions", "Promotions"],
  ["/admin/reviews", "Reviews"],
  ["/admin/messages", "Messages"],
  ["/admin/settings", "Settings"],
] as const;

export function AdminShell({ email, children }: { email: string; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="bg-burgundy text-ivory md:m-3 md:rounded-[1.75rem] md:min-h-[calc(100vh-1.5rem)]">
        <div className="px-5 py-6">
          <p className="font-display text-3xl tracking-[0.18em]">LMAR</p>
          <p className="mt-1 text-[10px] tracking-[0.28em] text-rose">ADMIN</p>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-4 md:block md:space-y-1 md:overflow-visible">
          {links.map(([href, label]) => {
            const active = href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
            return (
              <Link key={href} href={href} className={cn("block rounded-full px-3 py-2 text-sm whitespace-nowrap", active ? "bg-ivory text-burgundy" : "text-ivory/80 hover:bg-ivory/10")}>
                {label}
              </Link>
            );
          })}
        </nav>
        <form action={signOut} className="px-5 py-6">
          <p className="truncate text-xs text-ivory/60">{email}</p>
          <button className="mt-3 text-xs tracking-[0.16em] uppercase" type="submit">Sign out</button>
        </form>
      </aside>
      <div className="px-5 py-8 md:px-8">
        <div className="glass rounded-[1.75rem] p-5 md:p-8">{children}</div>
      </div>
    </div>
  );
}
