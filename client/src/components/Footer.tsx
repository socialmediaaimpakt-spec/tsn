import { Linkedin, Mail, Phone, MapPin } from "lucide-react";
import { SiWhatsapp, SiInstagram, SiFacebook, SiYoutube, SiX } from "react-icons/si";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useQuery } from "@tanstack/react-query";
import type { FooterLink, SocialLink } from "@shared/schema";
import { Card } from "@/components/ui/card";

const defaultFooterLinks = {
  Solutions: ["Lighting Control", "Audio Systems", "Home Cinema", "Integration"],
  Partners: ["Lutron", "Crestron", "Basalte", "C SEED"],
  Company: ["About", "Portfolio", "Careers", "Contact"],
  Support: ["Resources", "Installation", "Service", "Privacy"],
};

const socialIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  whatsapp: SiWhatsapp,
  instagram: SiInstagram,
  linkedin: Linkedin,
  twitter: SiX,
  facebook: SiFacebook,
  youtube: SiYoutube,
  email: Mail,
};

export default function Footer() {
  const { data: cmsLinks = [] } = useQuery<FooterLink[]>({
    queryKey: ['/api/cms/footer-links', { active: true }],
  });

  const { data: socialLinks = [] } = useQuery<SocialLink[]>({
    queryKey: ['/api/cms/social-links', { active: true }],
  });

  const footerLinksByCategory = cmsLinks.length > 0
    ? cmsLinks.reduce((acc, link) => {
        if (!acc[link.category]) {
          acc[link.category] = [];
        }
        acc[link.category].push({ label: link.label, url: link.url });
        return acc;
      }, {} as Record<string, { label: string; url: string }[]>)
    : null;

  const hasCustomLinks = footerLinksByCategory && Object.keys(footerLinksByCategory).length > 0;

  return (
    <>
      <section className="relative overflow-hidden py-16 px-6">
        <div className="absolute inset-0 bg-gradient-to-b from-background via-card/20 to-card/40 pointer-events-none" />
        <div className="max-w-7xl mx-auto relative z-10">
          <Card className="liquid-glass p-10 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-gold/40 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-gold/20 to-transparent" />
            
            <div className="max-w-md mx-auto text-center relative z-10">
              <div className="inline-flex items-center gap-3 mb-4">
                <div className="h-px w-8 bg-gradient-to-r from-transparent to-gold/50" />
                <h3 className="text-xl font-light text-gradient-gold tracking-wide" data-testid="text-newsletter-title">
                  Stay Connected
                </h3>
                <div className="h-px w-8 bg-gradient-to-l from-transparent to-gold/50" />
              </div>
              <p className="text-muted-foreground mb-6 font-light" data-testid="text-newsletter-description">
                Discover the latest in intelligent home automation
              </p>
              <div className="flex gap-3">
                <Input
                  type="email"
                  placeholder="Enter your email"
                  className="bg-background/50 border-gold/20 focus:border-gold/40 font-light"
                  data-testid="input-newsletter-email"
                />
                <Button
                  className="bg-gold text-background border border-gold-light"
                  data-testid="button-subscribe"
                >
                  Subscribe
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </section>

      <footer id="contact" className="relative overflow-hidden border-t border-gold/10">
        <div className="absolute inset-0 bg-gradient-to-b from-background to-background/95 pointer-events-none" />
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-gold/30 to-transparent" />
        
        <div className="max-w-7xl mx-auto px-6 py-16 relative z-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-12 mb-12">
            <div className="lg:col-span-2">
              <div className="text-2xl font-light text-gradient-gold mb-4 tracking-tight">
                Trescent Lifestyles
              </div>
              <p className="text-muted-foreground mb-6 leading-relaxed text-sm font-light" data-testid="text-footer-description">
                Architectural intelligence powered by AURA. Unifying luxury smart home brands into seamless living experiences.
              </p>
              
              <div className="space-y-3 mb-6">
                <a 
                  href="mailto:sales-team@trescent.in" 
                  className="flex items-center gap-3 text-sm text-muted-foreground transition-colors group"
                  data-testid="link-footer-email"
                >
                  <div className="w-8 h-8 rounded-lg bg-gold/10 border border-gold/20 flex items-center justify-center">
                    <Mail className="w-4 h-4 text-gold" />
                  </div>
                  <span className="font-light">sales-team@trescent.in</span>
                </a>
                <a 
                  href="tel:+919372345545" 
                  className="flex items-center gap-3 text-sm text-muted-foreground transition-colors group"
                  data-testid="link-footer-phone"
                >
                  <div className="w-8 h-8 rounded-lg bg-gold/10 border border-gold/20 flex items-center justify-center">
                    <Phone className="w-4 h-4 text-gold" />
                  </div>
                  <span className="font-light">+91 93723-45545</span>
                </a>
                <a 
                  href="https://www.google.com/maps/search/?api=1&query=324+TV+Industrial+Estate+Behind+Glaxo+Labs+Worli+Mumbai+400030"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-3 text-sm text-muted-foreground transition-colors group"
                  data-testid="link-footer-address"
                >
                  <div className="w-8 h-8 rounded-lg bg-gold/10 border border-gold/20 flex items-center justify-center flex-shrink-0">
                    <MapPin className="w-4 h-4 text-gold" />
                  </div>
                  <span className="font-light leading-relaxed">324 TV Industrial Estate, Worli, Mumbai 400030</span>
                </a>
              </div>
              
              <div className="flex gap-3">
                {socialLinks.length > 0 ? (
                  socialLinks.map((social) => {
                    const Icon = socialIcons[social.platform] || Mail;
                    const isExternal = !social.url.startsWith('mailto:');
                    return (
                      <a
                        key={social.id}
                        href={social.url}
                        target={isExternal ? "_blank" : undefined}
                        rel={isExternal ? "noopener noreferrer" : undefined}
                        className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center transition-colors"
                        data-testid={`button-social-${social.platform}`}
                        title={social.label || social.platform}
                      >
                        <Icon className="w-5 h-5 text-primary/70" />
                      </a>
                    );
                  })
                ) : (
                  <>
                    <a
                      href="https://wa.me/919372345545"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center transition-colors"
                      data-testid="button-social-whatsapp"
                    >
                      <SiWhatsapp className="w-5 h-5 text-primary/70" />
                    </a>
                    <a
                      href="https://instagram.com/trescentlifestyles"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center transition-colors"
                      data-testid="button-social-instagram"
                    >
                      <SiInstagram className="w-5 h-5 text-primary/70" />
                    </a>
                    <a
                      href="https://linkedin.com/company/trescent"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center transition-colors"
                      data-testid="button-social-linkedin"
                    >
                      <Linkedin className="w-5 h-5 text-primary/70" />
                    </a>
                    <a
                      href="mailto:sales-team@trescent.in"
                      className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center transition-colors"
                      data-testid="button-social-email"
                    >
                      <Mail className="w-5 h-5 text-primary/70" />
                    </a>
                  </>
                )}
              </div>
            </div>

            {hasCustomLinks ? (
              Object.entries(footerLinksByCategory).map(([category, links]) => (
                <div key={category}>
                  <h3 className="text-sm font-light text-gold uppercase tracking-[0.15em] mb-5" data-testid={`text-footer-category-${category.toLowerCase()}`}>
                    {category}
                  </h3>
                  <ul className="space-y-3">
                    {links.map((link) => (
                      <li key={link.label}>
                        <a
                          href={link.url}
                          className="text-sm text-muted-foreground font-light transition-colors"
                          data-testid={`link-footer-${link.label.toLowerCase().replace(/\s+/g, '-')}`}
                        >
                          {link.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            ) : (
              Object.entries(defaultFooterLinks).map(([category, links]) => (
                <div key={category}>
                  <h3 className="text-sm font-light text-gold uppercase tracking-[0.15em] mb-5" data-testid={`text-footer-category-${category.toLowerCase()}`}>
                    {category}
                  </h3>
                  <ul className="space-y-3">
                    {links.map((link) => (
                      <li key={link}>
                        <a
                          href="#"
                          className="text-sm text-muted-foreground font-light transition-colors"
                          data-testid={`link-footer-${link.toLowerCase().replace(/\s+/g, '-')}`}
                        >
                          {link}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </div>

          <div className="relative pt-8">
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-gold/20 to-transparent" />
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <p className="text-muted-foreground/60 text-sm font-light" data-testid="text-copyright">
                © 2024 Trescent Lifestyles. Powered by AURA.
              </p>
              <p className="text-muted-foreground/40 text-xs font-light">
                Celebrating 20 Years of Excellence
              </p>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
