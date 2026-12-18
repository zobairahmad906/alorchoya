import type { Product } from "../app/types";

export const SITE_URL = "https://nukhbashop.com";
export const SITE_NAME = "NukhbaShop";
export const DEFAULT_DESCRIPTION =
  "Shop home decor, furniture, lifestyle essentials and everyday products online in Bangladesh at NukhbaShop. Browse products, prices and current offers.";

const API_BASE = (
  process.env.INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:8000/api"
).replace(/\/+$/, "");

export function canonicalUrl(path: string): string {
  return new URL(path, SITE_URL).toString();
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  try {
    const response = await fetch(`${API_BASE}/products/${encodeURIComponent(slug)}/`, {
      cache: "no-store",
    });
    if (!response.ok) return null;
    return (await response.json()) as Product;
  } catch {
    return null;
  }
}

export async function getCategoryBySlug(slug: string): Promise<{ name: string; slug: string } | null> {
  try {
    const response = await fetch(`${API_BASE}/categories/`, { next: { revalidate: 300 } });
    if (!response.ok) return null;
    const categories = (await response.json()) as { name: string; slug: string }[];
    return categories.find((category) => category.slug === slug) || null;
  } catch {
    return null;
  }
}

export function plainText(value: string | null | undefined, maxLength = 160): string {
  const text = (value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[\*_`#>\[\]!]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

export function productImageUrls(product: Product): string[] {
  const images = [...(product.images || [])].sort(
    (left, right) => Number(right.is_primary) - Number(left.is_primary),
  );
  return images
    .map((image) => image.image || image.card_image || image.hero_desktop || image.hero_mobile)
    .filter((image): image is string => Boolean(image))
    .map((image) => {
      try {
        return new URL(image, SITE_URL).toString();
      } catch {
        return "";
      }
    })
    .filter(Boolean)
    .filter((url, index, all) => all.indexOf(url) === index);
}

export function safeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
