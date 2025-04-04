import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Facebook, Twitter, Instagram, Linkedin, Send } from "lucide-react";

export function Footer() {
  const currentYear = new Date().getFullYear();

  const footerLinks = [
    { name: "About", href: "/about" },
    { name: "Terms", href: "/terms" },
    { name: "Privacy", href: "/privacy" },
    { name: "Help", href: "/help" },
    { name: "Contact", href: "/contact" },
  ];

  const socialLinks = [
    { name: "Twitter", icon: Twitter, href: "https://twitter.com" },
    { name: "Facebook", icon: Facebook, href: "https://facebook.com" },
    { name: "Instagram", icon: Instagram, href: "https://instagram.com" },
    { name: "LinkedIn", icon: Linkedin, href: "https://linkedin.com" },
  ];

  return (
    <footer className="w-full border-t border-gray-200 mt-12 bg-white py-8">
      <div className="max-w-7xl mx-auto px-4">
        {/* Top section with logo and newsletter */}
        <div className="flex flex-col md:flex-row justify-between items-center mb-8">
          <div className="mb-6 md:mb-0">
            <span className="text-3xl font-extrabold text-primary">
              Casava<span className="text-primary-light">.</span>
            </span>
            <p className="text-gray-600 mt-1 max-w-sm">
              Making sublet hunting as enjoyable as finding your perfect match.
            </p>
          </div>

          {/* Newsletter signup */}
          <div className="w-full md:w-auto">
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                type="email"
                placeholder="Enter your email"
                className="px-4 py-2 border border-primary/30 rounded-xl"
              />
              <Button className="font-bold text-white">
                Subscribe
                <Send className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Get weekly updates on new listings
            </p>
          </div>
        </div>

        {/* Links section */}
        <div className="flex flex-wrap justify-center gap-6 mb-8">
          {footerLinks.map((link) => (
            <Link
              key={link.name}
              href={link.href}
              className="text-primary hover:text-primary-dark font-medium transition-colors"
            >
              {link.name}
            </Link>
          ))}
        </div>

        {/* Social and copyright */}
        <div className="flex flex-col items-center">
          <div className="flex gap-4 mb-4">
            {/* Social icons */}
            {socialLinks.map((social) => (
              <a
                key={social.name}
                href={social.href}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-primary text-white w-10 h-10 rounded-full flex items-center justify-center hover:bg-primary-dark transition-colors"
              >
                <social.icon className="h-5 w-5" />
              </a>
            ))}
          </div>

          <p className="text-gray-500 text-center">
            &copy; {currentYear} Casava. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
