import type { Metadata } from "next";
import localFont from "next/font/local";
import { Toaster } from "@/components/ui";
import "./globals.css";

const satoshi = localFont({ variable: "--font-satoshi", src: [{ path: "../fonts/satoshi-400.woff2", weight: "400" }, { path: "../fonts/satoshi-500.woff2", weight: "500" }, { path: "../fonts/satoshi-700.woff2", weight: "700" }] });
const clash = localFont({ variable: "--font-clash", src: [{ path: "../fonts/clash-display-500.woff2", weight: "500" }, { path: "../fonts/clash-display-600.woff2", weight: "600" }] });

export const metadata: Metadata = { title: { default: "ONE47 Client Portal", template: "%s | ONE47 Client Portal" }, robots: { index: false, follow: false } };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${satoshi.variable} ${clash.variable}`}><body>{children}<Toaster /></body></html>;
}
