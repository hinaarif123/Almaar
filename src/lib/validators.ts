import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).optional().default("");

export const checkoutSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the full name.").max(80),
  phone: z.string().trim().min(8, "Enter a phone number.").max(20),
  email: optionalText(200),
  city: z.string().trim().min(2, "Enter the city.").max(80),
  address: z.string().trim().min(8, "Enter the complete delivery address.").max(300),
  postalCode: optionalText(20),
  notes: optionalText(500),
  paymentMethod: z.enum(["cod", "bank_transfer"]),
  company: optionalText(80),
});

export const reviewSchema = z.object({
  productId: z.uuid(),
  customerName: z.string().trim().min(2).max(80),
  rating: z.coerce.number().int().min(1).max(5),
  body: z.string().trim().min(10, "Write a short review.").max(1000),
  company: optionalText(80),
});

export const newsletterSchema = z.object({
  email: z.email("Enter a valid email address."),
  company: optionalText(80),
});

export const contactSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: optionalText(200),
  phone: optionalText(20),
  message: z.string().trim().min(10, "Write a message.").max(2000),
  company: optionalText(80),
});

export const variantInputSchema = z.object({
  id: z.uuid().nullable().optional(),
  sku: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(80),
  shadeHex: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Use a hex colour."),
  price: z.number().positive().max(10_000_000),
  salePrice: z.number().positive().nullable().optional(),
  isActive: z.boolean(),
  sortOrder: z.number().int().min(0).max(100),
  quantity: z.number().int().min(0).max(100_000),
});

export const productInputSchema = z.object({
  id: z.uuid().nullable().optional(),
  categoryId: z.uuid(),
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80),
  description: z.string().trim().max(4000).optional().default(""),
  ingredients: z.string().trim().max(4000).optional().default(""),
  isPublished: z.boolean(),
  isArchived: z.boolean(),
  isFeatured: z.boolean(),
  isBestSeller: z.boolean(),
  isSample: z.boolean(),
  variants: z.array(variantInputSchema).min(1).max(30),
});

export const discountInputSchema = z.object({
  id: z.uuid().optional(),
  code: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9-]+$/, "Use letters, numbers or hyphens."),
  discountType: z.enum(["percentage", "fixed"]),
  value: z.number().positive(),
  minOrderValue: z.number().min(0).nullable(),
  usageLimit: z.number().int().positive().nullable(),
  perCustomerLimit: z.number().int().positive().nullable(),
  startsAt: z.string().nullable(),
  expiresAt: z.string().nullable(),
  isActive: z.boolean(),
}).superRefine((value, ctx) => {
  if (value.discountType === "percentage" && value.value > 100) {
    ctx.addIssue({ code: "custom", message: "A percentage discount cannot exceed 100.", path: ["value"] });
  }
  if (value.startsAt && value.expiresAt && value.startsAt > value.expiresAt) {
    ctx.addIssue({ code: "custom", message: "The expiry must be after the start.", path: ["expiresAt"] });
  }
});

export const settingsInputSchema = z.object({
  storeName: z.string().trim().min(2).max(80),
  tagline: z.string().trim().min(2).max(120),
  contactEmail: optionalText(200),
  contactPhone: optionalText(30),
  contactAddress: optionalText(300),
  currency: z.string().trim().regex(/^[A-Z]{3}$/),
  countryCode: z.string().trim().regex(/^[A-Z]{2}$/),
  timezone: z.string().trim().min(3).max(60),
  shippingFlatRate: z.number().min(0).max(1_000_000),
  freeShippingThreshold: z.number().min(0).max(10_000_000),
  codEnabled: z.boolean(),
  bankTransferEnabled: z.boolean(),
  bankTransferInstructions: optionalText(2000),
  lowStockThreshold: z.number().int().min(0).max(1000),
  instagramUrl: optionalText(300),
  facebookUrl: optionalText(300),
  tiktokUrl: optionalText(300),
  announcementEnabled: z.boolean(),
  announcementText: optionalText(240),
});

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2, "Enter a category name.").max(80),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use a short URL slug, such as lip-care.").max(80),
  description: optionalText(400),
});

export const adjustmentSchema = z.object({
  variantId: z.uuid(),
  delta: z.number().int().min(-100000).max(100000).refine((value) => value !== 0, "Enter a quantity change."),
  note: z.string().trim().min(3, "Add a short reason.").max(300),
});

export function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message ?? "Check the form and try again.";
}
