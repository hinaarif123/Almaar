"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Menu, X } from "lucide-react";

const links = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Shop" },
  { href: "/lip-collection", label: "Lip Collection" },
  { href: "/story", label: "Our Story" },
  { href: "/contact", label: "Contact" },
];

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const overlay = open ? (
    <div className="fixed inset-3 z-[80] overflow-hidden rounded-[2rem] bg-burgundy/92 text-ivory shadow-[0_24px_60px_rgb(40_35_38/0.35)] backdrop-blur-xl">
      <div className="flex items-center justify-between px-5 py-5">
        <span className="text-xs tracking-[0.32em]">MENU</span>
        <button type="button" aria-label="Close menu" onClick={() => setOpen(false)}>
          <X className="h-5 w-5" />
        </button>
      </div>
      <nav className="flex flex-col px-6 pt-8">
        {links.map((link) => (
          <Link key={link.href} href={link.href} onClick={() => setOpen(false)} className="border-b border-ivory/15 py-4 font-display text-4xl">
            {link.label}
          </Link>
        ))}
      </nav>
    </div>
  ) : null;

  return (
    <div className="md:hidden">
      <button type="button" className="grid h-10 w-10 place-items-center" aria-label="Open menu" onClick={() => setOpen(true)}>
        <Menu className="h-5 w-5" />
      </button>
      {overlay && typeof document !== "undefined" ? createPortal(overlay, document.body) : null}
    </div>
  );
}
