import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Header } from "../../components";
import ProductClient from "./product-client";
import type { Product } from "../../types";
import {
  canonicalUrl,
  getProductBySlug,
  plainText,
  productImageUrls,
  safeJsonLd,
  SITE_NAME,
  SITE_URL,
} from "../../../lib/seo";

type ProductPageProps = { params: { slug: string } };

function getProductDescription(product: Product): string {
  return (
    plainText(product.description) ||
    `Shop ${product.name} online at ${SITE_NAME} in Bangladesh.`
  );
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const product = await getProductBySlug(params.slug);
  const canonical = canonicalUrl(`/products/${encodeURIComponent(params.slug)}`);

  if (!product) {
    return {
      title: "Product not found",
      robots: { index: false, follow: true },
      alternates: { canonical },
    };
  }

  const title = product.category?.name
    ? `${product.name} | ${product.category.name}`
    : product.name;
  const description = getProductDescription(product);
  const images = productImageUrls(product);
  const socialImages = images.length
    ? images.map((url) => ({ url, alt: product.name }))
    : [{ url: "/nukhbashop-logo.svg", alt: `${SITE_NAME} logo` }];

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      url: canonical,
      siteName: SITE_NAME,
      title,
      description,
      images: socialImages,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: socialImages.map((image) => image.url),
    },
  };
}

function productStructuredData(product: Product, canonical: string) {
  const price = Number(product.discount_price || product.price);
  const totalReviews = Number(product.total_reviews || 0);
  const averageRating = Number(product.average_rating);
  const images = productImageUrls(product);

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: getProductDescription(product),
    ...(images.length ? { image: images } : {}),
    ...(product.base_sku ? { sku: product.base_sku } : {}),
    ...(product.category?.name ? { category: product.category.name } : {}),
    offers: {
      "@type": "Offer",
      url: canonical,
      priceCurrency: "BDT",
      price: Number.isFinite(price) ? price.toFixed(2) : product.price,
      availability:
        product.stock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@id": `${SITE_URL}/#organization` },
    },
    ...(totalReviews > 0 && Number.isFinite(averageRating)
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: averageRating,
            reviewCount: totalReviews,
          },
        }
      : {}),
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const product = await getProductBySlug(params.slug);
  if (!product) notFound();

  const canonical = canonicalUrl(`/products/${encodeURIComponent(product.slug)}`);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(productStructuredData(product, canonical)) }}
      />
      <Header />
      <ProductClient product={product} />
    </>
  );
}
