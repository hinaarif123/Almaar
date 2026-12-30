import { deleteReview, moderateReview } from "@/actions/admin";
import { formatDateTime } from "@/lib/format";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/services/settings";

export const metadata = { title: "Reviews" };

export default async function ReviewsPage() {
  const { supabase } = await requireAdmin();
  const settings = await getSettings();
  const { data } = await supabase.from("product_reviews").select("id, customer_name, rating, body, is_published, created_at, product:products(name)").order("created_at", { ascending: false });
  const reviews = (data ?? []) as Array<Record<string, unknown>>;
  return (
    <div>
      <h1 className="font-display text-5xl">Reviews</h1>
      <div className="mt-6 space-y-4">
        {reviews.map((review) => {
          const product = Array.isArray(review.product) ? review.product[0] : review.product;
          return (
            <article key={String(review.id)} className="border border-line bg-paper p-4">
              <p className="text-xs tracking-[0.14em] uppercase">{product && typeof product === "object" && "name" in product ? String(product.name) : "Product"} · {String(review.rating)} / 5 · {review.is_published ? "Published" : "Hidden"}</p>
              <p className="mt-2 text-sm">{String(review.body)}</p>
              <p className="mt-2 text-xs text-charcoal/60">{String(review.customer_name)} · {formatDateTime(String(review.created_at), settings?.timezone)}</p>
              <div className="mt-3 flex gap-4 text-xs tracking-[0.14em] uppercase">
                <form action={async () => { "use server"; await moderateReview(String(review.id), !review.is_published); }}><button type="submit">{review.is_published ? "Hide" : "Publish"}</button></form>
                <form action={async () => { "use server"; await deleteReview(String(review.id)); }}><button type="submit">Delete</button></form>
              </div>
            </article>
          );
        })}
        {reviews.length === 0 ? <p className="text-sm">No reviews have been submitted.</p> : null}
      </div>
    </div>
  );
}
