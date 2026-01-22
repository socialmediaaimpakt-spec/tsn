import { Lightbulb, Thermometer, Volume2, Tv, Shield, Blinds, Smartphone, Network, ArrowRight } from "lucide-react";
import { useRef } from "react";
import { Link } from "wouter";
import { motion, useInView } from "framer-motion";
import { Card } from "@/components/ui/card";

const subsystems = [
  {
    icon: Lightbulb,
    title: "Lighting Intelligence",
    brand: "Lutron",
    description: "Circadian-responsive lighting that adapts to natural rhythms and architectural intent.",
    href: "/solutions/lighting",
    featured: true,
  },
  {
    icon: Volume2,
    title: "Architectural Audio",
    brand: "Sonos · Steinway Lyngdorf",
    description: "Invisible multi-room sound systems engineered for acoustic perfection.",
    href: "/solutions/audio",
    featured: true,
  },
  {
    icon: Tv,
    title: "Visual Experiences",
    brand: "C SEED",
    description: "Retractable displays and cinema systems that vanish when not in use.",
    href: "/solutions/theater",
    featured: true,
  },
  {
    icon: Smartphone,
    title: "Unified Control",
    brand: "Basalte · Crestron",
    description: "Elegant interfaces that unify all systems into seamless, intuitive control.",
    href: null,
  },
  {
    icon: Thermometer,
    title: "Climate Harmony",
    brand: "Smart HVAC",
    description: "Zone-based climate control that anticipates comfort needs across every space.",
    href: null,
  },
  {
    icon: Shield,
    title: "Intelligent Security",
    brand: "Enterprise Grade",
    description: "Proactive security systems with facial recognition and behavioral learning.",
    href: null,
  },
  {
    icon: Blinds,
    title: "Automated Shading",
    brand: "Motorized Systems",
    description: "Light and privacy control that follows the sun's path throughout the day.",
    href: null,
  },
  {
    icon: Network,
    title: "Network Foundation",
    brand: "Enterprise Infrastructure",
    description: "Military-grade connectivity ensuring flawless performance across all systems.",
    href: null,
  },
];

const featured = subsystems.filter(s => s.featured);
const secondary = subsystems.filter(s => !s.featured);

export default function SubsystemsGrid() {
  const containerRef = useRef(null);
  const isInView = useInView(containerRef, { once: true, margin: "-100px" });

  return (
    <section id="solutions" className="py-32 px-6 relative overflow-hidden" ref={containerRef}>
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-24 bg-gradient-to-b from-transparent via-gold/30 to-transparent" />
      
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-12 gap-16 lg:gap-8 mb-24">
          <motion.div 
            className="lg:col-span-5 lg:sticky lg:top-32 lg:self-start"
            initial={{ opacity: 0, x: -30 }}
            animate={isInView ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="mb-6">
              <div className="h-px w-12 bg-gradient-to-r from-gold to-gold-light mb-6" />
              <p className="text-gold text-xs tracking-[0.3em] uppercase font-light">
                Bespoke Solutions
              </p>
            </div>
            
            <h2 className="text-4xl md:text-5xl lg:text-6xl font-light text-foreground tracking-tight mb-8 leading-[1.1]" data-testid="text-subsystems-title">
              Designed For{" "}
              <span className="text-gradient-gold">Your Space</span>
            </h2>
            
            <p className="text-lg text-muted-foreground font-light leading-relaxed mb-8">
              We define bespoke smart home solutions tailored to your architecture, lifestyle, and vision. 
              Every project engineered from the ground up.
            </p>
            
            <div className="hidden lg:flex items-center gap-4 text-sm text-muted-foreground">
              <div className="w-2 h-2 rounded-full bg-gold/60" />
              <span className="font-light">Explore our signature systems</span>
            </div>
          </motion.div>

          <div className="lg:col-span-7">
            <div className="space-y-6">
              {featured.map((subsystem, index) => {
                const CardElement = (
                  <motion.div
                    initial={{ opacity: 0, y: 40 }}
                    animate={isInView ? { opacity: 1, y: 0 } : {}}
                    transition={{ duration: 0.7, delay: index * 0.15, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <Card className="liquid-glass p-8">
                      <div className="flex items-start gap-6">
                        <div className="flex-shrink-0 w-16 h-16 rounded-xl bg-gradient-to-br from-gold/20 via-gold/10 to-transparent border border-gold/20 flex items-center justify-center">
                          <subsystem.icon className="w-7 h-7 text-gold" data-testid={`icon-subsystem-${index}`} />
                        </div>
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="text-xl font-light text-foreground tracking-tight" data-testid={`text-subsystem-title-${index}`}>
                              {subsystem.title}
                            </h3>
                            {subsystem.href && (
                              <ArrowRight className="w-4 h-4 text-gold" />
                            )}
                          </div>
                          
                          <p className="text-xs text-gold/70 uppercase tracking-[0.15em] font-light mb-3">
                            {subsystem.brand}
                          </p>
                          
                          <p className="text-sm text-muted-foreground leading-relaxed font-light" data-testid={`text-subsystem-description-${index}`}>
                            {subsystem.description}
                          </p>
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                );

                return subsystem.href ? (
                  <Link
                    key={index}
                    href={subsystem.href}
                    className="block"
                    data-testid={`card-subsystem-${index}`}
                  >
                    {CardElement}
                  </Link>
                ) : (
                  <div key={index} data-testid={`card-subsystem-${index}`}>
                    {CardElement}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, delay: 0.5 }}
        >
          <div className="relative">
            <div className="absolute -top-8 left-0 right-0 h-px bg-gradient-to-r from-transparent via-border to-transparent" />
            
            <div className="pt-12">
              <p className="text-xs text-muted-foreground/60 uppercase tracking-[0.2em] font-light mb-8 text-center">
                Complete System Integration
              </p>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {secondary.map((subsystem, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, y: 20 }}
                    animate={isInView ? { opacity: 1, y: 0 } : {}}
                    transition={{ duration: 0.5, delay: 0.6 + index * 0.08 }}
                  >
                    <Card 
                      className="p-6 bg-card/50"
                      data-testid={`card-subsystem-secondary-${index}`}
                    >
                      <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-white/5 to-transparent border border-white/10 flex items-center justify-center mb-4">
                        <subsystem.icon className="w-5 h-5 text-gold/60" />
                      </div>
                      
                      <h4 className="text-sm font-light text-foreground mb-1 tracking-tight">
                        {subsystem.title}
                      </h4>
                      
                      <p className="text-xs text-muted-foreground/60 font-light">
                        {subsystem.brand}
                      </p>
                    </Card>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
