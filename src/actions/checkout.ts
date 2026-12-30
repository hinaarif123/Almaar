"use server";

import { redirect } from "next/navigation";
import { mapCommerceError } from "@/lib/errors";
import { isValidPhone, normalizePhone } from "@/lib/phone";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/auth";
import { getCartId, quoteCart } from "@/lib/commerce";
import { checkoutSchema, firstIssue } from "@/lib/validators";
import type { ActionState } from "@/actions/cart";

export async function placeOrder(_state: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = checkoutSchema.safeParse({
    fullName: formData.get("fullName"),
    phone: formData.get("phone"),
    email: formData.get("email") ?? "",
    city: formData.get("city"),
    address: formData.get("address"),
    postalCode: formData.get("postalCode") ?? "",
    notes: formData.get("notes") ?? "",
    paymentMethod: formData.get("paymentMethod"),
    company: formData.get("company") ?? "",
  });
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  if (parsed.data.company) redirect("/checkout");
  if (parsed.data.email && !parsed.data.email.includes("@")) {
    return { ok: false, message: "Enter a valid email or leave it blank." };
  }
  const phone = normalizePhone(parsed.data.phone);
  if (!isValidPhone(phone)) {
    return { ok: false, message: "Enter a valid phone number. A Pakistan mobile starting with 03 is accepted." };
  }

  const admin = createAdminClient();
  if (!admin) return { ok: false, message: mapCommerceError("CHECKOUT_NOT_CONFIGURED") };
  const cartId = await getCartId();
  if (!cartId) return { ok: false, message: "Your cart is empty." };

  const { user } = await getSessionUser();
  const { data, error } = await admin.rpc("checkout_cart", {
    p_cart_id: cartId,
    p_payload: {
      full_name: parsed.data.fullName,
      phone,
      email: parsed.data.email,
      city: parsed.data.city,
      address: parsed.data.address,
      postal_code: parsed.data.postalCode,
      notes: parsed.data.notes,
      payment_method: parsed.data.paymentMethod,
      user_id: user?.id ?? null,
    },
    p_commit: true,
  });

  if (error) return { ok: false, message: mapCommerceError(error.message) };
  const result = data as { order_number?: string; access_token?: string } | null;
  if (!result?.order_number || !result.access_token) {
    return { ok: false, message: "The order could not be created." };
  }
  redirect(`/checkout/confirmation/${result.order_number}?token=${result.access_token}`);
}

export async function trackOrder(_state: ActionState, formData: FormData): Promise<ActionState & { result?: unknown }> {
  const orderNumber = String(formData.get("orderNumber") ?? "").trim().toUpperCase();
  const phone = normalizePhone(String(formData.get("phone") ?? ""));
  if (!/^LMAR-[0-9]{6}-[A-Z0-9]{6}$/.test(orderNumber) || !isValidPhone(phone)) {
    return { ok: false, message: "Enter the order number and the phone number used at checkout." };
  }
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: mapCommerceError("CHECKOUT_NOT_CONFIGURED") };
  const { data, error } = await admin.rpc("track_order", {
    p_order_number: orderNumber,
    p_phone: phone,
  });
  if (error) return { ok: false, message: mapCommerceError(error.message) };
  const result = data as { ok?: boolean };
  if (!result?.ok) return { ok: false, message: "No order matched that number and phone." };
  return { ok: true, message: "Order found.", result };
}

export async function checkoutReady() {
  const { quote, configured } = await quoteCart();
  return { quote, configured };
}
