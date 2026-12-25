import type { Metadata, Viewport } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import { OfflineBanner } from "@/components/offline-banner";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const schibsted = Schibsted_Grotesk({ variable: "--font-schibsted", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Tchiva — encontre serviços em Angola", template: "%s | Tchiva" },
  description: SITE_DESCRIPTION,
  openGraph: { siteName: SITE_NAME, locale: "pt_AO", type: "website" },
};

export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-AO" className={`${schibsted.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col font-sans">
        <a
          href="#conteudo"
          className="sr-only z-50 rounded-control bg-surface px-4 py-3 font-semibold focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Saltar para o conteúdo
        </a>
        <SiteHeader />
        <OfflineBanner />
        <main id="conteudo" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
