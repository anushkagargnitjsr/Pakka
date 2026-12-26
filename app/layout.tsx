import type { Metadata, Viewport } from "next";
import "./globals.css";
import { PakkaProvider } from "@/lib/store";
import { DemoControlsFab, OfflineBanner, PhoneFrame, ToastProvider } from "@/components";

export const metadata: Metadata = {
  title: "Pakka — Goal-First Investing Prototype",
  description:
    "Concept prototype for goal-first investing over 6–36 months. Not affiliated with Groww. Not investment advice.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#00A67E",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans text-ink antialiased">
        <PakkaProvider>
          <ToastProvider>
            <PhoneFrame>
              <OfflineBanner />
              {children}
            </PhoneFrame>
            <DemoControlsFab />
          </ToastProvider>
        </PakkaProvider>
      </body>
    </html>
  );
}
