import Link from "next/link";
import type { StoreSettings } from "@/services/settings";
import { Wordmark } from "@/components/brand/wordmark";

export function Footer({ settings }: { settings: StoreSettings | null }) {
  const socials = [
    ["Instagram", settings?.instagramUrl],
    ["Facebook", settings?.facebookUrl],
    ["TikTok", settings?.tiktokUrl],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));

  return (
    <footer className="mt-auto bg-burgundy text-ivory">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 md:grid-cols-4">
        <div className="md:col-span-2">
          <Wordmark tone="ivory" className="items-start" />
          <p className="mt-6 max-w-sm text-sm leading-7 text-ivory/75">
            {settings?.tagline ?? "HERITAGE IN EVERY GLOW"}. The name is لمر, Pashto for sun. Modern colour, with that warmth kept close.
          </p>
        </div>
        <div>
          <p className="text-xs tracking-[0.22em] text-rose uppercase">Visit</p>
          <div className="mt-4 flex flex-col gap-3 text-sm">
            <Link href="/shop">Shop</Link>
            <Link href="/lip-collection">Lip Collection</Link>
            <Link href="/story">Our Story</Link>
            <Link href="/track">Track an order</Link>
          </div>
        </div>
        <div>
          <p className="text-xs tracking-[0.22em] text-rose uppercase">Contact</p>
          <div className="mt-4 space-y-2 text-sm text-ivory/80">
            {settings?.contactPhone ? <p>{settings.contactPhone}</p> : null}
            {settings?.contactEmail ? <p>{settings.contactEmail}</p> : null}
            {settings?.contactAddress ? <p>{settings.contactAddress}</p> : null}
            {!settings?.contactPhone && !settings?.contactEmail ? <p>Contact details are added in store settings.</p> : null}
            <div className="flex gap-4 pt-3">
              {socials.map(([label, href]) => (
                <a key={label} href={href} target="_blank" rel="noreferrer" className="text-xs tracking-[0.16em] uppercase">
                  {label}
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="border-t border-ivory/10 px-5 py-5 text-center text-[11px] tracking-[0.18em] text-ivory/60 uppercase">
        LMAR BEAUTY · Pakistan · Cash on delivery
      </div>
    </footer>
  );
}
