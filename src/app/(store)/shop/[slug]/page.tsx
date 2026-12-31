import Link from "next/link";
import { notFound } from "next/navigation";
import { Gallery } from "@/components/shop/gallery";
import { LipDuoPanel } from "@/components/shop/lip-duo";
import { ProductCard } from "@/components/shop/product-card";
import { PurchasePanel } from "@/components/shop/purchase-panel";
import { ReviewForm } from "@/components/shop/simple-forms";
import { formatDateTime } from "@/lib/format";
import { getProductBySlug, getPublicLipDuo, getPublishedProducts, getPublishedReviews } from "@/services/catalog";
import { getSettings } from "@/services/settings";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  return { title: product?.name ?? "Product" };
}

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const shade = Array.isArray(query.shade) ? query.shade[0] : query.shade;
  const [product, settings, all, duo] = await Promise.all([
    getProductBySlug(slug),
    getSettings(),
    getPublishedProducts(),
    getPublicLipDuo(),
  ]);
  if (!product) notFound();
  const reviews = await getPublishedReviews(product.id);
  const catalogue = all ?? [];
  const related = catalogue
    .filter((item) => item.id !== product.id)
    .sort((a, b) => relatedRank(product, a) - relatedRank(product, b))
    .slice(0, 3);
  const gloss = duo ? catalogue.find((item) => item.id === duo.glossProductId) : null;
  const liner = duo ? catalogue.find((item) => item.id === duo.linerProductId) : null;
  const currency = settings?.currency ?? "PKR";

  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <p className="text-xs tracking-[0.16em] uppercase"><Link href="/shop">Shop</Link> / {product.name}</p>
      <div className="mt-8 grid gap-12 lg:grid-cols-2">
        <Gallery images={product.images} shades={product.shades.map((item) => item.shadeHex)} name={product.name} />
        <PurchasePanel product={product} currency={currency} initialShade={shade} />
      </div>
      {duo && gloss && liner ? (
        <div className="mt-16">
          <LipDuoPanel
            bundleId={duo.id}
            name={duo.name}
            description={duo.description}
            price={duo.price}
            currency={currency}
            gloss={gloss}
            liner={liner}
            initialGlossId={product.id === gloss.id ? shade : undefined}
            initialLinerId={product.id === liner.id ? shade : undefined}
          />
        </div>
      ) : null}
      <section className="mt-20">
        <h2 className="font-display text-4xl">Reviews</h2>
        {reviews.length === 0 ? <p className="mt-4 text-sm text-charcoal/70">No published reviews yet.</p> : (
          <div className="mt-6 space-y-6">
            {reviews.map((review) => (
              <article key={review.id} className="glass rounded-[1.5rem] p-5">
                <p className="text-sm text-gold">{"●".repeat(review.rating)}</p>
                <p className="mt-2 text-sm leading-7">{review.body}</p>
                <p className="mt-2 text-xs tracking-[0.14em] uppercase">{review.customerName} · {formatDateTime(review.createdAt, settings?.timezone)}</p>
              </article>
            ))}
          </div>
        )}
        <div className="glass mt-8 rounded-[1.75rem] p-6">
          <ReviewForm productId={product.id} />
        </div>
      </section>
      {related.length > 0 ? (
        <section className="mt-20">
          <h2 className="font-display text-4xl">Related</h2>
          <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => <ProductCard key={item.id} product={item} currency={currency} />)}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function relatedRank(current: { id: string; categoryId: string | null; categorySlug: string | null }, item: { categoryId: string | null; categorySlug: string | null }) {
  const bothLips = current.categorySlug?.startsWith("lip") && item.categorySlug?.startsWith("lip");
  if (bothLips && item.categoryId !== current.categoryId) return 0;
  if (item.categoryId && item.categoryId === current.categoryId) return 1;
  return 2;
}
