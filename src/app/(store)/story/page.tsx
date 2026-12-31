import Link from "next/link";
import { Embroidery } from "@/components/brand/embroidery";
import { Frame } from "@/components/brand/frame";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Our Story" };

export default function StoryPage() {
  return (
    <div>
      <section className="relative overflow-hidden bg-burgundy text-ivory">
        <Embroidery className="absolute inset-0 text-rose/70 opacity-25" />
        <div className="relative mx-auto max-w-3xl px-5 py-20">
          <p className="w-fit font-pashto text-5xl leading-normal text-gold md:text-6xl" lang="ps" dir="rtl">لمر</p>
          <p className="mt-2 text-xs tracking-[0.22em] text-rose uppercase">Sun, in Pashto</p>
          <h1 className="mt-4 font-display text-5xl leading-none md:text-6xl">Heritage in the name. Modern in the hand.</h1>
        </div>
      </section>
      <div className="mx-auto max-w-3xl px-5 py-16">
        <div className="glass space-y-5 rounded-[1.75rem] p-6 text-base leading-8 text-charcoal/85 sm:p-8">
          <p>
            لمر is the Pashto word for sun. LMAR takes its name from that word. The sun stands for warmth, light and radiance, and the house wants its colour to hold the same feeling. The inspiration is Pashtun. The beauty is made for women everywhere.
          </p>
          <p>
            LMAR BEAUTY makes colour for women who want to look finished without looking costumed. The house sits in affordable luxury: considered shades, quiet packaging, and a price that belongs in a daily bag.
          </p>
          <p>
            The pattern on the site is a diamond set inside a larger diamond, with a cross-hatched edge. That geometry is recorded on Swat Valley embroidery, a Pashtun valley tradition, including a Lok Virsa chaddar of nested diamonds. It is one textile reference. It is not a clan emblem. The products themselves stay contemporary.
          </p>
          <p>
            The first collection is lips. Gloss in Spogmai, Meena, Gul and Khaista. Liner in Sandstone Nude, Rosewood, Mauve Muse and Deep Berry. Formulas, ingredients and claims are published only when they are entered by the house. Nothing on this page is a performance promise.
          </p>
        </div>
        <Frame className="mt-12">
          <p className="font-display text-3xl">Made to be confirmed, not assumed.</p>
          <p className="mt-3 text-sm leading-7">Every order starts as pending confirmation. Stock is held when you place it, and released if the order is cancelled.</p>
        </Frame>
        <Button asChild className="mt-8">
          <Link href="/shop">Shop the collection</Link>
        </Button>
      </div>
    </div>
  );
}
