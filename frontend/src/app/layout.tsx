import "./globals.css";
import type { Metadata } from "next";
import { ttHovesPro } from "@/font";
import { RootLayoutContent } from "@/components/layout/RootLayoutContent";
import { Providers } from "@/components/providers/Providers";

export const metadata: Metadata = {
  title: "Casava - Build. Commit. Translate.",
  description:
    "AI localization for teams who ship fast. Translate apps, websites, and entire databases using the best LLM models.",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/apple-touch-icon.png" }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={ttHovesPro.className} suppressHydrationWarning>
      <body
        className={`${ttHovesPro.variable} font-sans flex flex-col min-h-screen`}
        suppressHydrationWarning
      >
        <Providers>
          <RootLayoutContent>{children}</RootLayoutContent>
        </Providers>
      </body>
    </html>
  );
}
