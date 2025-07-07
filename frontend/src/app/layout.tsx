import "./globals.css";
import { StackProvider, StackTheme } from "@stackframe/stack";
import { stackServerApp } from "../stack";
import { Metadata } from "next";
import { RootLayoutContent } from "@/components/layout/RootLayoutContent";
import { Providers } from "@/components/providers/Providers";

export const metadata: Metadata = {
  title: "Casava",
  description: "Find your next sublet in days, not weeks.",
  icons: {
    icon: [{ url: "/casavalogo.svg", type: "image/svg+xml" }],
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
      <body className="min-h-screen bg-background font-sans antialiased" suppressHydrationWarning><StackProvider app={stackServerApp}><StackTheme>
        <Providers>
          <RootLayoutContent>{children}</RootLayoutContent>
        </Providers>
      </StackTheme></StackProvider></body>
    </html>
  );
}
