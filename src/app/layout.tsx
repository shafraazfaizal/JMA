import type { Metadata, Viewport } from "next";
import "./globals.css";
import PublicChrome from "@/components/layout/PublicChrome";
import PWAInstallBanner from "@/components/pwa/PWAInstallBanner";
import PWAUpdatePrompt from "@/components/pwa/PWAUpdatePrompt";
import StandaloneSync from "@/components/pwa/StandaloneSync";
import { APPLE_SPLASH_SCREENS } from "@/lib/pwa/splash-screens";

// viewport-fit=cover lets the app's teal top bar run under the iPhone notch;
// safe-area padding keeps content clear of it.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Runs before first paint: marks <html data-standalone> when JMA is opened
// from the Home Screen, so the app shell shows with no flicker.
// Runs before first paint: marks <html data-standalone> when opened from the
// Home Screen. Several signals, because iOS doesn't always report all of them:
//  - display-mode: standalone / fullscreen (Android, desktop, newer iOS)
//  - navigator.standalone (iOS)
//  - ?source=pwa from the manifest start_url, remembered for this app session
// StandaloneSync (client) re-checks after hydration and keeps it in place.
const STANDALONE_SCRIPT = `try{var d=document.documentElement,s=window.sessionStorage;if(/[?&]source=pwa(&|$)/.test(location.search)){s.setItem("jma-app","1")}if(window.matchMedia("(display-mode: standalone)").matches||window.matchMedia("(display-mode: fullscreen)").matches||window.navigator.standalone===true||s.getItem("jma-app")==="1"){d.setAttribute("data-standalone","")}}catch(e){}`;

export const metadata: Metadata = {
  title: {
    default: "Jaffna Muslim Association — UK Charity",
    template: "%s | Jaffna Muslim Association",
  },
  description:
    "Jaffna Muslim Association (JMA) is a UK-registered charity serving the Jaffna Muslim community. Donate to support education, healthcare, infrastructure, and welfare projects on the ground in Jaffna.",
  keywords: [
    "Jaffna Muslim charity UK",
    "JMA charity",
    "Jaffna donation",
    "Sri Lanka Muslim charity",
    "Zakat UK",
    "Jaffna Muslim Association",
  ],
  authors: [{ name: "Jaffna Muslim Association" }],
  creator: "SKAYL Studio",
  openGraph: {
    type: "website",
    locale: "en_GB",
    url: process.env.NEXT_PUBLIC_SITE_URL || "https://jaffnamuslimuk.org",
    siteName: "Jaffna Muslim Association",
    title: "Jaffna Muslim Association — UK Registered Charity",
    description: "Serving humanity, one life at a time.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Jaffna Muslim Association",
    description: "UK charity serving the Jaffna Muslim community.",
  },
  robots: {
    index: true,
    follow: true,
  },
  // App identity (manifest, Home Screen icon + name). Set here rather than as
  // hard-coded <head> tags so /admin can swap in its own "JMA Admin" app.
  manifest: "/manifest.json",
  icons: {
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  // NOT `appleWebApp` — Next would add a second status-bar tag ("default"),
  // which overrides our black-translucent one and breaks the app look on iPhone.
  other: { "apple-mobile-web-app-title": "JMA UK" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        {/* Google Fonts — loaded via <link>, NOT next/font */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* Fonts stay as a <link> by design (project rule: no next/font). This lint
            rule targets the old pages/_document setup; in the App Router the root
            layout is shared by every page, so the fonts load site-wide. */}
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Inter:wght@400;500;600&family=Noto+Serif+Display:ital,wght@0,400;0,600;1,400;1,600&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: STANDALONE_SCRIPT }} />
        {/* PWA */}
        <meta name="theme-color" content="#073D47" />
        {APPLE_SPLASH_SCREENS.map((s) => (
          <link key={s.href} rel="apple-touch-startup-image" media={s.media} href={s.href} />
        ))}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body style={{ fontFamily: "var(--font-inter)", margin: 0 }}>
        <PublicChrome>{children}</PublicChrome>
        <PWAInstallBanner />
        <PWAUpdatePrompt />
        <StandaloneSync />
      </body>
    </html>
  );
}