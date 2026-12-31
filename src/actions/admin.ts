"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { mapCommerceError } from "@/lib/errors";
import { safeAdminPath, slugify } from "@/lib/utils";
import {
  adjustmentSchema,
  categoryInputSchema,
  discountInputSchema,
  firstIssue,
  productInputSchema,
  settingsInputSchema,
} from "@/lib/validators";
import type { ActionState } from "@/actions/cart";

function done(message: string): ActionState {
  return { ok: true, message };
}

function failed(error: unknown): ActionState {
  const message = error instanceof Error ? error.message : "Something went wrong.";
  return { ok: false, message: mapCommerceError(message) };
}

export async function signIn(_state: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeAdminPath(String(formData.get("next") ?? "/admin"));
  if (!email || password.length < 8) return { ok: false, message: "Enter your email and password." };

  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };
  const { data: signedIn, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !signedIn.user) return { ok: false, message: "Those sign-in details were not accepted." };
  const { data: role } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", signedIn.user.id)
    .eq("role", "admin")
    .maybeSingle();
  if (!role) {
    await supabase.auth.signOut();
    return { ok: false, message: "This account is not an administrator." };
  }
  redirect(next);
}

export async function signOut() {
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut();
  redirect("/admin/login");
}

export async function requestPasswordReset(_state: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email.includes("@")) return { ok: false, message: "Enter the admin email address." };
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  if (!supabase) return { ok: false, message: "Supabase is not configured." };
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${site}/auth/callback?next=/admin/reset`,
  });
  return { ok: true, message: "If this email belongs to an account, a reset link is on its way." };
}

export async function updatePassword(_state: ActionState, formData: FormData): Promise<ActionState> {
  const password = String(formData.get("password") ?? "");
  if (password.length < 12) return { ok: false, message: "Use at least 12 characters." };
  const { getSessionUser } = await import("@/lib/auth");
  const { supabase, user } = await getSessionUser();
  if (!supabase || !user) return { ok: false, message: "Open the reset link again, then choose a password." };
  const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
  if (!role) return { ok: false, message: "This account is not an administrator." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, message: "The password could not be updated." };
  redirect("/admin");
}

export async function saveProduct(input: unknown): Promise<ActionState & { id?: string }> {
  const parsed = productInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  for (const variant of parsed.data.variants) {
    if (variant.salePrice != null && variant.salePrice >= variant.price) {
      return { ok: false, message: "Each sale price must be lower than its price." };
    }
  }
  try {
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase.rpc("admin_save_product", {
      p_payload: {
        id: parsed.data.id ?? null,
        category_id: parsed.data.categoryId,
        name: parsed.data.name,
        slug: parsed.data.slug,
        description: parsed.data.description,
        ingredients: parsed.data.ingredients,
        is_published: parsed.data.isPublished,
        is_archived: parsed.data.isArchived,
        is_featured: parsed.data.isFeatured,
        is_best_seller: parsed.data.isBestSeller,
        is_sample: parsed.data.isSample,
        variants: parsed.data.variants.map((variant, index) => ({
          id: variant.id ?? null,
          sku: variant.sku,
          name: variant.name,
          shade_hex: variant.shadeHex,
          price: variant.price,
          sale_price: variant.salePrice ?? null,
          is_active: variant.isActive,
          sort_order: variant.sortOrder || index + 1,
          quantity: variant.quantity,
        })),
      },
    });
    if (error) return failed(new Error(error.message));
    revalidatePath("/", "layout");
    revalidatePath("/shop");
    revalidatePath("/admin/products");
    return { ok: true, message: "Product saved.", id: String(data) };
  } catch (error) {
    return failed(error);
  }
}

export async function archiveProduct(productId: string, archived: boolean): Promise<ActionState> {
  try {
    const { supabase } = await requireAdmin();
    const patch = archived
      ? { is_archived: true, is_published: false }
      : { is_archived: false };
    const { error } = await supabase.from("products").update(patch).eq("id", productId);
    if (error) return failed(new Error(error.message));
    revalidatePath("/admin/products");
    revalidatePath("/shop");
    return done(archived ? "Product archived." : "Product restored.");
  } catch (error) {
    return failed(error);
  }
}

export async function saveLipDuo(input: { price: string; description: string; isPublished: boolean }): Promise<ActionState> {
  const priceText = input.price.trim();
  const price = priceText === "" ? null : Number(priceText);
  if (priceText !== "" && (!Number.isFinite(price) || (price ?? 0) <= 0 || (price ?? 0) > 1000000)) {
    return { ok: false, message: "Enter a price greater than zero, or leave it blank." };
  }
  const description = input.description.trim();
  if (description.length > 800) return { ok: false, message: "Keep the description under 800 characters." };
  if (input.isPublished && price == null) {
    return { ok: false, message: "Set a price before publishing the Lip Duo." };
  }
  try {
    const { supabase } = await requireAdmin();
    const { data: bundle, error: lookupError } = await supabase
      .from("bundles")
      .select("id")
      .eq("slug", "lmar-lip-duo")
      .maybeSingle();
    if (lookupError || !bundle) return { ok: false, message: "The Lip Duo is not in the database yet. Run the catalogue migration and seed." };
    const { error } = await supabase
      .from("bundles")
      .update({
        price,
        description: description || null,
        is_published: Boolean(input.isPublished && price != null),
      })
      .eq("id", bundle.id);
    if (error) return failed(new Error(error.message));
    revalidatePath("/", "layout");
    revalidatePath("/shop");
    revalidatePath("/lip-collection");
    revalidatePath("/admin/products");
    return done(input.isPublished && price != null ? "Lip Duo published." : "Lip Duo saved. It stays hidden until it has a price and is published.");
  } catch (error) {
    return failed(error);
  }
}

export async function uploadProductImage(formData: FormData): Promise<void> {
  const productId = String(formData.get("productId") ?? "");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) throw new Error("Choose an image.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Images must be 5 MB or smaller.");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Use a JPG, PNG or WebP image.");
  }
  const { supabase } = await requireAdmin();
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${productId}/${crypto.randomUUID()}.${extension}`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { error: uploadError } = await supabase.storage.from("product-media").upload(path, bytes, {
    contentType: file.type,
    upsert: false,
  });
  if (uploadError) throw new Error(uploadError.message);
  const { count } = await supabase
    .from("product_images")
    .select("id", { count: "exact", head: true })
    .eq("product_id", productId);
  const { error } = await supabase.from("product_images").insert({
    product_id: productId,
    storage_path: path,
    alt_text: String(formData.get("alt") ?? "").slice(0, 160) || null,
    is_primary: (count ?? 0) === 0,
    sort_order: count ?? 0,
  });
  if (error) throw new Error(error.message);
  revalidatePath(`/admin/products/${productId}`);
  revalidatePath("/shop");
}

export async function deleteProductImage(imageId: string, path: string, productId: string): Promise<ActionState> {
  try {
    const { supabase } = await requireAdmin();
    await supabase.storage.from("product-media").remove([path]);
    const { error } = await supabase.from("product_images").delete().eq("id", imageId);
    if (error) return failed(new Error(error.message));
    revalidatePath(`/admin/products/${productId}`);
    return done("Image removed.");
  } catch (error) {
    return failed(error);
  }
}

export async function makePrimaryImage(imageId: string, productId: string): Promise<ActionState> {
  try {
    const { supabase } = await requireAdmin();
    await supabase.from("product_images").update({ is_primary: false }).eq("product_id", productId);
    const { error } = await supabase.from("product_images").update({ is_primary: true }).eq("id", imageId);
    if (error) return failed(new Error(error.message));
    revalidatePath(`/admin/products/${productId}`);
    return done("Primary image updated.");
  } catch (error) {
    return failed(error);
  }
}

export async function saveCategory(_state: ActionState, formData: FormData): Promise<ActionState> {
  const name = String(formData.get("name") ?? "");
  const rawSlug = String(formData.get("slug") ?? "").trim();
  const parsed = categoryInputSchema.safeParse({
    name,
    slug: slugify(rawSlug || name),
    description: formData.get("description") ?? "",
  });
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  const { supabase } = await requireAdmin();
  try {
    const { error } = await supabase.from("categories").insert({
      name: parsed.data.name,
      slug: parsed.data.slug,
      description: parsed.data.description || null,
      is_published: true,
    });
    if (error) {
      return {
        ok: false,
        message: error.message.includes("duplicate") || error.code === "23505"
          ? "That category URL already exists."
          : error.message,
      };
    }
    revalidatePath("/admin/products");
    revalidatePath("/shop");
    return { ok: true, message: "Category added." };
  } catch (error) {
    return failed(error);
  }
}

export async function saveDiscount(input: unknown): Promise<ActionState> {
  const parsed = discountInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  try {
    const { supabase } = await requireAdmin();
    const row = {
      code: parsed.data.code.toUpperCase(),
      discount_type: parsed.data.discountType,
      value: parsed.data.value,
      min_order_value: parsed.data.minOrderValue,
      usage_limit: parsed.data.usageLimit,
      per_customer_limit: parsed.data.perCustomerLimit,
      starts_at: parsed.data.startsAt ? new Date(parsed.data.startsAt).toISOString() : null,
      expires_at: parsed.data.expiresAt ? new Date(parsed.data.expiresAt).toISOString() : null,
      is_active: parsed.data.isActive,
    };
    const query = parsed.data.id
      ? supabase.from("discount_codes").update(row).eq("id", parsed.data.id)
      : supabase.from("discount_codes").insert(row);
    const { error } = await query;
    if (error) return { ok: false, message: error.message.includes("duplicate") ? "That code already exists." : error.message };
    revalidatePath("/admin/promotions");
    return done("Discount saved.");
  } catch (error) {
    return failed(error);
  }
}

export async function setDiscountActive(id: string, isActive: boolean): Promise<ActionState> {
  try {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.from("discount_codes").update({ is_active: isActive }).eq("id", id);
    if (error) return failed(new Error(error.message));
    revalidatePath("/admin/promotions");
    return done(isActive ? "Discount activated." : "Discount paused.");
  } catch (error) {
    return failed(error);
  }
}

export async function transitionOrder(orderId: string, toStatus: string, note: string, tracking: string): Promise<ActionState> {
  try {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.rpc("transition_order_status", {
      p_order_id: orderId,
      p_to_status: toStatus,
      p_note: note || null,
      p_tracking: tracking || null,
    });
    if (error) return failed(new Error(error.message));
    revalidatePath("/admin");
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${orderId}`);
    revalidatePath("/admin/analytics");
    revalidatePath("/admin/inventory");
    return done("Order updated.");
  } catch (error) {
    return failed(error);
  }
}

export async function updateOrderDetails(orderId: string, internalNotes: string, tracking: string, paymentStatus: string): Promise<ActionState> {
  try {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.rpc("admin_update_order", {
      p_order_id: orderId,
      p_internal_notes: internalNotes,
      p_tracking: tracking,
      p_payment_status: paymentStatus,
    });
    if (error) return failed(new Error(error.message));
    revalidatePath(`/admin/orders/${orderId}`);
    return done("Order details saved.");
  } catch (error) {
    return failed(error);
  }
}

export async function adjustInventory(input: unknown): Promise<ActionState> {
  const parsed = adjustmentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  try {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.rpc("admin_adjust_inventory", {
      p_variant_id: parsed.data.variantId,
      p_delta: parsed.data.delta,
      p_note: parsed.data.note,
    });
    if (error) return failed(new Error(error.message));
    revalidatePath("/admin/inventory");
    revalidatePath("/shop");
    return done("Stock updated.");
  } catch (error) {
    return failed(error);
  }
}

export async function saveSettings(input: unknown): Promise<ActionState> {
  const parsed = settingsInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  if (parsed.data.contactEmail && !parsed.data.contactEmail.includes("@")) {
    return { ok: false, message: "Enter a valid contact email or leave it blank." };
  }
  try {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.from("store_settings").update({
      store_name: parsed.data.storeName,
      tagline: parsed.data.tagline,
      contact_email: parsed.data.contactEmail,
      contact_phone: parsed.data.contactPhone,
      contact_address: parsed.data.contactAddress,
      currency: parsed.data.currency,
      country_code: parsed.data.countryCode,
      timezone: parsed.data.timezone,
      shipping_flat_rate: parsed.data.shippingFlatRate,
      free_shipping_threshold: parsed.data.freeShippingThreshold,
      cod_enabled: parsed.data.codEnabled,
      bank_transfer_enabled: parsed.data.bankTransferEnabled,
      bank_transfer_instructions: parsed.data.bankTransferInstructions,
      low_stock_threshold: parsed.data.lowStockThreshold,
      instagram_url: parsed.data.instagramUrl,
      facebook_url: parsed.data.facebookUrl,
      tiktok_url: parsed.data.tiktokUrl,
      announcement_enabled: parsed.data.announcementEnabled,
      announcement_text: parsed.data.announcementText,
    }).eq("id", 1);
    if (error) return failed(new Error(error.message));
    await supabase.from("shipping_zones").upsert({
      country_code: parsed.data.countryCode,
      name: parsed.data.countryCode,
      currency: parsed.data.currency,
      flat_rate: parsed.data.shippingFlatRate,
      free_shipping_threshold: parsed.data.freeShippingThreshold,
      is_active: true,
    }, { onConflict: "country_code" });
    revalidatePath("/", "layout");
    revalidatePath("/admin/settings");
    return done("Settings saved.");
  } catch (error) {
    return failed(error);
  }
}

export async function uploadLogo(formData: FormData): Promise<void> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) throw new Error("Choose a logo file.");
  if (file.size > 2 * 1024 * 1024) throw new Error("The logo must be 2 MB or smaller.");
  if (!["image/png", "image/svg+xml", "image/webp", "image/jpeg"].includes(file.type)) {
    throw new Error("Use a PNG, SVG, WebP or JPG logo.");
  }
  const { supabase } = await requireAdmin();
  const extension = file.type.split("/")[1]?.replace("svg+xml", "svg") ?? "png";
  const path = `logo/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await supabase.storage.from("brand-media").upload(path, new Uint8Array(await file.arrayBuffer()), {
    contentType: file.type,
  });
  if (uploadError) throw new Error(uploadError.message);
  const { error } = await supabase.from("store_settings").update({ logo_path: path }).eq("id", 1);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}

export async function moderateReview(id: string, published: boolean): Promise<ActionState> {
  try {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.from("product_reviews").update({ is_published: published }).eq("id", id);
    if (error) return failed(new Error(error.message));
    revalidatePath("/admin/reviews");
    revalidatePath("/");
    return done(published ? "Review published." : "Review hidden.");
  } catch (error) {
    return failed(error);
  }
}

export async function deleteReview(id: string): Promise<ActionState> {
  try {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.from("product_reviews").delete().eq("id", id);
    if (error) return failed(new Error(error.message));
    revalidatePath("/admin/reviews");
    return done("Review deleted.");
  } catch (error) {
    return failed(error);
  }
}

export async function markMessageRead(id: string): Promise<ActionState> {
  try {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.from("contact_messages").update({ is_read: true }).eq("id", id);
    if (error) return failed(new Error(error.message));
    revalidatePath("/admin/messages");
    return done("Marked as read.");
  } catch (error) {
    return failed(error);
  }
}
