# LMAR BEAUTY

Production storefront and admin for LMAR BEAUTY. Customers can browse, filter, and check out with cash on delivery or a manual bank transfer. Administrators confirm orders, manage stock, and read sales from real order records.

## Stack

- Next.js App Router, TypeScript, Tailwind CSS
- shadcn-style UI (`src/components/ui`) and Lucide icons
- Supabase Postgres, Auth, and Storage
- Zod validation on the server
- Deployable on Vercel

## Setup

1. Create a Supabase project.
2. In the SQL editor, run `supabase/migrations/20261216000000_init.sql`, then `supabase/migrations/20261216010000_catalogue.sql`.
3. Run `supabase/seed.sql` for the launch catalogue. It inserts LMAR Lip Gloss (PKR 1,290) and LMAR Lip Liner (PKR 890) with four shades each, and an unpublished LMAR Lip Duo with no price. The seed does not update a product, shade, price, image, or stock row that already exists. Products added later in admin stay unpublished until an admin publishes them. With `.env.local` in place, `npm run seed:catalogue` loads the same rows and uploads the placeholder images to Storage.
4. Copy `.env.example` to `.env.local` and fill in the Supabase URL, anon key, and service role key.
5. Create the first administrator. Public registration cannot create one.

```bash
npm install
npm run bootstrap-admin
npm run dev
```

Sign in at `/admin/login`.

In Supabase Auth, set the site URL and add `http://localhost:3000/auth/callback` (and the Vercel URL) to the redirect allow list so password resets work.

## Vercel

Set the same environment variables in the project settings. Do not prefix the service role key with `NEXT_PUBLIC_`. The service role is imported only from server modules.

`NEXT_PUBLIC_SITE_URL` should be the production origin, without a trailing slash.

## Stock policy

Sellable quantity lives on `inventory.quantity` and cannot go below zero.

Placing an order deducts stock in the same database transaction as the order insert. A pending order therefore holds the units, which stops an oversell. Cancelling the order, or marking a delivered order as returned, adds the units back and writes an inventory movement. Manual changes from the product editor or the inventory screen also write a movement with the acting admin.

Order status can only move along this path:

Pending Confirmation → Confirmed → Processing → Shipped → Delivered → Returned

Cancellation is allowed until the order is shipped. A second confirmation is rejected because the order is no longer pending.

## Revenue

Dashboard revenue is the total of orders whose current status is Delivered, dated from the moment they were marked delivered. Placed, confirmed and shipped orders are shown as operations, not as revenue. Cancelled and returned orders are excluded. If a period has no delivered orders, the charts stay empty.

## Currency and shipping

The store starts in PKR with cash on delivery enabled for Pakistan. Shipping price and the free-shipping threshold come from store settings. Complimentary shipping is based on the subtotal before any discount. A matching row in `shipping_zones` is kept so a later Saudi Arabia or UAE zone can be added without rewriting checkout. Card numbers are never collected.

## Security

- Row Level Security is enabled on store tables.
- Anonymous visitors can read published products, categories, reviews and public settings.
- Carts have no browser policies. Server actions use the service role and the cart id from an httpOnly cookie.
- Checkout prices, discounts and stock are calculated inside `checkout_cart`. The browser cannot submit a price.
- Admin changes go through the signed-in user, and the database functions reject anyone who is not in `user_roles` as `admin`.
- Order confirmation pages require the unguessable access token issued at checkout. Order tracking requires the order number and phone number, and it does not reveal the address.
"# Almaar" 
