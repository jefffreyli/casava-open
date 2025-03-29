import Link from "next/link";
import { Button } from "@/components/ui/button";

export function Header() {
  return (
    <header className="sticky top-0 z-50 w-full border-b bg-white shadow-sm">
      <div className="max-w-7xl mx-auto flex h-16 items-center justify-between px-4">
        {/* Left section with logo */}
        <div className="flex items-center">
          <Link href="/" className="flex items-center">
            <span className="text-2xl font-bold">
              <span className="text-[#D84A05]">Casava</span>
              <span className="text-[#FD8633]">.</span>
            </span>
          </Link>
        </div>

        {/* Authentication Nav */}
        <div className="flex space-x-3">
          <Button
            variant="outline"
            size="sm"
            className="font-semibold text-[#D84A05] border-[#D84A05]"
          >
            <Link href="/signin">Sign In</Link>
          </Button>
          <Button
            size="sm"
            className="font-semibold bg-[#D84A05] text-white hover:bg-[#B53D04]"
          >
            <Link href="/signup">Sign Up</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
