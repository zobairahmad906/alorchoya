import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CartProvider } from "./cart";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { MobileBottomNav } from "./components";
import { DEFAULT_DESCRIPTION, SITE_NAME, SITE_URL, safeJsonLd } from "../lib/seo";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: `${SITE_NAME} | হোম ডেকর ও ফার্নিচার শপিং বাংলাদেশ`,
    template: `%s | ${SITE_NAME}`,
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "bn_BD",
    alternateLocale: ["en_US"],
    title: `${SITE_NAME} | অনলাইন শপিং বাংলাদেশ`,
    description: DEFAULT_DESCRIPTION,
    images: [{ url: "/nukhbashop-logo.svg", alt: `${SITE_NAME} logo` }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} | অনলাইন শপিং বাংলাদেশ`,
    description: DEFAULT_DESCRIPTION,
    images: ["/nukhbashop-logo.svg"],
  },
  icons: { icon: "/nukhbashop-logo.svg", shortcut: "/nukhbashop-logo.svg", apple: "/nukhbashop-logo.svg" },
};

const siteStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/nukhbashop-logo.svg`,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      publisher: { "@id": `${SITE_URL}/#organization` },
      inLanguage: ["bn-BD", "en"],
    },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();
  return (
    <html lang={locale}>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(siteStructuredData) }}
        />
        <NextIntlClientProvider locale={locale} messages={messages}>
          <CartProvider>
            <>
              {children}
              <MobileBottomNav />
            </>
          </CartProvider>
        </NextIntlClientProvider>
        {/* New Smart Agent Widget */}
        <script
          src="https://dev.newsmartagent.com/widget.js"
          data-key="9d94fbd8-167a-42d2-b3e8-389062ca8b49"
          data-mode="drawer"
          defer
        />
      </body>
    </html>
  );
}
