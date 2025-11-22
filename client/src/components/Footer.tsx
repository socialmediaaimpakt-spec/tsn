import { Github, Twitter, Linkedin, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function Footer() {
  const footerLinks = {
    Solutions: ["Lighting Control", "Audio Systems", "Home Cinema", "Integration"],
    Partners: ["Lutron", "Crestron", "Basalte", "C SEED"],
    Company: ["About", "Portfolio", "Careers", "Contact"],
    Support: ["Resources", "Installation", "Service", "Privacy"],
  };

  return (
    <footer id="contact" className="backdrop-blur-xl bg-card/40 border-t border-card-border/50">
      <div className="max-w-7xl mx-auto px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-12 mb-12">
          <div className="lg:col-span-2">
            <div className="text-2xl font-bold bg-gradient-to-r from-pink-500 via-purple-600 to-cyan-500 bg-clip-text text-transparent mb-4">
              Trescent Lifestyles
            </div>
            <p className="text-muted-foreground mb-6 leading-relaxed" data-testid="text-footer-description">
              Architectural intelligence powered by AURA AI. Unifying luxury smart home brands into seamless living experiences.
            </p>
            <div className="flex gap-3">
              {[
                { icon: Github, label: "github" },
                { icon: Twitter, label: "twitter" },
                { icon: Linkedin, label: "linkedin" },
                { icon: Mail, label: "email" },
              ].map((social, index) => (
                <button
                  key={index}
                  className="backdrop-blur-lg bg-background/20 border border-white/20 rounded-lg p-2 hover-elevate active-elevate-2"
                  data-testid={`button-social-${social.label}`}
                >
                  <social.icon className="w-5 h-5 text-foreground/70" />
                </button>
              ))}
            </div>
          </div>

          {Object.entries(footerLinks).map(([category, links]) => (
            <div key={category}>
              <h3 className="font-semibold mb-4 text-card-foreground" data-testid={`text-footer-category-${category.toLowerCase()}`}>
                {category}
              </h3>
              <ul className="space-y-3">
                {links.map((link) => (
                  <li key={link}>
                    <a
                      href="#"
                      className="text-muted-foreground hover:text-foreground transition-colors duration-300"
                      data-testid={`link-footer-${link.toLowerCase().replace(/\s+/g, '-')}`}
                    >
                      {link}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="backdrop-blur-lg bg-background/20 border border-white/20 rounded-2xl p-8 mb-12">
          <div className="max-w-md mx-auto text-center">
            <h3 className="text-xl font-semibold mb-2 bg-gradient-to-r from-pink-500 via-purple-600 to-cyan-500 bg-clip-text text-transparent" data-testid="text-newsletter-title">
              Stay Connected
            </h3>
            <p className="text-muted-foreground mb-4" data-testid="text-newsletter-description">
              Discover the latest in intelligent home automation
            </p>
            <div className="flex gap-2">
              <Input
                type="email"
                placeholder="Enter your email"
                className="backdrop-blur-lg bg-background/30 border-white/30"
                data-testid="input-newsletter-email"
              />
              <Button
                className="backdrop-blur-lg bg-primary/80 border border-primary-border hover-elevate active-elevate-2"
                data-testid="button-subscribe"
              >
                Subscribe
              </Button>
            </div>
          </div>
        </div>

        <div className="pt-8 border-t border-white/10 text-center text-muted-foreground text-sm" data-testid="text-copyright">
          © 2024 Trescent Lifestyles. Powered by AURA Intelligence. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
