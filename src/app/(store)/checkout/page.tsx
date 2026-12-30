import Link from "next/link";
import { CheckoutForm } from "@/components/shop/checkout-form";
import { quoteCart } from "@/lib/commerce";

export const metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const { quote, configured } = await quoteCart().catch(() => ({ quote: null, configured: false as const }));
  if (!configured || !quote) {
    return <div className="mx-auto max-w-3xl px-5 py-16"><h1 className="font-display text-5xl">Checkout</h1><p className="mt-4">Checkout needs the server Supabase keys.</p></div>;
  }
  if (quote.empty) {
    return <div className="mx-auto max-w-3xl px-5 py-16"><h1 className="font-display text-5xl">Nothing to check out.</h1><Link href="/shop" className="mt-6 inline-block text-xs tracking-[0.18em] uppercase">Return to shop</Link></div>;
  }
  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <h1 className="font-display text-6xl">Checkout</h1>
      <p className="mt-3 max-w-xl text-sm leading-7 text-charcoal/70">Cash on delivery is the primary method. Card numbers are never collected. Your order stays pending until LMAR confirms it.</p>
      <div className="mt-10">
        <CheckoutForm quote={quote} />
      </div>
    </div>
  );
}
