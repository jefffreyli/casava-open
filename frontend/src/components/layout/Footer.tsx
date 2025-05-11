"use client";

import Link from "next/link";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-gray-200 py-6">
      <div className="container mx-auto px-4">
        <div className="flex flex-col md:flex-row justify-between items-center">
          <div className="flex space-x-6 mb-4 md:mb-0">
            <Link
              href="/about"
              className="text-orange-600 hover:text-orange-800"
            >
              About
            </Link>
            <Link
              href="/terms"
              className="text-orange-600 hover:text-orange-800"
            >
              Terms
            </Link>
            <Link
              href="/privacy"
              className="text-orange-600 hover:text-orange-800"
            >
              Privacy
            </Link>
            <Link
              href="/contact"
              className="text-orange-600 hover:text-orange-800"
            >
              Contact
            </Link>
          </div>
          <div className="text-gray-500 text-sm">
            © {currentYear} Casava. All rights reserved.
          </div>
        </div>
      </div>
    </footer>
  );
}
