import { Zap, Shield, Palette, Code, Sparkles, Layers } from "lucide-react";

const features = [
  {
    icon: Sparkles,
    title: "Glass Morphism",
    description: "Beautiful frosted glass effects with backdrop blur creating depth and sophistication.",
  },
  {
    icon: Zap,
    title: "Lightning Fast",
    description: "Optimized performance with smooth animations and instant interactions.",
  },
  {
    icon: Shield,
    title: "Secure & Reliable",
    description: "Enterprise-grade security with 99.9% uptime guarantee for peace of mind.",
  },
  {
    icon: Palette,
    title: "Customizable",
    description: "Fully customizable design system that adapts to your brand identity.",
  },
  {
    icon: Code,
    title: "Developer Friendly",
    description: "Clean, well-documented code with extensive component library.",
  },
  {
    icon: Layers,
    title: "Layered Design",
    description: "Multi-layered translucent elements creating visual depth and hierarchy.",
  },
];

export default function FeaturesGrid() {
  return (
    <section id="features" className="py-24 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-semibold mb-4 bg-gradient-to-r from-foreground to-primary bg-clip-text text-transparent" data-testid="text-features-title">
            Stunning Features
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto" data-testid="text-features-description">
            Everything you need to create modern, beautiful web experiences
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
