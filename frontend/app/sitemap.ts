import type { MetadataRoute } from "next";
import type { Product } from "./types";
import { SITE_URL } from "../lib/seo";

export const dynamic = "force-dynamic";

const API_BASE = (
  process.env.INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:8000/api"
).replace(/\/+$/, "");

async function getActiveProducts(): Promise<Product[]> {
  try {
    const response = await fetch(`${API_BASE}/products/`, { cache: "no-store" });
    if (!response.ok) return [];
    const products = (await response.json()) as Product[];
    return Array.isArray(products) ? products : [];
  } catch {
    return [];
  }
}

async function getCategories(): Promise<{ slug: string }[]> {
  try {
    const response = await fetch(`${API_BASE}/categories/`, { next: { revalidate: 300 } });
    if (!response.ok) return [];
    const categories = (await response.json()) as { slug?: string }[];
    return Array.isArray(categories)
      ? categories.filter((category): category is { slug: string } => Boolean(category.slug))
      : [];
  } catch {
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, apiCategories] = await Promise.all([getActiveProducts(), getCategories()]);
  const now = new Date();
  const categories = new Map<string, Date | undefined>();

  for (const product of products) {
    const slug = product.category?.slug;
    if (!slug) continue;
    const updatedAt = product.updated_at ? new Date(product.updated_at) : undefined;
    const current = categories.get(slug);
    if (!categories.has(slug) || (updatedAt && (!current || updatedAt > current))) {
      categories.set(slug, updatedAt || current);
    }
  }

  for (const category of apiCategories) {
    if (!categories.has(category.slug)) categories.set(category.slug, undefined);
  }

  const entries: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/shop`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/categories`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/offers`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
  ];

  for (const [slug, updatedAt] of Array.from(categories.entries())) {
    entries.push({
      url: `${SITE_URL}/shop?category=${encodeURIComponent(slug)}`,
      lastModified: updatedAt || now,
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  for (const product of products) {
    if (!product.slug) continue;
    entries.push({
      url: `${SITE_URL}/products/${encodeURIComponent(product.slug)}`,
      lastModified: product.updated_at ? new Date(product.updated_at) : now,
      changeFrequency: "weekly",
      priority: 0.8,
    });
  }

  return entries;
}
