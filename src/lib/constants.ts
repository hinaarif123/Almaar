export const BRAND = {
  name: "LMAR BEAUTY",
  tagline: "HERITAGE IN EVERY GLOW",
  headline: "Heritage in Every Glow.",
} as const;

export const ORDER_STATUSES = [
  "pending_confirmation",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_confirmation: "Pending Confirmation",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};

export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  pending_confirmation: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};

export const PAYMENT_LABELS = {
  cod: "Cash on delivery",
  bank_transfer: "Bank transfer",
} as const;

export const PAYMENT_STATUS_LABELS = {
  unpaid: "Unpaid",
  pending_verification: "Pending verification",
  paid: "Paid",
  refunded: "Refunded",
} as const;

export const CART_COOKIE = "lmar_cart";
