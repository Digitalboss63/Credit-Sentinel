import { Link, useLocation } from "wouter";
import { useState } from "react";
import { Menu, X, Shield } from "lucide-react";
import { Button } from "./ui/button";

const links = [
  { label: "Features", href: "/home#features" },
  { label: "Pricing", href: "/pricing" },
  { label: "Sign In", href: "/sign-in" },
];

export function PublicNav() {
  const [open, setOpen] = useState(false);
  const [location] = useLocation();

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-[#1F3864] border-b border-white/10">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link href="/home" className="flex items-center gap-2.5 shrink-0">
          <Shield className="h-6 w-6 text-[#C00000]" />
          <span className="text-white font-bold text-lg tracking-tight">Credit Sentinel</span>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {links.map(l => (
            <Link
              key={l.label}
              href={l.href}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                l.label === "Sign In"
                  ? "text-white/70 hover:text-white hover:bg-white/10"
                  : location === l.href
                  ? "text-white bg-white/10"
                  : "text-white/70 hover:text-white hover:bg-white/10"
              }`}
            >
              {l.label}
            </Link>
          ))}
          <Link href="/sign-up">
            <Button size="sm" className="ml-3 bg-[#C00000] hover:bg-[#a00000] text-white border-0">
              Get Started
            </Button>
          </Link>
        </nav>

        <button
          className="md:hidden text-white/70 hover:text-white"
          onClick={() => setOpen(v => !v)}
          aria-label="Toggle menu"
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden bg-[#1F3864] border-t border-white/10 px-6 py-4 space-y-1">
          {links.map(l => (
            <Link
              key={l.label}
              href={l.href}
              onClick={() => setOpen(false)}
              className="block px-4 py-2 rounded-md text-sm font-medium text-white/80 hover:text-white hover:bg-white/10"
            >
              {l.label}
            </Link>
          ))}
          <Link href="/sign-up" onClick={() => setOpen(false)}>
            <Button size="sm" className="w-full mt-2 bg-[#C00000] hover:bg-[#a00000] text-white border-0">
              Get Started Free
            </Button>
          </Link>
        </div>
      )}
    </header>
  );
}
