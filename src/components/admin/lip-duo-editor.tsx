"use client";

import { useState, useTransition } from "react";
import { saveLipDuo } from "@/actions/admin";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/field";

export function LipDuoEditor({
  bundle,
}: {
  bundle: {
    name: string;
    description: string;
    price: string;
    isPublished: boolean;
  };
}) {
  const [price, setPrice] = useState(bundle.price);
  const [description, setDescription] = useState(bundle.description);
  const [published, setPublished] = useState(bundle.isPublished);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const priced = Number(price) > 0;

  return (
    <form
      className="mt-10 space-y-4 border border-line bg-paper p-5"
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => {
          const result = await saveLipDuo({ price, description, isPublished: published && priced });
          setMessage(result.message);
        });
      }}
    >
      <div>
        <h2 className="font-display text-3xl">{bundle.name}</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-charcoal/70">
          Customers choose one gloss shade and one liner shade. Leave the price empty to keep the set hidden. Publishing requires a price, and that price is what checkout charges.
        </p>
      </div>
      <div>
        <Label htmlFor="duo-description">Description</Label>
        <Textarea id="duo-description" value={description} onChange={(event) => setDescription(event.target.value)} />
      </div>
      <div className="grid gap-4 md:grid-cols-[220px_1fr] md:items-end">
        <div>
          <Label htmlFor="duo-price">Price in PKR</Label>
          <Input
            id="duo-price"
            inputMode="decimal"
            value={price}
            placeholder="Not set"
            onChange={(event) => {
              const next = event.target.value;
              setPrice(next);
              if (!(Number(next) > 0)) setPublished(false);
            }}
          />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={published && priced}
            disabled={!priced}
            onChange={(event) => setPublished(event.target.checked)}
          />
          Published on the storefront
        </label>
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save Lip Duo"}</Button>
      {message ? <p className="text-sm">{message}</p> : null}
    </form>
  );
}
