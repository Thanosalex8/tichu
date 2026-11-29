import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// Inter covers the Greek UI text.
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "greek"],
});

export const metadata: Metadata = {
  title: "Tichu · Από το μηδέν στο hero",
  description: "Προσωποποιημένη εκπαίδευση στο Tichu με AI coach",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="el" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
