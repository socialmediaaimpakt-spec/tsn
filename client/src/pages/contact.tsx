import GlassNavbar from "@/components/GlassNavbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MapPin, Mail, Phone, MessageCircle, Clock, Building2, Globe } from "lucide-react";
import { SiWhatsapp } from "react-icons/si";

export default function Contact() {
  const whatsappNumber = "919876543210"; // Replace with actual number
  const whatsappMessage = encodeURIComponent("Hi Trescent, I'm interested in learning more about your smart home solutions.");
  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${whatsappMessage}`;

  return (
    <div className="min-h-screen bg-background">
      <GlassNavbar />
      
      {/* Hero Section */}
      <section className="pt-32 pb-16 px-6">
        <div className="max-w-6xl mx-auto text-center">
          <h1 className="text-4xl md:text-5xl font-light tracking-tight text-foreground mb-4">
            Let's Create Something
            <span className="text-primary"> Extraordinary</span>
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Ready to transform your space with intelligent living? Our team is here to guide you through every step of your smart home journey.
          </p>
        </div>
      </section>

      {/* Contact Cards */}
      <section className="pb-20 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            
            {/* Visit Us */}
            <Card className="glass-premium p-6 border-border/40 hover-elevate transition-all duration-300">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <MapPin className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <h3 className="text-lg font-medium text-foreground mb-2">Visit Our Experience Center</h3>
                  <address className="text-muted-foreground not-italic text-sm leading-relaxed">
                    Trescent Lifestyles<br />
                    123 Smart Home Boulevard<br />
                    Bandra West, Mumbai 400050<br />
                    Maharashtra, India
                  </address>
                </div>
              </div>
            </Card>

            {/* Email Us */}
            <Card className="glass-premium p-6 border-border/40 hover-elevate transition-all duration-300">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Mail className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <h3 className="text-lg font-medium text-foreground mb-2">Email Us</h3>
                  <div className="space-y-2">
                    <a 
                      href="mailto:info@trescentlifestyles.com" 
                      className="text-primary hover:underline block text-sm"
                      data-testid="link-email-info"
                    >
                      info@trescentlifestyles.com
                    </a>
                    <a 
                      href="mailto:sales@trescentlifestyles.com" 
                      className="text-muted-foreground hover:text-primary block text-sm"
                      data-testid="link-email-sales"
                    >
                      sales@trescentlifestyles.com
                    </a>
                    <a 
                      href="mailto:support@trescentlifestyles.com" 
                      className="text-muted-foreground hover:text-primary block text-sm"
                      data-testid="link-email-support"
                    >
                      support@trescentlifestyles.com
                    </a>
                  </div>
                </div>
              </div>
            </Card>

            {/* Call Us */}
            <Card className="glass-premium p-6 border-border/40 hover-elevate transition-all duration-300">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Phone className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <h3 className="text-lg font-medium text-foreground mb-2">Call Us</h3>
                  <div className="space-y-2">
                    <a 
                      href="tel:+912212345678" 
                      className="text-primary hover:underline block text-sm"
                      data-testid="link-phone-main"
                    >
                      +91 22 1234 5678
                    </a>
                    <a 
                      href="tel:+919876543210" 
                      className="text-muted-foreground hover:text-primary block text-sm"
                      data-testid="link-phone-mobile"
                    >
                      +91 98765 43210
                    </a>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    Mon - Sat: 10:00 AM - 7:00 PM
                  </p>
                </div>
              </div>
            </Card>
          </div>

          {/* WhatsApp CTA */}
          <div className="mt-12">
            <Card className="glass-heavy p-8 border-primary/30 bg-gradient-to-r from-green-500/5 to-primary/5">
              <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center">
                    <SiWhatsapp className="w-8 h-8 text-green-500" />
                  </div>
                  <div>
                    <h3 className="text-xl font-medium text-foreground mb-1">Quick Connect via WhatsApp</h3>
                    <p className="text-muted-foreground">
                      Get instant answers to your questions. Our team typically responds within minutes.
                    </p>
                  </div>
                </div>
                <Button 
                  asChild
                  className="bg-green-500 hover:bg-green-600 text-white px-8 py-6 text-lg"
                  data-testid="button-whatsapp"
                >
                  <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="w-5 h-5 mr-2" />
                    Chat on WhatsApp
                  </a>
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Additional Info */}
      <section className="pb-20 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-3 gap-6">
            
            {/* Business Hours */}
            <Card className="glass-card p-6 border-border/30">
              <div className="flex items-center gap-3 mb-4">
                <Clock className="w-5 h-5 text-primary" />
                <h3 className="text-base font-medium text-foreground">Business Hours</h3>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Monday - Friday</span>
                  <span className="text-foreground">10:00 AM - 7:00 PM</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Saturday</span>
                  <span className="text-foreground">11:00 AM - 5:00 PM</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Sunday</span>
                  <span className="text-foreground">By Appointment</span>
                </div>
              </div>
            </Card>

            {/* Trade Program */}
            <Card className="glass-card p-6 border-border/30">
              <div className="flex items-center gap-3 mb-4">
                <Building2 className="w-5 h-5 text-primary" />
                <h3 className="text-base font-medium text-foreground">Trade Program</h3>
              </div>
              <p className="text-sm text-muted-foreground mb-3">
                Interior designers and architects enjoy exclusive pricing, dedicated support, and early access to new products.
              </p>
              <a 
                href="/moodboard" 
                className="text-primary text-sm hover:underline"
                data-testid="link-trade-program"
              >
                Learn more about our trade program →
              </a>
            </Card>

            {/* Service Areas */}
            <Card className="glass-card p-6 border-border/30">
              <div className="flex items-center gap-3 mb-4">
                <Globe className="w-5 h-5 text-primary" />
                <h3 className="text-base font-medium text-foreground">Service Areas</h3>
              </div>
              <p className="text-sm text-muted-foreground mb-2">
                We serve clients across India with a focus on:
              </p>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Mumbai & Navi Mumbai</li>
                <li>• Delhi NCR</li>
                <li>• Bangalore</li>
                <li>• Hyderabad</li>
                <li>• Pan-India projects available</li>
              </ul>
            </Card>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/30 py-8 px-6">
        <div className="max-w-6xl mx-auto text-center text-sm text-muted-foreground">
          <p>© 2025 Trescent Lifestyles. Celebrating 20 Years of Architectural Intelligence.</p>
        </div>
      </footer>
    </div>
  );
}
