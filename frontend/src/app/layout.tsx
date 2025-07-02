import "./globals.css";
import { Metadata } from "next";
import { RootLayoutContent } from "@/components/layout/RootLayoutContent";
import { Providers } from "@/components/providers/Providers";
import { Navbar } from "@/components/landing/Navbar";

export const metadata: Metadata = {
  title: "Casava",
  description: "Find your next sublet in days, not weeks.",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/apple-touch-icon.png" }],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans antialiased" suppressHydrationWarning>
        <Providers>
          <Navbar />
          <RootLayoutContent>{children}</RootLayoutContent>
        </Providers>
      </body>
    </html>
  );
}
