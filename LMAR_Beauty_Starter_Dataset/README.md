# LMAR BEAUTY — Starter Catalogue Dataset

This pack contains starter catalogue data for the first two product lines:
1. LMAR Lip Gloss
2. LMAR Lip Liner

## Files
- `categories.csv` — product categories
- `products.csv` — parent product records
- `product_variants.csv` — shade/variant records with SKU and sample stock
- `bundles.csv` — optional lip duo concept

## Important before publishing
- Prices (PKR 1,290 gloss; PKR 890 liner) are illustrative starting placeholders, not researched market prices or supplier quotes.
- Stock quantity `25` per shade is demo inventory. Replace it with your actual received stock.
- Products are set to `is_published=false` so draft data is not accidentally sold.
- Ingredient lists are intentionally marked pending manufacturer confirmation.
- Do not claim vegan, cruelty-free, long-lasting, SPF, hypoallergenic, or other performance/ethical claims unless supplier documents and testing support them.
- Shade hex codes are visual placeholders; replace them after approving physical samples under suitable lighting.
- Pashto-inspired shade names are brand naming concepts; verify spelling and meanings before printing packaging.

## Suggested import order
1. Import `categories.csv`.
2. Import `products.csv`, mapping `category_key` to the actual category UUID.
3. Import `product_variants.csv`, mapping `product_key` to the actual product UUID.
4. Import `bundles.csv` only if your database has a bundle table.

## Cursor / Supabase mapping
These CSVs use stable text keys (`category_key`, `product_key`, `variant_key`) so they can be mapped to your actual Supabase schema. They do not assume that your database uses these strings as primary keys. Ask Cursor to inspect the real SQL migrations and create an idempotent seed script that maps the keys to generated UUIDs.

Do not import this data directly into production without reviewing prices, stock, ingredients, product descriptions, and schema mappings.
