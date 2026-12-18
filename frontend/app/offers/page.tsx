import type { Metadata } from "next";
import { Header, ProductCatalog } from "../components";
import type { Product } from "../types";
import { getTranslations } from "next-intl/server";
import { canonicalUrl, SITE_NAME } from "../../lib/seo";

export const metadata: Metadata = {
  title: "Offers and discounts",
  description: `See current discounts and special offers on products at ${SITE_NAME}.`,
  alternates: { canonical: canonicalUrl("/offers") },
  openGraph: {
    type: "website",
    url: canonicalUrl("/offers"),
    title: `Offers and discounts | ${SITE_NAME}`,
    description: `Browse current ${SITE_NAME} offers and discounts.`,
  },
  twitter: {
    card: "summary_large_image",
    title: `Offers and discounts | ${SITE_NAME}`,
    description: `Browse current ${SITE_NAME} offers and discounts.`,
    images: ["/nukhbashop-logo.svg"],
  },
};

const API = process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

async function getProducts(): Promise<Product[]> {
  try {
    const response = await fetch(`${API}/products/`, { next: { revalidate: 30 } });
    return response.ok ? response.json() : [];
  } catch {
    return [];
  }
}

export default async function OffersPage() {
  const [products, t] = await Promise.all([
    getProducts(),
    getTranslations("offers")
  ]);

  const discountedProducts = products.filter(product => Boolean(product.discount_price));

  return (
    <>
      <Header />
      <main className="listing-page">
        <div className="listing-shell">
          <div className="listing-heading offer-heading">
            <span className="checkout-kicker">{t("kicker")}</span>
            <h1>{t("title")}</h1>
            <p>{t("subtitle")}</p>
          </div>
          {discountedProducts.length ? (
            <ProductCatalog products={discountedProducts} />
          ) : (
            <section className="empty-cart-card">
              <div>🏷️</div>
              <h2>{t("emptyTitle")}</h2>
              <p>{t("emptyDesc")}</p>
            </section>
          )}
        </div>
      </main>
    </>
  );
}
