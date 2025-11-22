import { Zap, Shield, Palette, Code, Sparkles, Layers } from "lucide-react";

const features = [
  {
    icon: Sparkles,
    title: "AURA Intelligence",
    description: "AI-powered automation that learns your preferences and anticipates your needs for seamless living.",
  },
  {
    icon: Zap,
    title: "Premium Integrations",
    description: "Seamlessly integrates with Lutron, Crestron, Basalte, and other luxury control systems.",
  },
  {
    icon: Shield,
    title: "Enterprise Security",
    description: "Military-grade encryption with 99.9% uptime guarantee for ultimate peace of mind.",
  },
  {
    icon: Palette,
    title: "Architectural Design",
    description: "Bespoke solutions that complement your home's aesthetic with invisible technology integration.",
  },
  {
    icon: Code,
    title: "Audio Excellence",
    description: "Premium audio systems featuring Sonos, Steinway Lyngdorf, and custom architectural speakers.",
  },
  {
    icon: Layers,
    title: "Cinema & Entertainment",
    description: "Stunning home theaters with C SEED displays and immersive multi-room entertainment.",
  },
];

export default function FeaturesGrid() {
  return (
    <section id="features" className="py-24 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-semibold mb-4 bg-gradient-to-r from-pink-500 via-purple-600 to-cyan-500 bg-clip-text text-transparent" data-testid="text-features-title">
            Intelligent Automation
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto" data-testid="text-features-description">
            Every detail orchestrated by AURA to create the perfect living environment
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, index) => (
            <div
              key={index}
              className="backdrop-blur-xl bg-card/40 border border-card-border/50 rounded-2xl p-8 hover-elevate transition-all duration-300"
              data-testid={`card-feature-${index}`}
            >
              <div className="backdrop-blur-lg bg-primary/10 border border-primary/20 rounded-xl w-14 h-14 flex items-center justify-center mb-6">
                <feature.icon className="w-7 h-7 text-primary" data-testid={`icon-feature-${index}`} />
              </div>
              <h3 className="text-xl font-semibold mb-3 text-card-foreground" data-testid={`text-feature-title-${index}`}>
                {feature.title}
              </h3>
              <p className="text-muted-foreground leading-relaxed" data-testid={`text-feature-description-${index}`}>
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
