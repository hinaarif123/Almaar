import "server-only";
import { createClient } from "@/lib/supabase/server";

export type StoreSettings = {
  storeName: string;
  tagline: string;
  logoPath: string | null;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  currency: string;
  countryCode: string;
  timezone: string;
  shippingFlatRate: number;
  freeShippingThreshold: number;
  codEnabled: boolean;
  bankTransferEnabled: boolean;
  bankTransferInstructions: string;
  lowStockThreshold: number;
  instagramUrl: string;
  facebookUrl: string;
  tiktokUrl: string;
  announcementEnabled: boolean;
  announcementText: string;
};

export function mapSettings(row: Record<string, unknown>): StoreSettings {
  return {
    storeName: String(row.store_name ?? "LMAR BEAUTY"),
    tagline: String(row.tagline ?? "HERITAGE IN EVERY GLOW"),
    logoPath: row.logo_path ? String(row.logo_path) : null,
    contactEmail: String(row.contact_email ?? ""),
    contactPhone: String(row.contact_phone ?? ""),
    contactAddress: String(row.contact_address ?? ""),
    currency: String(row.currency ?? "PKR"),
    countryCode: String(row.country_code ?? "PK"),
    timezone: String(row.timezone ?? "Asia/Karachi"),
    shippingFlatRate: Number(row.shipping_flat_rate ?? 0),
    freeShippingThreshold: Number(row.free_shipping_threshold ?? 0),
    codEnabled: Boolean(row.cod_enabled),
    bankTransferEnabled: Boolean(row.bank_transfer_enabled),
    bankTransferInstructions: String(row.bank_transfer_instructions ?? ""),
    lowStockThreshold: Number(row.low_stock_threshold ?? 5),
    instagramUrl: String(row.instagram_url ?? ""),
    facebookUrl: String(row.facebook_url ?? ""),
    tiktokUrl: String(row.tiktok_url ?? ""),
    announcementEnabled: Boolean(row.announcement_enabled),
    announcementText: String(row.announcement_text ?? ""),
  };
}

export async function getSettings() {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data, error } = await supabase.from("store_settings").select("*").eq("id", 1).maybeSingle();
  if (error || !data) return null;
  return mapSettings(data as Record<string, unknown>);
}
