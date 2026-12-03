import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://playhub4u.win"),
  title: "playhub4u — Paid Surveys, App Offers & UPI Rewards",
  description:
    "Complete verified surveys, app offers, and daily check-in streaks on playhub4u, and withdraw your earnings via UPI starting at ₹50.",
  openGraph: {
    title: "playhub4u — Paid Surveys, App Offers & UPI Rewards",
    description:
      "Complete verified surveys, app offers, and daily check-in streaks on playhub4u, and withdraw your earnings via UPI starting at ₹50.",
    url: "https://playhub4u.win",
    siteName: "playhub4u",
    type: "website",
  },
};

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space",
  subsets: ["latin"],
});

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${spaceGrotesk.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
