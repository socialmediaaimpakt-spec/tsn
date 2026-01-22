import { Building2, Users, EyeOff } from "lucide-react";
import { useRef } from "react";
import { motion, useInView } from "framer-motion";
import { Card } from "@/components/ui/card";

const features = [
  {
    icon: Building2,
    number: "01",
    label: "First Principle",
    title: "Architecture First",
    description: "We design technology around the space — not the other way around. Layouts, materials, lighting, acoustics, and form factor always lead.",
  },
  {
    icon: Users,
    number: "02",
    label: "Second Principle",
    title: "Human-Centered",
    description: "Homes that respond, interpret, anticipate — without demanding attention. Not smart tech. Human tech.",
  },
  {
    icon: EyeOff,
    number: "03",
    label: "Third Principle",
    title: "Invisible Technology",
    description: "Intelligence should be felt, not seen. Hardware vanishes. Interfaces simplify. The focus returns to the purity of the space.",
  },
];

export default function FeaturesGrid() {
  const containerRef = useRef(null);
  const isInView = useInView(containerRef, { once: true, margin: "-100px" });

  return (
    <section id="features" className="py-32 px-6 relative overflow-hidden" ref={containerRef}>
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-24 bg-gradient-to-b from-transparent via-gold/20 to-transparent" />
      
      <div className="max-w-7xl mx-auto">
        <motion.div 
          className="mb-20"
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
        >
          <div className="max-w-2xl">
            <div className="mb-6">
              <div className="h-px w-12 bg-gradient-to-r from-gold to-gold-light mb-6" />
              <p className="text-gold text-xs tracking-[0.3em] uppercase font-light">
                20-Year Philosophy
              </p>
            </div>
            
            <h2 
              className="text-4xl md:text-5xl lg:text-6xl font-light text-foreground tracking-tight leading-[1.1]" 
              data-testid="text-features-title"
            >
              Architectural{" "}
              <span className="text-gradient-gold">Intelligence</span>
            </h2>
          </div>
        </motion.div>

        <div className="grid lg:grid-cols-3 gap-8 lg:gap-6">
          {features.map((feature, index) => (
            <motion.div
              key={index}
              data-testid={`card-feature-${index}`}
              initial={{ opacity: 0, y: 40 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.7, delay: index * 0.15, ease: [0.16, 1, 0.3, 1] }}
            >
              <Card className="liquid-glass h-full p-8 lg:p-10 flex flex-col">
                <div className="mb-8">
                  <div className="flex items-center justify-between mb-6">
                    <span className="text-5xl lg:text-6xl font-extralight text-gold/20 tabular-nums">
                      {feature.number}
                    </span>
                    <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-primary/15 via-cyan-500/10 to-transparent border border-primary/20 flex items-center justify-center">
                      <feature.icon className="w-6 h-6 text-primary" data-testid={`icon-feature-${index}`} />
                    </div>
                  </div>
                  
                  <p className="text-xs text-gold/60 uppercase tracking-[0.2em] font-light mb-3">
                    {feature.label}
                  </p>
                  
                  <h3 
                    className="text-2xl lg:text-3xl font-light text-foreground tracking-tight leading-tight" 
                    data-testid={`text-feature-title-${index}`}
                  >
                    {feature.title}
                  </h3>
                </div>

                <div className="mt-auto">
                  <div className="h-px w-full bg-gradient-to-r from-gold/20 via-border to-transparent mb-6" />
                  
                  <p 
                    className="text-sm text-muted-foreground leading-relaxed font-light" 
                    data-testid={`text-feature-description-${index}`}
                  >
                    {feature.description}
                  </p>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
