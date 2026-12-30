import Link from "next/link";
import { CartEditor } from "@/components/shop/cart-editor";
import { quoteCart } from "@/lib/commerce";
import { getPublishedProducts } from "@/services/catalog";

export const metadata = { title: "Cart" };

export default async function CartPage() {
  const [{ quote, configured }, products] = await Promise.all([
    quoteCart().catch(() => ({ quote: null, configured: false as const })),
    getPublishedProducts().catch(() => []),
  ]);
  if (!configured || !quote) {
    return <div className="mx-auto max-w-3xl px-5 py-16"><h1 className="font-display text-5xl">Cart</h1><p className="mt-4 text-sm">Add the Supabase service role key before carts can be saved.</p></div>;
  }
  if (quote.empty) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-16">
        <h1 className="font-display text-5xl">Your cart is empty.</h1>
        <Link href="/shop" className="mt-6 inline-block text-xs tracking-[0.18em] uppercase">Continue shopping</Link>
      </div>
    );
  }
  const shadesByProduct = Object.fromEntries((products ?? []).map((product) => [product.id, product.shades]));
  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <h1 className="font-display text-6xl">Cart</h1>
      <div className="mt-10">
        <CartEditor quote={quote} shadesByProduct={shadesByProduct} />
      </div>
    </div>
  );
}
