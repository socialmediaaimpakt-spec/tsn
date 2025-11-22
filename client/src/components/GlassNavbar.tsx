import { Menu, X, ArrowRight } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import TrescentLogo from "./TrescentLogo";

export default function GlassNavbar() {
  const [isOpen, setIsOpen] = useState(false);

  const navLinks = [
    { name: "Intelligence", href: "#features" },
    { name: "Solutions", href: "#solutions" },
    { name: "Testimonials", href: "#testimonials" },
    { name: "Contact", href: "#contact" },
  ];

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 backdrop-blur-xl bg-background/60 border-b border-border/50">
      <div className="max-w-7xl mx-auto px-6 py-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <TrescentLogo className="w-8 h-8" />
            <div className="text-2xl font-bold bg-gradient-to-r from-cyan-400 via-blue-500 to-blue-600 bg-clip-text text-transparent">
              Trescent
            </div>
          </div>

          <div className="hidden md:flex items-center gap-1 px-1.5 py-1.5 rounded-full bg-white/5 backdrop-blur-xl border border-white/10">
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                className="inline-flex items-center justify-center px-5 py-2 rounded-full text-sm text-foreground/70 hover:text-foreground hover:bg-white/15 hover:backdrop-blur-2xl hover:shadow-lg hover:shadow-white/5 transition-all duration-300"
                data-testid={`link-${link.name.toLowerCase()}`}
              >
                {link.name}
              </a>
            ))}
          </div>

          <div className="hidden md:block">
            <Button
              className="backdrop-blur-lg bg-primary/80 border border-primary-border hover-elevate active-elevate-2"
              data-testid="button-get-started"
            >
              Schedule Demo
            </Button>
          </div>

          <button
            className="md:hidden p-2 hover-elevate active-elevate-2 rounded-md"
            onClick={() => setIsOpen(!isOpen)}
            data-testid="button-menu-toggle"
          >
            {isOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {isOpen && (
          <div className="md:hidden mt-4 pb-4 flex flex-col gap-4">
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                className="text-foreground/80 hover:text-foreground transition-colors duration-300 py-2"
                data-testid={`link-mobile-${link.name.toLowerCase()}`}
                onClick={() => setIsOpen(false)}
              >
                {link.name}
              </a>
            ))}
            <Button
              className="backdrop-blur-lg bg-primary/80 border border-primary-border"
              data-testid="button-mobile-get-started"
            >
              Schedule Demo
            </Button>
          </div>
        )}
      </div>
    </nav>
  );
}
