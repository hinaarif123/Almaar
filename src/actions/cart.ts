"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { mapCommerceError } from "@/lib/errors";
import { createAdminClient } from "@/lib/supabase/admin";
import { getOrCreateCartId } from "@/lib/commerce";

export type ActionState = { ok: boolean; message: string };

function refresh() {
  revalidatePath("/", "layout");
  revalidatePath("/cart");
  revalidatePath("/checkout");
  revalidatePath("/shop");
  revalidatePath("/lip-collection");
}

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

async function bundleLines(admin: Admin, cartId: string) {
  const { data, error } = await admin
    .from("cart_bundle_items")
    .select("id, gloss_variant_id, liner_variant_id, quantity")
    .eq("cart_id", cartId);
  if (error) return [];
  return data ?? [];
}

async function reservedQuantity(admin: Admin, cartId: string, variantId: string, except: { itemId?: string; bundleItemId?: string } = {}) {
  const { data: items } = await admin.from("cart_items").select("id, variant_id, quantity").eq("cart_id", cartId);
  const bundles = await bundleLines(admin, cartId);
  let total = 0;
  for (const item of items ?? []) {
    if (item.id === except.itemId) continue;
    if (item.variant_id === variantId) total += item.quantity;
  }
  for (const line of bundles) {
    if (line.id === except.bundleItemId) continue;
    if (line.gloss_variant_id === variantId || line.liner_variant_id === variantId) total += line.quantity;
  }
  return total;
}

async function stockFor(variantId: string) {
  const admin = createAdminClient();
  if (!admin) throw new Error("CHECKOUT_NOT_CONFIGURED");
  const { data, error } = await admin
    .from("product_variants")
    .select("id, is_active, product:products(is_published, is_archived), inventory(quantity)")
    .eq("id", variantId)
    .maybeSingle();
  if (error || !data) return null;
  const product = Array.isArray(data.product) ? data.product[0] : data.product;
  const inventory = Array.isArray(data.inventory) ? data.inventory[0] : data.inventory;
  if (!data.is_active || !product?.is_published || product.is_archived) return null;
  return { quantity: inventory?.quantity ?? 0 };
}

export async function addToCart(_state: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({
    variantId: z.uuid(),
    quantity: z.coerce.number().int().min(1).max(10),
    intent: z.enum(["cart", "buy"]).default("cart"),
  }).safeParse({
    variantId: formData.get("variantId"),
    quantity: formData.get("quantity"),
    intent: formData.get("intent") || "cart",
  });
  if (!parsed.success) return { ok: false, message: "Choose a shade and quantity." };

  try {
    const stock = await stockFor(parsed.data.variantId);
    if (!stock) return { ok: false, message: "This shade is not available." };
    const admin = createAdminClient();
    if (!admin) return { ok: false, message: mapCommerceError("CHECKOUT_NOT_CONFIGURED") };
    const cartId = await getOrCreateCartId();
    const { data: existing } = await admin
      .from("cart_items")
      .select("id, quantity")
      .eq("cart_id", cartId)
      .eq("variant_id", parsed.data.variantId)
      .maybeSingle();
    const nextQuantity = (existing?.quantity ?? 0) + parsed.data.quantity;
    const heldElsewhere = await reservedQuantity(admin, cartId, parsed.data.variantId, { itemId: existing?.id });
    if (heldElsewhere + nextQuantity > stock.quantity) {
      const remaining = Math.max(0, stock.quantity - heldElsewhere);
      return { ok: false, message: remaining > 0 ? `Only ${remaining} left of this shade.` : "This shade is out of stock." };
    }
    if (nextQuantity > 10) return { ok: false, message: "You can add up to 10 of each shade." };
    if (existing) {
      const { error } = await admin.from("cart_items").update({ quantity: nextQuantity }).eq("id", existing.id);
      if (error) return { ok: false, message: mapCommerceError(error.message) };
    } else {
      const { error } = await admin.from("cart_items").insert({
        cart_id: cartId,
        variant_id: parsed.data.variantId,
        quantity: parsed.data.quantity,
      });
      if (error) return { ok: false, message: mapCommerceError(error.message) };
    }
    refresh();
  } catch (error) {
    return { ok: false, message: mapCommerceError(error instanceof Error ? error.message : "") };
  }

  if (parsed.data.intent === "buy") redirect("/checkout");
  return { ok: true, message: "Added to your cart." };
}

export async function updateCartQuantity(itemId: string, quantity: number): Promise<ActionState> {
  const parsed = z.object({ itemId: z.uuid(), quantity: z.number().int().min(0).max(10) }).safeParse({ itemId, quantity });
  if (!parsed.success) return { ok: false, message: "That quantity is not available." };
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: mapCommerceError("CHECKOUT_NOT_CONFIGURED") };
  try {
    const cartId = await getOrCreateCartId();
    if (parsed.data.quantity === 0) {
      const { data: removed } = await admin.from("cart_items").delete().eq("id", parsed.data.itemId).eq("cart_id", cartId).select("id");
      if (!removed?.length) {
        await admin.from("cart_bundle_items").delete().eq("id", parsed.data.itemId).eq("cart_id", cartId);
      }
      refresh();
      return { ok: true, message: "Removed." };
    }
    const { data: item } = await admin
      .from("cart_items")
      .select("variant_id")
      .eq("id", parsed.data.itemId)
      .eq("cart_id", cartId)
      .maybeSingle();
    if (!item) {
      const { data: bundleItem } = await admin
        .from("cart_bundle_items")
        .select("id, gloss_variant_id, liner_variant_id")
        .eq("id", parsed.data.itemId)
        .eq("cart_id", cartId)
        .maybeSingle();
      if (!bundleItem) return { ok: false, message: "That item is no longer in your cart." };
      const glossStock = await stockFor(bundleItem.gloss_variant_id);
      const linerStock = await stockFor(bundleItem.liner_variant_id);
      const glossHeld = await reservedQuantity(admin, cartId, bundleItem.gloss_variant_id, { bundleItemId: bundleItem.id });
      const linerHeld = await reservedQuantity(admin, cartId, bundleItem.liner_variant_id, { bundleItemId: bundleItem.id });
      const glossLeft = (glossStock?.quantity ?? 0) - glossHeld;
      const linerLeft = (linerStock?.quantity ?? 0) - linerHeld;
      if (!glossStock || !linerStock || parsed.data.quantity > glossLeft || parsed.data.quantity > linerLeft) {
        const remaining = Math.max(0, Math.min(glossLeft, linerLeft));
        return { ok: false, message: remaining > 0 ? `Only ${remaining} of this pair can be added.` : "One of these shades is out of stock." };
      }
      const { error } = await admin.from("cart_bundle_items").update({ quantity: parsed.data.quantity }).eq("id", bundleItem.id).eq("cart_id", cartId);
      if (error) return { ok: false, message: mapCommerceError(error.message) };
      refresh();
      return { ok: true, message: "Cart updated." };
    }
    const stock = await stockFor(item.variant_id);
    const heldElsewhere = await reservedQuantity(admin, cartId, item.variant_id, { itemId: parsed.data.itemId });
    if (!stock || heldElsewhere + parsed.data.quantity > stock.quantity) {
      const remaining = Math.max(0, (stock?.quantity ?? 0) - heldElsewhere);
      return { ok: false, message: remaining > 0 ? `Only ${remaining} left of this shade.` : "This shade is out of stock." };
    }
    const { error } = await admin.from("cart_items").update({ quantity: parsed.data.quantity }).eq("id", itemId).eq("cart_id", cartId);
    if (error) return { ok: false, message: mapCommerceError(error.message) };
    refresh();
    return { ok: true, message: "Cart updated." };
  } catch (error) {
    return { ok: false, message: mapCommerceError(error instanceof Error ? error.message : "") };
  }
}

export async function changeCartShade(itemId: string, variantId: string): Promise<ActionState> {
  const parsed = z.object({ itemId: z.uuid(), variantId: z.uuid() }).safeParse({ itemId, variantId });
  if (!parsed.success) return { ok: false, message: "Choose another shade." };
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: mapCommerceError("CHECKOUT_NOT_CONFIGURED") };
  try {
    const cartId = await getOrCreateCartId();
    const { data: item } = await admin
      .from("cart_items")
      .select("id, quantity, variant_id, variant:product_variants(product_id)")
      .eq("id", parsed.data.itemId)
      .eq("cart_id", cartId)
      .maybeSingle();
    if (!item) return { ok: false, message: "That item is no longer in your cart." };
    const currentProduct = Array.isArray(item.variant) ? item.variant[0] : item.variant;
    const { data: next } = await admin
      .from("product_variants")
      .select("id, product_id")
      .eq("id", parsed.data.variantId)
      .maybeSingle();
    if (!next || next.product_id !== currentProduct?.product_id) {
      return { ok: false, message: "Choose a shade from the same product." };
    }
    const stock = await stockFor(parsed.data.variantId);
    if (!stock) return { ok: false, message: "This shade is not available." };
    const { data: sibling } = await admin
      .from("cart_items")
      .select("id, quantity")
      .eq("cart_id", cartId)
      .eq("variant_id", parsed.data.variantId)
      .maybeSingle();
    const merged = (sibling && sibling.id !== item.id ? sibling.quantity : 0) + item.quantity;
    const heldElsewhere = await reservedQuantity(admin, cartId, parsed.data.variantId, { itemId: item.id });
    if (merged > 10 || heldElsewhere + item.quantity > stock.quantity) {
      return { ok: false, message: "There isn't enough stock to move this quantity to that shade." };
    }
    if (sibling && sibling.id !== item.id) {
      await admin.from("cart_items").update({ quantity: merged }).eq("id", sibling.id);
      await admin.from("cart_items").delete().eq("id", item.id);
    } else {
      await admin.from("cart_items").update({ variant_id: parsed.data.variantId }).eq("id", item.id);
    }
    refresh();
    return { ok: true, message: "Shade updated." };
  } catch (error) {
    return { ok: false, message: mapCommerceError(error instanceof Error ? error.message : "") };
  }
}

export async function removeCartItem(itemId: string): Promise<ActionState> {
  return updateCartQuantity(itemId, 0);
}

export async function addBundleToCart(_state: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.object({
    bundleId: z.uuid(),
    glossVariantId: z.uuid(),
    linerVariantId: z.uuid(),
    quantity: z.coerce.number().int().min(1).max(10),
    intent: z.enum(["cart", "buy"]).default("cart"),
  }).safeParse({
    bundleId: formData.get("bundleId"),
    glossVariantId: formData.get("glossVariantId"),
    linerVariantId: formData.get("linerVariantId"),
    quantity: formData.get("quantity"),
    intent: formData.get("intent") || "cart",
  });
  if (!parsed.success) return { ok: false, message: "Choose a gloss shade, a liner shade, and a quantity." };

  try {
    const admin = createAdminClient();
    if (!admin) return { ok: false, message: mapCommerceError("CHECKOUT_NOT_CONFIGURED") };
    const { data: bundle, error: bundleError } = await admin
      .from("bundles")
      .select("id, price, is_published, gloss_product_id, liner_product_id")
      .eq("id", parsed.data.bundleId)
      .maybeSingle();
    if (bundleError || !bundle || !bundle.is_published || bundle.price == null || Number(bundle.price) <= 0) {
      return { ok: false, message: "This set is not available to purchase yet." };
    }
    const { data: gloss } = await admin.from("product_variants").select("id, product_id").eq("id", parsed.data.glossVariantId).maybeSingle();
    const { data: liner } = await admin.from("product_variants").select("id, product_id").eq("id", parsed.data.linerVariantId).maybeSingle();
    if (!gloss || gloss.product_id !== bundle.gloss_product_id || !liner || liner.product_id !== bundle.liner_product_id) {
      return { ok: false, message: "Choose one shade from each product." };
    }
    const glossStock = await stockFor(gloss.id);
    const linerStock = await stockFor(liner.id);
    if (!glossStock || !linerStock) return { ok: false, message: "One of these shades is not available." };
    const cartId = await getOrCreateCartId();
    const { data: existing } = await admin
      .from("cart_bundle_items")
      .select("id, quantity")
      .eq("cart_id", cartId)
      .eq("bundle_id", bundle.id)
      .eq("gloss_variant_id", gloss.id)
      .eq("liner_variant_id", liner.id)
      .maybeSingle();
    const nextQuantity = (existing?.quantity ?? 0) + parsed.data.quantity;
    if (nextQuantity > 10) return { ok: false, message: "You can add up to 10 of each pair." };
    const glossHeld = await reservedQuantity(admin, cartId, gloss.id, { bundleItemId: existing?.id });
    const linerHeld = await reservedQuantity(admin, cartId, liner.id, { bundleItemId: existing?.id });
    if (glossHeld + nextQuantity > glossStock.quantity || linerHeld + nextQuantity > linerStock.quantity) {
      return { ok: false, message: "There isn't enough stock for this pair." };
    }
    if (existing) {
      const { error } = await admin.from("cart_bundle_items").update({ quantity: nextQuantity }).eq("id", existing.id);
      if (error) return { ok: false, message: mapCommerceError(error.message) };
    } else {
      const { error } = await admin.from("cart_bundle_items").insert({
        cart_id: cartId,
        bundle_id: bundle.id,
        gloss_variant_id: gloss.id,
        liner_variant_id: liner.id,
        quantity: parsed.data.quantity,
      });
      if (error) return { ok: false, message: mapCommerceError(error.message) };
    }
    refresh();
  } catch (error) {
    return { ok: false, message: mapCommerceError(error instanceof Error ? error.message : "") };
  }

  if (parsed.data.intent === "buy") redirect("/checkout");
  return { ok: true, message: "Added the Lip Duo to your cart." };
}

export async function applyDiscount(_state: ActionState, formData: FormData): Promise<ActionState> {
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  if (code && !/^[A-Z0-9-]{2,40}$/.test(code)) {
    return { ok: false, message: "Enter a valid discount code." };
  }
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: mapCommerceError("CHECKOUT_NOT_CONFIGURED") };
  try {
    const cartId = await getOrCreateCartId();
    const { error } = await admin.from("carts").update({ discount_code: code || null }).eq("id", cartId);
    if (error) return { ok: false, message: mapCommerceError(error.message) };
    refresh();
    return { ok: true, message: code ? "Code applied. The total is confirmed at checkout." : "Discount removed." };
  } catch (error) {
    return { ok: false, message: mapCommerceError(error instanceof Error ? error.message : "") };
  }
}
