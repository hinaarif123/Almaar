"use client";

import { useState, useTransition } from "react";
import { saveSettings, uploadLogo } from "@/actions/admin";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/field";
import type { StoreSettings } from "@/services/settings";

export function SettingsForm({ settings }: { settings: StoreSettings }) {
  const [draft, setDraft] = useState(settings);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const set = (key: keyof StoreSettings, value: string | number | boolean) => setDraft((current) => ({ ...current, [key]: value }));

  return (
    <div className="space-y-8">
      <form className="grid gap-4 md:grid-cols-2" onSubmit={(event) => {
        event.preventDefault();
        start(async () => {
          const result = await saveSettings({
            ...draft,
            shippingFlatRate: Number(draft.shippingFlatRate),
            freeShippingThreshold: Number(draft.freeShippingThreshold),
            lowStockThreshold: Number(draft.lowStockThreshold),
          });
          setMessage(result.message);
        });
      }}>
        <Field label="Store name" value={draft.storeName} onChange={(value) => set("storeName", value)} />
        <Field label="Tagline" value={draft.tagline} onChange={(value) => set("tagline", value)} />
        <Field label="Contact email" value={draft.contactEmail} onChange={(value) => set("contactEmail", value)} />
        <Field label="Contact phone" value={draft.contactPhone} onChange={(value) => set("contactPhone", value)} />
        <label className="text-xs uppercase md:col-span-2">Address<Textarea className="mt-2" value={draft.contactAddress} onChange={(event) => set("contactAddress", event.target.value)} /></label>
        <Field label="Currency" value={draft.currency} onChange={(value) => set("currency", value.toUpperCase())} />
        <Field label="Country code" value={draft.countryCode} onChange={(value) => set("countryCode", value.toUpperCase())} />
        <Field label="Timezone" value={draft.timezone} onChange={(value) => set("timezone", value)} />
        <Field label="Shipping charge" value={String(draft.shippingFlatRate)} onChange={(value) => set("shippingFlatRate", Number(value))} type="number" />
        <Field label="Free shipping threshold (0 disables it)" value={String(draft.freeShippingThreshold)} onChange={(value) => set("freeShippingThreshold", Number(value))} type="number" />
        <Field label="Low stock threshold" value={String(draft.lowStockThreshold)} onChange={(value) => set("lowStockThreshold", Number(value))} type="number" />
        <Field label="Instagram URL" value={draft.instagramUrl} onChange={(value) => set("instagramUrl", value)} />
        <Field label="Facebook URL" value={draft.facebookUrl} onChange={(value) => set("facebookUrl", value)} />
        <Field label="TikTok URL" value={draft.tiktokUrl} onChange={(value) => set("tiktokUrl", value)} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.codEnabled} onChange={(event) => set("codEnabled", event.target.checked)} /> Cash on delivery</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.bankTransferEnabled} onChange={(event) => set("bankTransferEnabled", event.target.checked)} /> Bank transfer</label>
        <label className="text-xs uppercase md:col-span-2">Bank transfer instructions<Textarea className="mt-2" value={draft.bankTransferInstructions} onChange={(event) => set("bankTransferInstructions", event.target.value)} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.announcementEnabled} onChange={(event) => set("announcementEnabled", event.target.checked)} /> Show announcement</label>
        <label className="text-xs uppercase md:col-span-2">Announcement<Input className="mt-2" value={draft.announcementText} onChange={(event) => set("announcementText", event.target.value)} /></label>
        <div className="md:col-span-2">
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save settings"}</Button>
          {message ? <p className="mt-3 text-sm">{message}</p> : null}
        </div>
      </form>
      <form action={uploadLogo} className="border border-line bg-paper p-4">
        <Label htmlFor="logo">Logo file</Label>
        <input id="logo" name="file" type="file" accept="image/*" className="mt-2 block text-sm" />
        <Button className="mt-3" type="submit" variant="outline">Upload logo</Button>
      </form>
    </div>
  );
}

function Field({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (value: string) => void; type?: string }) {
  return <label className="text-xs uppercase">{label}<Input className="mt-2" type={type} value={value} onChange={(event) => onChange(event.target.value)} /></label>;
}
