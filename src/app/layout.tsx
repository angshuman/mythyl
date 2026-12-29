import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { SiteFooter } from "@/components/SiteFooter";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const instrument = Instrument_Serif({
  variable: "--font-instrument",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://mythyl.art"),
  title: {
    default: "mythyl",
    template: "%s · mythyl",
  },
  description: "A subject, made visible. Infographics from mythyl.",
  openGraph: {
    title: "mythyl",
    description: "A subject, made visible. Infographics from mythyl.",
    url: "/",
    siteName: "mythyl",
    type: "website",
    locale: "en_IN",
    images: [
      {
        url: "/og/home.jpg",
        width: 1200,
        height: 630,
        alt: "mythyl",
        type: "image/jpeg",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "mythyl",
    description: "A subject, made visible. Infographics from mythyl.",
    images: ["/og/home.jpg"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${instrument.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <SiteFooter />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
