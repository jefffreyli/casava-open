"use client";

import { usePathname } from "next/navigation";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/layout/Footer";
import FeedbackModal from "@/components/FeedbackModal";

export function RootLayoutContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hideFooter =
    pathname === "/" || pathname === "/signin" || pathname === "/signup";

  // Hide feedback modal on landing, auth, terms, and privacy pages
  const hideFeedbackModal =
    pathname === "/" ||
    pathname === "/signin" ||
    pathname === "/signup" ||
    pathname === "/terms" ||
    pathname === "/privacy" ||
    pathname === "/comparison";

  return (
    <div className="min-h-screen flex flex-col relative">
      <Navbar />
      <main className="flex flex-col flex-grow">{children}</main>
      {!hideFooter && <Footer />}
      {!hideFeedbackModal && <FeedbackModal />}
    </div>
  );
}
