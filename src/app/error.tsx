"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="grid min-h-[60vh] place-items-center px-6 text-center">
      <div>
        <h1 className="font-display text-5xl">Something went wrong.</h1>
        <button type="button" onClick={() => reset()} className="mt-6 text-xs tracking-[0.18em] uppercase">Try again</button>
      </div>
    </div>
  );
}
