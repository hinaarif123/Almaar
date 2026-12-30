export function mapCommerceError(message: string) {
  if (message.includes("STOCK_UNAVAILABLE")) {
    return "One of the selected shades does not have enough stock.";
  }
  if (message.includes("CART_EMPTY")) return "Your cart is empty.";
  if (message.includes("VARIANT_UNAVAILABLE")) {
    return "A shade in your cart is no longer available. Remove it and try again.";
  }
  if (message.includes("DISCOUNT_INVALID")) return "This discount code cannot be applied.";
  if (message.includes("PAYMENT_UNAVAILABLE")) return "That payment method is not available.";
  if (message.includes("INVALID_PHONE")) return "Enter a valid phone number, including the country code.";
  if (message.includes("INVALID_CUSTOMER")) return "Check the delivery details and try again.";
  if (message.includes("ALREADY_IN_STATUS")) return "This order already has that status.";
  if (message.includes("INVALID_TRANSITION")) return "That status change is not allowed.";
  if (message.includes("NOT_AUTHORIZED")) return "You do not have permission to do that.";
  if (message.includes("SKU_TAKEN")) return "That SKU is already in use.";
  if (message.includes("SLUG_TAKEN")) return "That product URL is already in use.";
  if (message.includes("INVALID_SALE_PRICE")) return "The sale price must be lower than the price.";
  if (message.includes("INVALID_PRICE")) return "Enter a price greater than zero.";
  if (message.includes("INVALID_SHADE")) return "Each shade needs a hex colour such as #C4506A.";
  if (message.includes("VARIANT_REQUIRED")) return "Add at least one shade.";
  if (message.includes("CATEGORY_REQUIRED")) return "Choose a category.";
  if (message.includes("CHECKOUT_NOT_CONFIGURED")) {
    return "Checkout is not configured. Add the Supabase service role key on the server.";
  }
  if (message.includes("SETTINGS_MISSING")) return "Store settings are missing. Run the database migration.";
  return "Something went wrong. Please try again.";
}
