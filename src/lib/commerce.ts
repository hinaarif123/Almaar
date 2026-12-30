import "server-only";
import { cookies } from "next/headers";
import { CART_COOKIE } from "@/lib/constants";
import { createAdminClient } from "@/lib/supabase/admin";

export type CartLine = {
  itemId: string;
  kind: "product" | "bundle";
  variantId: string;
  pairedVariantId: string | null;
  productId: string | null;
  productSlug: string | null;
  productName: string;
  variantName: string;
  pairedVariantName: string | null;
  shadeHex: string | null;
  pairedShadeHex: string | null;
  sku: string | null;
  unitPrice: number;
  compareAtPrice: number | null;
  quantity: number;
  lineTotal: number;
  availableQuantity: number;
  purchasable: boolean;
  imagePath: string | null;
};

export type CartQuote = {
  ok: boolean;
  empty: boolean;
  blocked: boolean;
  currency: string;
  lines: CartLine[];
  subtotal: number;
  discountAmount: number;
  discountCode: string | null;
  discountError: string | null;
  shippingAmount: number;
  freeShippingThreshold: number;
  amountUntilFreeShipping: number;
  total: number;
  codEnabled: boolean;
  bankTransferEnabled: boolean;
  bankTransferInstructions: string;
  countryCode: string;
};

const emptyQuote = (currency = "PKR"): CartQuote => ({
  ok: true,
  empty: true,
  blocked: false,
  currency,
  lines: [],
  subtotal: 0,
  discountAmount: 0,
  discountCode: null,
  discountError: null,
  shippingAmount: 0,
  freeShippingThreshold: 0,
  amountUntilFreeShipping: 0,
  total: 0,
  codEnabled: true,
  bankTransferEnabled: false,
  bankTransferInstructions: "",
  countryCode: "PK",
});

function mapQuote(raw: Record<string, unknown>): CartQuote {
  const lines = Array.isArray(raw.lines) ? raw.lines : [];
  return {
    ok: raw.ok !== false,
    empty: Boolean(raw.empty),
    blocked: Boolean(raw.blocked),
    currency: String(raw.currency ?? "PKR"),
    lines: lines.map((line) => {
      const row = line as Record<string, unknown>;
      return {
        itemId: String(row.item_id),
        kind: row.kind === "bundle" || row.paired_variant_id ? "bundle" : "product",
        variantId: String(row.variant_id),
        pairedVariantId: row.paired_variant_id ? String(row.paired_variant_id) : null,
        productId: row.product_id ? String(row.product_id) : null,
        productSlug: row.product_slug ? String(row.product_slug) : null,
        productName: String(row.product_name ?? ""),
        variantName: String(row.variant_name ?? ""),
        pairedVariantName: row.paired_variant_name ? String(row.paired_variant_name) : null,
        shadeHex: row.shade_hex ? String(row.shade_hex) : null,
        pairedShadeHex: row.paired_shade_hex ? String(row.paired_shade_hex) : null,
        sku: row.sku ? String(row.sku) : null,
        unitPrice: Number(row.unit_price ?? 0),
        compareAtPrice: row.compare_at_price == null ? null : Number(row.compare_at_price),
        quantity: Number(row.quantity ?? 0),
        lineTotal: Number(row.line_total ?? 0),
        availableQuantity: Number(row.available_quantity ?? 0),
        purchasable: Boolean(row.purchasable),
        imagePath: row.image_path ? String(row.image_path) : null,
      };
    }),
    subtotal: Number(raw.subtotal ?? 0),
    discountAmount: Number(raw.discount_amount ?? 0),
    discountCode: raw.discount_code ? String(raw.discount_code) : null,
    discountError: raw.discount_error ? String(raw.discount_error) : null,
    shippingAmount: Number(raw.shipping_amount ?? 0),
    freeShippingThreshold: Number(raw.free_shipping_threshold ?? 0),
    amountUntilFreeShipping: Number(raw.amount_until_free_shipping ?? 0),
    total: Number(raw.total ?? 0),
    codEnabled: Boolean(raw.cod_enabled),
    bankTransferEnabled: Boolean(raw.bank_transfer_enabled),
    bankTransferInstructions: String(raw.bank_transfer_instructions ?? ""),
    countryCode: String(raw.country_code ?? "PK"),
  };
}

export async function getCartId() {
  const jar = await cookies();
  return jar.get(CART_COOKIE)?.value ?? null;
}

async function setCartCookie(id: string) {
  const jar = await cookies();
  jar.set(CART_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 60,
  });
}

export async function getOrCreateCartId() {
  const admin = createAdminClient();
  if (!admin) throw new Error("CHECKOUT_NOT_CONFIGURED");
  const existing = await getCartId();
  if (existing) {
    const { data } = await admin.from("carts").select("id").eq("id", existing).maybeSingle();
    if (data?.id) return data.id as string;
  }
  const { data, error } = await admin.from("carts").insert({}).select("id").single();
  if (error || !data) throw new Error(error?.message ?? "Could not create the cart.");
  await setCartCookie(data.id);
  return data.id as string;
}

export async function quoteCart(discountCode?: string | null) {
  const admin = createAdminClient();
  if (!admin) return { quote: emptyQuote(), configured: false as const };
  const cartId = await getCartId();
  if (!cartId) return { quote: emptyQuote(), configured: true as const };
  const { data, error } = await admin.rpc("checkout_cart", {
    p_cart_id: cartId,
    p_payload: { discount_code: discountCode ?? "" },
    p_commit: false,
  });
  if (error) throw new Error(error.message);
  return { quote: mapQuote((data ?? {}) as Record<string, unknown>), configured: true as const };
}

export async function cartCount() {
  const admin = createAdminClient();
  const cartId = await getCartId();
  if (!admin || !cartId) return 0;
  const { count } = await admin
    .from("cart_items")
    .select("id", { count: "exact", head: true })
    .eq("cart_id", cartId);
  const { count: bundleCount, error } = await admin
    .from("cart_bundle_items")
    .select("id", { count: "exact", head: true })
    .eq("cart_id", cartId);
  return (count ?? 0) + (error ? 0 : bundleCount ?? 0);
}
