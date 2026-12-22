import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import "./globals.css";
import Navbar from "../components/Navbar";
import Footer from "@/components/Footer";
import BackButton from "@/components/BackButton";
import ClientAuthWrapper from "@/components/ClientAuthWrapper";
import AIChatDrawer from "@/components/AiChatDrawerLazy";
import { siteUrl } from "@/lib/siteUrl";

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "Bible Nav:- Read, Search & Study the Bible",
    template: "%s · Bible Nav",
  },
  description:
    "Bible Nav is a free Bible reading and study app. Browse all 66 books and every chapter and verse, search by reference or keyword, save favorites and notes, get a daily verse, and explore scripture with an AI study assistant.",
  keywords: [
    "bible",
    "bible reader",
    "bible search",
    "daily verse",
    "bible study",
    "scripture",
    "holy bible online",
    "bible verses",
    "AI bible study",
  ],
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Bible Nav",
    title: "Bible Nav — Read, Search & Study the Bible",
    description:
      "Browse every book, chapter and verse. Search scripture, save favorites and notes, and study with AI.",
  },
  twitter: {
    card: "summary",
    title: "Bible Nav — Read, Search & Study the Bible",
    description:
      "Browse every book, chapter and verse. Search scripture, save favorites and notes, and study with AI.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${montserrat.variable} ${montserrat.className} min-h-screen relative`}>
        {/* parchment-bg.webp is the shared page background (PageBackground and
            several pages set it as a CSS background); preloading surfaces it to
            the preload scanner instead of waiting for CSS discovery. React
            floats this link into <head>. */}
        <link
          rel="preload"
          as="image"
          href="/images/parchment-bg.webp"
          fetchPriority="high"
        />
        <div
          className="absolute inset-0 z-0 bg-cover bg-center bg-fixed"
          style={{ backgroundImage: "url('/nav-bg.webp')" }}
        >
          <div className="absolute inset-0 bg-black opacity-20"></div>
        </div>

        <div className="relative z-10 flex flex-col min-h-screen">
          <Navbar />
          <ClientAuthWrapper>
            {/* pt clears the fixed header (64px mobile bar / ~76px desktop
                ribbon); pb-20 keeps the last content clear of the fixed AI FAB.
                BackButton lives inside so it sits below the header on every
                route, including loading/error/404 states. */}
            <div className="flex-1 flex flex-col pt-20 lg:pt-24 pb-20 bg-white bg-opacity-20 backdrop-blur-sm">
              <BackButton />
              {children}
            </div>
            <AIChatDrawer />
          </ClientAuthWrapper>
          <Footer />
        </div>
      </body>
    </html>
  );
}
