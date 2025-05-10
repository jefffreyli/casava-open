import Link from "next/link";

export function Footer() {
  const currentYear = new Date().getFullYear();

  const footerLinks = [
    { name: "About", href: "/about" },
    { name: "Terms", href: "/terms" },
    { name: "Privacy", href: "/privacy" },
    { name: "Contact", href: "/contact" },
  ];

  return (
    <footer className="w-full py-6">
      <div className="max-w-[90rem] mx-auto px-4">
        <div className="flex flex-col items-center">
          <div className="flex flex-wrap justify-center gap-8 mb-4">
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

          <p className="text-gray-500 text-sm">
            &copy; {currentYear} Casava. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
