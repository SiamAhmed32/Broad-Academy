import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Hind_Siliguri, Inter } from "next/font/google";
import "./globals.css";
import { FloatingScrollToTop } from "@/components/Layout/Footer/BackToTop";
import MobileBottomNav from "@/components/Layout/MobileBottomNav";
import AppToaster from "@/components/ui/AppToaster";
import { getCurrentUser } from "@/lib/auth/session";
import { getNavSession } from "@/lib/nav/session";
import { getSiteUrl } from "@/lib/site/url";
import { Analytics } from "@vercel/analytics/next";
import Script from "next/script";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-inter",
  display: "swap",
});

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hind-siliguri",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // NOTE: deliberately NOT viewportFit: "cover". Enabling it would make
  // env(safe-area-inset-*) resolve to real values (they are all 0 today), but
  // it also extends the layout viewport under the iOS home indicator — which
  // would drop every existing `fixed bottom-0` element into that strip: the
  // mobile CTA bars in CourseDetailPage and ExamLobbyClient, ExamTakeClient's
  // footer, and the bottom-sheet modals. Turning it on means adding bottom
  // insets to those first.
};

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: "Broad Academy",
    template: "%s | Broad Academy",
  },
  description: "Learn Today, Lead Tomorrow, Grow to Infinity.",
};

async function MobileNavigation() {
  const user = await getCurrentUser();
  const navSession = user ? await getNavSession(user) : null;

  return (
    <MobileBottomNav
      canViewNotifications={navSession?.canViewNotifications ?? false}
      signedIn={Boolean(user)}
      initialUnreadCount={navSession?.unreadCount ?? 0}
    />
  );
}

// Google Analytics 4 only loads when a measurement ID (G-XXXXXXXXXX) is configured.
const GA_MEASUREMENT_ID = /^G-[A-Z0-9]+$/.test(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? "")
  ? process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID
  : undefined;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`antialiased ${inter.variable} ${hindSiliguri.variable}`}
    >
      <body className="min-h-screen flex flex-col">
        <div id="top" className="h-px w-full shrink-0" aria-hidden="true" />
        {children}
        <FloatingScrollToTop />
        <Suspense fallback={null}>
          <MobileNavigation />
        </Suspense>
        <AppToaster />
        <Analytics />
        {GA_MEASUREMENT_ID ? (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_MEASUREMENT_ID}');`}
            </Script>
          </>
        ) : null}
      </body>
    </html>
  );
}
