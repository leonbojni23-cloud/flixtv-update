import type { Metadata, Viewport } from "next";
import Script from "next/script";
import type { ReactNode } from "react";
import "./globals.css";
import { AppProviders } from "@/components/AppProviders";
import { APP_NAME, SITE_URL } from "@/lib/constants";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Watch Free Movies & TV Shows Online | FLIXTV",
    template: "%s",
  },
  description:
    "Watch free movies and TV shows online in HD. Stream trending films, popular series and anime with no sign up required on FLIXTV.",
  applicationName: APP_NAME,
  appleWebApp: {
    capable: true,
    title: APP_NAME,
    statusBarStyle: "black-translucent",
  },
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/brand/favicon.svg", type: "image/svg+xml" },
      { url: "/brand/favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: "/brand/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    siteName: APP_NAME,
    title: "Watch Free Movies & TV Shows Online | FLIXTV",
    description:
      "Watch free movies and TV shows online in HD. Stream trending films, popular series and anime with no sign up required.",
    url: "/",
    images: [{ url: "/brand/icon-512.png", width: 512, height: 512, alt: "FLIXTV" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Watch Free Movies & TV Shows Online | FLIXTV",
    description: "Stream trending films, popular series and anime in HD with no sign up required.",
    images: ["/brand/icon-512.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
  other: {
    "theme-color": "#05060b",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#05060b",
};

const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Montserrat:wght@600;700;800;900&family=Outfit:wght@500;600;700;800&display=swap";

/**
 * Loads the web-font stylesheet without blocking first paint. On slow or
 * restricted networks the UI renders immediately with the local fallback
 * stack and swaps to Inter/Montserrat/Outfit as soon as they arrive.
 */
const FONT_LOADER_SCRIPT = `(function(){var l=document.getElementById('bf-google-fonts');if(!l)return;function on(){try{l.media='all'}catch(e){}}l.addEventListener('load',on);l.addEventListener('error',function(){try{l.remove()}catch(e){}});setTimeout(function(){if(l.sheet)on()},1200)})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="preload" as="style" href={GOOGLE_FONTS_HREF} />
        <link id="bf-google-fonts" rel="stylesheet" href={GOOGLE_FONTS_HREF} media="print" />
        <script dangerouslySetInnerHTML={{ __html: FONT_LOADER_SCRIPT }} />
      </head>
      <body className="overflow-x-hidden bg-gray-900 text-white antialiased">
        <AppProviders>{children}</AppProviders>
        <Script src="/register-sw.js" strategy="afterInteractive" />
        <Script src="/prefetch-links.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
