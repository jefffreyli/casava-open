import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";

export function Navbar() {
  return (
    <nav className="relative z-50 bg-white/80 backdrop-blur-sm border-b border-gray-100">
      <div className="max-w-7xl mx-auto px-6 h-16">
        <div className="flex items-center justify-between h-full">
          {/* Logo and Navigation Links grouped together */}
          <div className="flex items-center space-x-8">
            <Link href="/" className="flex items-center">
              <Image
                src="/casavalogo.svg"
                alt="Casava"
                width={0}
                height={0}
                className="h-6 w-auto mb-1"
              />
            </Link>

            {/* Navigation Links */}
            <div className="hidden md:flex items-center space-x-8">
              <Link 
                href="/explore" 
                className="text-gray-800 hover:text-gray-900 text-sm font-medium transition-colors"
              >
                Explore
              </Link>
              <Link 
                href="/pricing" 
                className="text-gray-800 hover:text-gray-900 text-sm font-medium transition-colors"
              >
                Pricing
              </Link>
              <Link 
                href="/list-sublet" 
                className="text-gray-800 hover:text-gray-900 text-sm font-medium transition-colors"
              >
                List Your Space
              </Link>
            </div>
          </div>

          {/* Auth Buttons */}
          <div className="flex items-center space-x-4">
            <Link href="/signin">
              <Button variant="ghost" size="sm" className="font-medium text-gray-800">
                Sign In
              </Button>
            </Link>
            <Link href="/signup">
              <Button size="sm" className="font-medium bg-[#0063E0] hover:bg-[#0086FB]">
                Sign Up
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </nav>
  );
} 