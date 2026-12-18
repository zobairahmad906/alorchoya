import type { Metadata } from "next";
import { Header, ProductCatalog } from "../components";
import type { Product } from "../types";
import { getTranslations } from "next-intl/server";
import { canonicalUrl, getCategoryBySlug, SITE_NAME } from "../../lib/seo";

const API = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

type ShopPageProps = { searchParams: { category?: string } };

export async function generateMetadata({ searchParams }: ShopPageProps): Promise<Metadata> {
  const slug = typeof searchParams.category === "string" ? searchParams.category : "";
  if (!slug) {
    return {
      title: "Shop all products",
      description: `Browse products, prices, and current offers at ${SITE_NAME}, online shopping in Bangladesh.`,
      alternates: { canonical: canonicalUrl("/shop") },
      openGraph: {
        type: "website",
        url: canonicalUrl("/shop"),
        title: `Shop all products | ${SITE_NAME}`,
        description: `Browse the full ${SITE_NAME} online catalog.`,
      },
      twitter: {
        card: "summary_large_image",
        title: `Shop all products | ${SITE_NAME}`,
        description: `Browse the full ${SITE_NAME} online catalog.`,
        images: ["/alorchoya-logo.jpeg"],
      },
    };
  }

  const category = await getCategoryBySlug(slug);
  if (!category) {
    return {
      title: "Shop all products",
      robots: { index: false, follow: true },
      alternates: { canonical: canonicalUrl("/shop") },
    };
  }

  const canonical = canonicalUrl(`/shop?category=${encodeURIComponent(category.slug)}`);
  const title = `${category.name} products`;
  const description = `Browse ${category.name} products, prices, and available offers at ${SITE_NAME} in Bangladesh.`;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { type: "website", url: canonical, title: `${title} | ${SITE_NAME}`, description },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${SITE_NAME}`,
      description,
      images: ["/alorchoya-logo.jpeg"],
    },
  };
}

async function getProducts(): Promise<Product[]> {
  try {
    const response = await fetch(`${API}/products/`, { next: { revalidate: 30 } });
    return response.ok ? response.json() : [];
  } catch {
    return [];
  }
}

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const [products, t] = await Promise.all([
    getProducts(),
    getTranslations("shop")
  ]);

  return (
    <>
      <Header />
      <main className="listing-page">
        <div className="listing-shell">
          <div className="listing-heading">
            <span className="checkout-kicker">{t("kicker")}</span>
            <h1>{t("title")}</h1>
            <p>{t("subtitle")}</p>
          </div>
          <ProductCatalog products={products} initialCategory={searchParams.category || "all"} />
        </div>
      </main>
    </>
  );
}
