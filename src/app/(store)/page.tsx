import Image from "next/image";
import Link from "next/link";
import { Embroidery, PatternRule } from "@/components/brand/embroidery";
import { Frame } from "@/components/brand/frame";
import { NewsletterForm } from "@/components/shop/simple-forms";
import { ProductCard } from "@/components/shop/product-card";
import { Button } from "@/components/ui/button";
import { getPublishedProducts, getPublishedReviews } from "@/services/catalog";
import { getSettings } from "@/services/settings";
import { formatDateTime } from "@/lib/format";

export default async function HomePage() {
  const [settings, products, reviews] = await Promise.all([
    getSettings(),
    getPublishedProducts().catch(() => null),
    getPublishedReviews().catch(() => []),
  ]);
  const currency = settings?.currency ?? "PKR";
  const catalogue = products ?? [];
  const featured = catalogue.filter((product) => product.isFeatured);
  const bestSellers = catalogue.filter((product) => product.isBestSeller);
  const socials = [settings?.instagramUrl, settings?.facebookUrl, settings?.tiktokUrl].filter(Boolean);

  return (
    <>
      <section className="relative overflow-hidden bg-burgundy text-ivory">
        <Embroidery className="absolute inset-0 text-rose/80 opacity-25" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 md:grid-cols-[1.05fr_0.95fr] md:py-24">
          <div>
            <p className="w-fit font-pashto text-4xl leading-normal text-gold md:text-5xl" lang="ps" dir="rtl">لمر</p>
            <p className="text-xs tracking-[0.32em] text-rose">LMAR BEAUTY</p>
            <h1 className="mt-5 font-display text-5xl leading-[0.95] md:text-7xl">Born from heritage. Made for the world.</h1>
            <p className="mt-6 max-w-md text-base leading-7 text-ivory/80">
              Inspired by the Pashto word for sun, LMAR brings warmth, colour and a touch of heritage into modern beauty.
            </p>
            <Button asChild variant="ivory" className="mt-8">
              <Link href="/shop">Shop Now</Link>
            </Button>
          </div>
          <figure className="glass-dark mx-auto w-full max-w-md rounded-[2rem] p-3">
            <Image
              src="/brand/heritage-logo.png"
              alt="LMAR Beauty mark: a woman in a burgundy embroidered veil, a gold sun, and the line Heritage in Every Glow."
              width={1254}
              height={1254}
              preload
              fetchPriority="high"
              sizes="(max-width: 768px) 100vw, 420px"
              className="h-auto w-full rounded-[1.5rem]"
            />
          </figure>
        </div>
      </section>

      <PatternRule />

      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="flex items-end justify-between gap-6">
          <div>
            <p className="text-xs tracking-[0.22em] uppercase">Featured</p>
            <h2 className="mt-2 font-display text-5xl">The edit</h2>
          </div>
          <Link href="/shop" className="text-xs tracking-[0.18em] uppercase">Shop all</Link>
        </div>
        {products === null ? (
          <p className="mt-10 max-w-xl text-sm leading-7 text-charcoal/70">Connect Supabase to publish the catalogue. Until then, the collection stays empty rather than showing invented products.</p>
        ) : featured.length === 0 ? (
          <p className="mt-10 text-sm text-charcoal/70">Featured products will appear here once they are published.</p>
        ) : (
          <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((product) => <ProductCard key={product.id} product={product} currency={currency} />)}
          </div>
        )}
      </section>

      <section className="py-10">
        <div className="glass mx-auto grid max-w-6xl items-center gap-10 rounded-[2rem] px-5 py-12 md:grid-cols-2 md:px-10">
          <figure>
            <div className="relative aspect-[4/3] overflow-hidden rounded-[1.5rem]">
              <Image
                src="/brand/swat-diamonds.jpg"
                alt="Close study of nested diamonds stitched in ivory and gold on burgundy cloth."
                fill
                sizes="(max-width: 768px) 100vw, 560px"
                className="object-cover"
              />
            </div>
            <figcaption className="mt-3 text-xs leading-5 text-charcoal/55">
              A study of the geometry, not a photograph of a museum textile.
            </figcaption>
          </figure>
          <div>
            <p className="text-xs tracking-[0.22em] uppercase">Swat Valley</p>
            <h2 className="mt-3 font-display text-5xl leading-none">Our Heritage, Our Inspiration</h2>
            <p className="mt-5 text-sm leading-7 text-charcoal/80">
              The pattern is a diamond set inside a larger diamond, finished with a fine cross-hatch. That structure is recorded on Swat Valley embroidery, including a Lok Virsa chaddar described as diamonds set in larger diamonds. Swat is a Pashtun valley. LMAR uses this one geometry, in burgundy. It is not a clan emblem, and it is not offered as the mark of every Pashtun community.
            </p>
            <p className="mt-4 text-sm leading-7 text-charcoal/80">
              The house mark wears coin jewellery and a gold sun. The repeating pattern on the site stays this one diamond, drawn in burgundy and gold.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 md:grid-cols-2">
        <Frame>
          <p className="w-fit font-pashto text-5xl leading-normal text-burgundy" lang="ps" dir="rtl">لمر</p>
          <p className="text-xs tracking-[0.22em] uppercase">Sun, in Pashto</p>
          <h2 className="mt-3 font-display text-5xl leading-none">Warmth, light, radiance.</h2>
          <p className="mt-5 text-sm leading-7 text-charcoal/80">
            LMAR takes its name from لمر. The sun is the warmth, the light and the radiance the colour is meant to hold. The brand keeps its Pashtun inspiration and makes modern beauty for women everywhere.
          </p>
          <p className="mt-4 text-sm leading-7 text-charcoal/80">
            The first lip shades keep Pashto names: Spogmai, Meena, Gul and Khaista.
          </p>
          <Button asChild variant="outline" className="mt-6">
            <Link href="/story">Read the story</Link>
          </Button>
        </Frame>
        <div className="relative min-h-80 overflow-hidden rounded-[1.75rem] bg-wine text-ivory">
          <Embroidery className="absolute inset-0 text-rose/70 opacity-30" />
          <div className="relative flex h-full min-h-80 flex-col justify-end p-8">
            <p className="text-xs tracking-[0.22em] text-rose">THE HOUSE</p>
            <p className="mt-3 font-display text-4xl leading-tight">Feminine, precise, and made to travel.</p>
            <p className="mt-3 max-w-sm text-sm leading-6 text-ivory/80">Everyday colour with a quiet line back to a Pashtun valley, priced as affordable luxury.</p>
          </div>
        </div>
      </section>

      <section className="bg-ivory">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <p className="text-xs tracking-[0.22em] uppercase">Packaging</p>
          <h2 className="mt-2 max-w-xl font-display text-5xl leading-none">Ivory carton. The sun mark. The shade beside it.</h2>
          <p className="mt-5 max-w-2xl text-sm leading-7 text-charcoal/80">
            The gloss carton carries the house embroidery, the LMAR sun, and the portrait mark. The shade card sits with it: Spogmai, Gul, Meena and Khaista. Prices and stock stay in the catalogue.
          </p>
          <figure className="mt-12">
            <Image
              src="/brand/lip-gloss-pack.png"
              alt="LMAR lip gloss packaging: an ivory carton, a patterned tube, and a card of the four gloss shades."
              width={1536}
              height={1024}
              sizes="(max-width: 768px) 100vw, 960px"
              className="glass h-auto w-full rounded-[1.75rem] p-2"
            />
            <figcaption className="mt-3 text-xs leading-5 text-charcoal/55">
              Packaging direction for the gloss. Shade names, prices and stock on the shop come from the catalogue.
            </figcaption>
          </figure>
        </div>
      </section>

      <PatternRule />

      <section className="py-6">
        <div className="glass mx-auto max-w-6xl rounded-[2rem] px-5 py-16 md:px-10">
          <p className="text-xs tracking-[0.22em] uppercase">Best sellers</p>
          <h2 className="mt-2 font-display text-5xl">Worn most often</h2>
          {bestSellers.length === 0 ? (
            <p className="mt-6 max-w-lg text-sm leading-7 text-charcoal/70">Best sellers are chosen in the admin dashboard. Nothing is marked yet.</p>
          ) : (
            <div className="mt-10 grid gap-8 sm:grid-cols-2">
              {bestSellers.map((product) => <ProductCard key={product.id} product={product} currency={currency} />)}
            </div>
          )}
        </div>
      </section>

      <section className="py-6">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <p className="text-xs tracking-[0.22em] uppercase">Reviews</p>
          <h2 className="mt-2 font-display text-5xl">From the people who wear it</h2>
          {reviews.length === 0 ? (
            <p className="mt-6 max-w-lg text-sm leading-7 text-charcoal/70">Published reviews will appear here. Nothing is shown until a real review is approved.</p>
          ) : (
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {reviews.map((review) => (
                <blockquote key={review.id} className="glass rounded-[1.5rem] p-6">
                  <p className="text-gold">{"●".repeat(review.rating)}</p>
                  <p className="mt-4 text-sm leading-7">{review.body}</p>
                  <footer className="mt-4 text-xs tracking-[0.14em] uppercase">{review.customerName} · {formatDateTime(review.createdAt, settings?.timezone)}</footer>
                </blockquote>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs tracking-[0.22em] uppercase">Social</p>
            <h2 className="mt-2 font-display text-5xl">The quiet grid</h2>
          </div>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
          {["#4B0719", "#F6EBDD", "#751D37", "#C6A15B"].map((color) => (
            <div key={color} className="relative aspect-square overflow-hidden rounded-[1.35rem]" style={{ background: color }}>
              <Embroidery className={`absolute inset-0 ${color === "#F6EBDD" ? "text-burgundy/30" : "text-ivory/35"}`} />
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-5 text-xs tracking-[0.18em] uppercase">
          {socials.length === 0 ? <p className="normal-case tracking-normal text-sm text-charcoal/70">Social links appear when they are added in store settings.</p> : null}
          {settings?.instagramUrl ? <a href={settings.instagramUrl}>Instagram</a> : null}
          {settings?.facebookUrl ? <a href={settings.facebookUrl}>Facebook</a> : null}
          {settings?.tiktokUrl ? <a href={settings.tiktokUrl}>TikTok</a> : null}
        </div>
      </section>

      <section className="relative bg-burgundy text-ivory">
        <Embroidery className="absolute inset-0 text-rose/70 opacity-20" />
        <div className="relative mx-auto max-w-3xl px-5 py-16 text-center">
          <div className="glass-dark rounded-[2rem] px-6 py-10">
            <h2 className="font-display text-5xl">Notes from the house</h2>
            <p className="mt-3 text-sm text-ivory/75">Occasional letters on new shades. No noise.</p>
            <NewsletterForm />
          </div>
        </div>
      </section>
    </>
  );
}
