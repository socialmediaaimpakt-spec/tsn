import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

export default function CTASection() {
  return (
    <section className="py-24 px-6">
      <div className="max-w-4xl mx-auto">
        <div className="backdrop-blur-2xl bg-gradient-to-br from-primary/30 to-purple-500/30 border border-white/20 rounded-3xl p-12 md:p-16 text-center relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent" />
          
          <div className="relative z-10">
            <h2 className="text-4xl md:text-5xl font-bold mb-6 text-foreground" data-testid="text-cta-title">
              Ready to Transform Your Design?
            </h2>
            <p className="text-lg md:text-xl text-foreground/70 mb-10 max-w-2xl mx-auto" data-testid="text-cta-description">
              Join thousands of designers and developers creating stunning experiences with
              Liquid Glass UI. Start building today.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              <Button
                size="lg"
                className="backdrop-blur-lg bg-primary/90 border border-primary-border hover-elevate active-elevate-2 text-lg px-8"
                data-testid="button-get-started-cta"
              >
                Get Started Free
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="backdrop-blur-lg bg-background/30 border-white/40 hover-elevate active-elevate-2 text-lg px-8"
                data-testid="button-view-pricing"
              >
                View Pricing
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
