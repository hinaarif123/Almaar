import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <p className="text-xs tracking-[0.22em] uppercase">404</p>
        <h1 className="mt-3 font-display text-6xl">This page has left the edit.</h1>
        <Link href="/" className="mt-6 inline-block text-xs tracking-[0.18em] uppercase">Back home</Link>
      </div>
    </div>
  );
}
