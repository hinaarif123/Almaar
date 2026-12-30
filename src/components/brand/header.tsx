import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { cartCount } from "@/lib/commerce";
import { MobileNav } from "@/components/brand/mobile-nav";
import { Wordmark } from "@/components/brand/wordmark";

const links = [
  { href: "/shop", label: "Shop" },
  { href: "/lip-collection", label: "Lip Collection" },
  { href: "/story", label: "Our Story" },
  { href: "/contact", label: "Contact" },
];

export async function Header() {
  const count = await cartCount();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur">
      <div className="mx-auto flex h-24 max-w-6xl items-center justify-between px-5">
        <MobileNav />
        <nav className="hidden items-center gap-7 md:flex">
          {links.slice(0, 2).map((link) => (
            <Link key={link.href} href={link.href} className="text-xs tracking-[0.18em] uppercase">
              {link.label}
            </Link>
          ))}
        </nav>
        <Link href="/" aria-label="LMAR BEAUTY home" className="absolute left-1/2 -translate-x-1/2">
          <Wordmark />
        </Link>
        <nav className="hidden items-center gap-7 md:flex">
          {links.slice(2).map((link) => (
            <Link key={link.href} href={link.href} className="text-xs tracking-[0.18em] uppercase">
              {link.label}
            </Link>
          ))}
          <Link href="/cart" className="relative" aria-label={`Cart, ${count} items`}>
            <ShoppingBag className="h-5 w-5" />
            <span className="absolute -top-2 -right-3 text-[10px] tracking-wider">{count}</span>
          </Link>
        </nav>
        <Link href="/cart" className="relative md:hidden" aria-label={`Cart, ${count} items`}>
          <ShoppingBag className="h-5 w-5" />
          <span className="absolute -top-2 -right-3 text-[10px]">{count}</span>
        </Link>
      </div>
    </header>
  );
}
