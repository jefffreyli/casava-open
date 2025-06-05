import "./globals.css";
import type { Metadata } from "next";
import { IBM_Plex_Sans } from "next/font/google";
import { SessionProvider as NextAuthSessionProvider } from "next-auth/react";
import { BackendSessionProvider } from "@/contexts/BackendSessionContext";
import { SessionManager } from "@/components/auth/session-manager";
import { RootLayoutContent } from "@/components/layout/RootLayoutContent";
import { Toaster } from "@/components/ui/sonner";
import { PostHogProvider } from "@/components/providers/PostHogProvider";

const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
  weight: ["100", "200", "300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Casava - Find Your Perfect Sublet",
  description: "Browse and filter sublet listings in top cities across the US",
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
    <html lang="en" className={ibmPlexSans.className} suppressHydrationWarning>
      <body
        className={`${ibmPlexSans.variable} font-sans flex flex-col min-h-screen`}
        suppressHydrationWarning
      >
        <PostHogProvider>
          <NextAuthSessionProvider>
            <BackendSessionProvider>
              <RootLayoutContent>{children}</RootLayoutContent>
              <SessionManager />
              <Toaster />
            </BackendSessionProvider>
          </NextAuthSessionProvider>
        </PostHogProvider>
      </body>
    </html>
  );
}