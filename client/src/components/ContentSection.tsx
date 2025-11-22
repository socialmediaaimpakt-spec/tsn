import { Button } from "@/components/ui/button";
import { CheckCircle } from "lucide-react";

interface ContentSectionProps {
  reverse?: boolean;
}

export default function ContentSection({ reverse = false }: ContentSectionProps) {
  const benefits = [
    "Responsive design that works everywhere",
    "Modern CSS with Tailwind utilities",
    "Smooth animations and transitions",
    "Accessible components out of the box",
  ];

  return (
    <section className="py-24 px-6">
      <div className="max-w-7xl mx-auto">
        <div className={`grid grid-cols-1 lg:grid-cols-2 gap-12 items-center ${reverse ? 'lg:flex-row-reverse' : ''}`}>
          <div className={`${reverse ? 'lg:order-2' : ''}`}>
            <div className="backdrop-blur-2xl bg-gradient-to-br from-primary/20 to-purple-500/20 border border-white/20 rounded-3xl p-12 aspect-square flex items-center justify-center">
              <div className="backdrop-blur-xl bg-background/30 border border-white/30 rounded-2xl w-3/4 h-3/4 flex items-center justify-center">
                <div className="text-6xl font-bold bg-gradient-to-r from-primary to-purple-500 bg-clip-text text-transparent" data-testid="text-content-placeholder">
                  UI
                </div>
              </div>
            </div>
          </div>

          <div className={`${reverse ? 'lg:order-1' : ''}`}>
            <div className="backdrop-blur-xl bg-card/30 border border-card-border/50 rounded-3xl p-8 md:p-12">
              <h2 className="text-3xl md:text-4xl font-semibold mb-6 text-card-foreground" data-testid="text-content-title">
                Build Beautiful Interfaces
              </h2>
              <p className="text-lg text-muted-foreground mb-8 leading-relaxed" data-testid="text-content-description">
                Our glass morphism design system provides everything you need to create
                stunning, modern interfaces that captivate your users and deliver exceptional
                experiences.
              </p>

              <div className="space-y-4 mb-8">
                {benefits.map((benefit, index) => (
                  <div key={index} className="flex items-start gap-3" data-testid={`item-benefit-${index}`}>
                    <CheckCircle className="w-6 h-6 text-primary flex-shrink-0 mt-0.5" />
                    <span className="text-foreground/80">{benefit}</span>
                  </div>
                ))}
              </div>

              <Button
                className="backdrop-blur-lg bg-primary/80 border border-primary-border hover-elevate active-elevate-2"
                data-testid="button-discover-more"
              >
                Discover More
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
