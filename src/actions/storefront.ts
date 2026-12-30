"use server";

import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { contactSchema, firstIssue, newsletterSchema, reviewSchema } from "@/lib/validators";
import { isValidPhone, normalizePhone } from "@/lib/phone";
import type { ActionState } from "@/actions/cart";

export async function subscribeNewsletter(_state: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = newsletterSchema.safeParse({
    email: formData.get("email"),
    company: formData.get("company") ?? "",
  });
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  if (parsed.data.company) return { ok: true, message: "Thank you. You are on the list." };
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: "Newsletter signup is not available yet." };
  const email = parsed.data.email.toLowerCase();
  const { error } = await admin.from("newsletter_subscribers").insert({ email });
  if (error && !error.message.toLowerCase().includes("duplicate")) {
    return { ok: false, message: "Could not save your email. Try again shortly." };
  }
  return { ok: true, message: "Thank you. You are on the list." };
}

export async function sendContact(_state: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = contactSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email") ?? "",
    phone: formData.get("phone") ?? "",
    message: formData.get("message"),
    company: formData.get("company") ?? "",
  });
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  if (parsed.data.company) return { ok: true, message: "Message received. We will reply if a contact detail was included." };
  if (!parsed.data.email && !parsed.data.phone) {
    return { ok: false, message: "Add an email or a phone number so we can reply." };
  }
  if (parsed.data.email && !z.email().safeParse(parsed.data.email).success) {
    return { ok: false, message: "Enter a valid email or leave it blank." };
  }
  const phone = parsed.data.phone ? normalizePhone(parsed.data.phone) : "";
  if (phone && !isValidPhone(phone)) return { ok: false, message: "Enter a valid phone number or leave it blank." };
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: "Messages are not available until the store is connected." };
  const { error } = await admin.from("contact_messages").insert({
    full_name: parsed.data.fullName,
    email: parsed.data.email || null,
    phone: phone || null,
    message: parsed.data.message,
  });
  if (error) return { ok: false, message: "Could not send your message. Try again shortly." };
  return { ok: true, message: "Message received. We will reply using the details you left." };
}

export async function submitReview(_state: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = reviewSchema.safeParse({
    productId: formData.get("productId"),
    customerName: formData.get("customerName"),
    rating: formData.get("rating"),
    body: formData.get("body"),
    company: formData.get("company") ?? "",
  });
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  if (parsed.data.company) return { ok: true, message: "Thank you. Reviews are published after they are read." };
  const admin = createAdminClient();
  if (!admin) return { ok: false, message: "Reviews are not available until the store is connected." };
  const { data: product } = await admin
    .from("products")
    .select("id")
    .eq("id", parsed.data.productId)
    .eq("is_published", true)
    .eq("is_archived", false)
    .maybeSingle();
  if (!product) return { ok: false, message: "This product is not open for reviews." };
  const { error } = await admin.from("product_reviews").insert({
    product_id: parsed.data.productId,
    customer_name: parsed.data.customerName,
    rating: parsed.data.rating,
    body: parsed.data.body,
    is_published: false,
  });
  if (error) return { ok: false, message: "Could not save your review." };
  return { ok: true, message: "Thank you. Your review will appear after it is published." };
}
