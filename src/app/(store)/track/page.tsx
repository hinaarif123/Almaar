import { TrackForm } from "@/components/shop/simple-forms";

export const metadata = { title: "Track an order" };

export default function TrackPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-16">
      <h1 className="font-display text-6xl">Track an order</h1>
      <p className="mt-3 text-sm leading-7 text-charcoal/70">Use the order number and the phone number from checkout. Address details stay off this page.</p>
      <div className="glass mt-8 rounded-[1.75rem] p-6">
        <TrackForm />
      </div>
    </div>
  );
}
