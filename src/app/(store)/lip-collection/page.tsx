import { ProductCard } from "@/components/shop/product-card";
import { LipDuoPanel } from "@/components/shop/lip-duo";
import { Embroidery, PatternRule } from "@/components/brand/embroidery";
import Image from "next/image";
import { getPublicLipDuo, getPublishedProducts } from "@/services/catalog";
import { getSettings } from "@/services/settings";

export const metadata = { title: "Lip Collection" };

export default async function LipCollectionPage() {
  const [products, settings, duo] = await Promise.all([getPublishedProducts(), getSettings(), getPublicLipDuo()]);
  const lips = (products ?? []).filter((product) => product.categorySlug?.startsWith("lip"));
  const gloss = duo ? lips.find((product) => product.id === duo.glossProductId) : null;
  const liner = duo ? lips.find((product) => product.id === duo.linerProductId) : null;
  return (
    <div>
      <section className="relative overflow-hidden bg-wine text-ivory">
        <Embroidery className="absolute inset-0 text-rose/80 opacity-25" />
        <div className="relative mx-auto max-w-6xl px-5 py-20">
          <p className="w-fit font-pashto text-4xl leading-normal text-gold" lang="ps" dir="rtl">لمر</p>
          <p className="text-xs tracking-[0.22em] text-rose">LIP COLLECTION</p>
          <h1 className="mt-4 max-w-3xl font-display text-6xl leading-none">Gloss and liner, worn as a pair.</h1>
          <p className="mt-6 max-w-xl text-sm leading-7 text-ivory/80">
            The first LMAR colours take their names from Pashto words for moonlight, love, flower and beauty: Spogmai, Meena, Gul and Khaista. The liners sit beside them in nude, rosewood, mauve and berry. The nested diamond on this page is the same Swat Valley geometry used across the house.
          </p>
        </div>
      </section>
      <PatternRule />
      <section className="mx-auto max-w-6xl px-5 py-16">
        <p className="text-xs tracking-[0.22em] uppercase">The carton</p>
        <h2 className="mt-2 max-w-xl font-display text-4xl leading-none">Ivory carton, embroidered edge, the sun mark.</h2>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-charcoal/75">
          The gloss packaging carries the house embroidery, the portrait mark and the four shade names. The liner follows the same family. Prices and stock stay in the catalogue.
        </p>
        <figure className="mt-10">
          <Image
            src="/brand/lip-gloss-pack.png"
            alt="LMAR lip gloss packaging: an ivory carton, a patterned tube, and a card of the four gloss shades."
            width={1536}
            height={1024}
            sizes="(max-width: 768px) 100vw, 960px"
            className="glass h-auto w-full rounded-[1.75rem] p-2"
          />
        </figure>
      </section>
      <div className="mx-auto max-w-6xl px-5 pb-16">
        {duo && gloss && liner ? (
          <div className="mb-16">
            <LipDuoPanel
              bundleId={duo.id}
              name={duo.name}
              description={duo.description}
              price={duo.price}
              currency={settings?.currency ?? "PKR"}
              gloss={gloss}
              liner={liner}
            />
          </div>
        ) : null}
        {products === null ? <p>Connect the catalogue to show the lip collection.</p> : lips.length === 0 ? <p>The lip collection has not been published yet.</p> : (
          <div className="grid gap-8 sm:grid-cols-2">
            {lips.map((product) => <ProductCard key={product.id} product={product} currency={settings?.currency ?? "PKR"} />)}
          </div>
        )}
      </div>
    </div>
  );
}
