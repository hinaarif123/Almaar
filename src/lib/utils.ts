import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function one<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

export function asNumber(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return 0;
  const amount = typeof value === "number" ? value : Number(value);
  return Number.isFinite(amount) ? amount : 0;
}

export function unitPrice(price: number, salePrice: number | null | undefined) {
  if (salePrice != null && salePrice > 0 && salePrice < price) return salePrice;
  return price;
}

export function storagePublicUrl(bucket: string, path: string | null | undefined) {
  if (!path) return null;
  if (path.startsWith("https://") || path.startsWith("http://") || path.startsWith("/")) return path;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return null;
  return `${base}/storage/v1/object/public/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export function localCatalogueFallback(path: string | null | undefined) {
  if (!path || !path.includes("catalogue/")) return null;
  const file = path.split("/").pop() ?? "";
  if (!/^[\w.-]+$/.test(file)) return null;
  return `/catalogue/${file}`;
}

export function safeAdminPath(value: string | null | undefined) {
  if (!value || !value.startsWith("/admin") || value.startsWith("//") || value.startsWith("/admin/login")) {
    return "/admin";
  }
  return value;
}
