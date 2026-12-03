import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Text shown in the browser tab and when someone shares a link.
export const metadata: Metadata = {
  title: "Folymarket",
  description: "Bet play points on what your friends will get up to.",
};

// Tells phones to use the real screen width instead of pretending to be a
// desktop. This one setting is what makes a site "feel right" on a phone.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#4f46e5",
};

// The layout wraps every page in the app. Anything here (like the <html> and
// <body> tags) is shared, so each page only has to describe its own content.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
