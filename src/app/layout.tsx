import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import { BRAND } from "@/lib/brand";
import { themeBootScript } from "@/lib/theme-script";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
  weight: ["200", "300", "400", "500", "600"],
});

export const metadata: Metadata = {
  title: BRAND.product,
  description:
    "OrangeHRM — a white-label HR workspace with directory, leave, attendance, payroll, and role management.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body
        className={`${outfit.variable} font-sans font-light antialiased`}
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
