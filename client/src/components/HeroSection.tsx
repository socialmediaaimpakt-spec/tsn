import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles } from "lucide-react";
import heroImage from "@assets/generated_images/vibrant_gradient_bokeh_hero_background.png";

export default function HeroSection() {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden">
      <div
        className="absolute inset-0 z-0"
        style={{
          backgroundImage: `url(${heroImage})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-background/60 via-background/40 to-background/80" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-6 py-32 text-center">
        <div className="backdrop-blur-2xl bg-background/10 border border-white/20 rounded-3xl p-12 md:p-16 shadow-2xl">
          <div className="inline-flex items-center gap-2 backdrop-blur-lg bg-primary/20 border border-primary/30 rounded-full px-4 py-2 mb-8">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-foreground" data-testid="text-badge">
              Powered by AURA AI
            </span>
          </div>

          <h1 className="text-5xl md:text-7xl font-bold mb-6 bg-gradient-to-r from-pink-500 via-purple-500 to-cyan-500 bg-clip-text text-transparent leading-tight" data-testid="text-hero-title">
            Smart Living
            <br />
            Redefined
          </h1>

          <p className="text-lg md:text-xl text-foreground/70 mb-12 max-w-3xl mx-auto" data-testid="text-hero-description">
            Transform your home into an intelligent sanctuary with Trescent Lifestyles. 
            Experience seamless automation, architectural intelligence, and effortless control 
            powered by our advanced AURA AI system.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <Button
              size="lg"
              className="backdrop-blur-lg bg-primary/90 border border-primary-border hover-elevate active-elevate-2 text-lg px-8"
              data-testid="button-explore-now"
            >
              Schedule Consultation
              <ArrowRight className="ml-2 w-5 h-5" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="backdrop-blur-lg bg-background/20 border-white/30 hover-elevate active-elevate-2 text-lg px-8"
              data-testid="button-learn-more"
            >
              Explore Solutions
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-16">
          {[
            { value: "500+", label: "Smart Homes" },
            { value: "99.9%", label: "Uptime" },
            { value: "24/7", label: "AI Support" },
          ].map((stat, index) => (
            <div
              key={index}
              className="backdrop-blur-xl bg-background/20 border border-white/20 rounded-2xl p-6 hover-elevate"
              data-testid={`card-stat-${index}`}
            >
              <div className="text-3xl md:text-4xl font-bold text-primary mb-2" data-testid={`text-stat-value-${index}`}>
                {stat.value}
              </div>
              <div className="text-sm text-foreground/60" data-testid={`text-stat-label-${index}`}>
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
