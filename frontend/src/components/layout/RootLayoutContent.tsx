"use client";

import { usePathname } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import FeedbackModal from "@/components/FeedbackModal";

export function RootLayoutContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hideHeader =
    pathname === "/" ||
    pathname === "/comparison" ||
    pathname === "/signin" ||
    pathname === "/signup";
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
    <>
      {!hideHeader && <Header />}
      <main className="flex flex-col flex-grow">{children}</main>
      {!hideFooter && <Footer />}
      {!hideFeedbackModal && <FeedbackModal />}
    </>
  );
}
