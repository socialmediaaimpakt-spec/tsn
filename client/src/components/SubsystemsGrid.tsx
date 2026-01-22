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
  },
  {
    icon: Volume2,
    title: "Architectural Audio",
    brand: "Sonos · Steinway Lyngdorf",
    description: "Invisible multi-room sound systems engineered for acoustic perfection.",
    href: "/solutions/audio",
  },
  {
    icon: Tv,
    title: "Visual Experiences",
    brand: "C SEED",
    description: "Retractable displays and cinema systems that vanish when not in use.",
    href: "/solutions/theater",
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

export default function SubsystemsGrid() {
  const containerRef = useRef(null);
  const isInView = useInView(containerRef, { once: true, margin: "-100px" });

  return (
    <section id="solutions" className="py-32 px-6 relative overflow-hidden" ref={containerRef}>
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-24 bg-gradient-to-b from-transparent via-gold/30 to-transparent" />
      
      <div className="max-w-7xl mx-auto">
        <motion.div 
          className="text-center mb-16"
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="inline-flex items-center gap-3 mb-6">
            <div className="h-px w-8 bg-gradient-to-r from-transparent to-gold/50" />
            <p className="text-gold text-xs tracking-[0.3em] uppercase font-light">
              Bespoke Solutions
            </p>
            <div className="h-px w-8 bg-gradient-to-l from-transparent to-gold/50" />
          </div>
          
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-light text-foreground tracking-tight mb-6 leading-[1.1]" data-testid="text-subsystems-title">
            Designed For{" "}
            <span className="text-gradient-gold">Your Space</span>
          </h2>
          
          <p className="text-lg text-muted-foreground font-light leading-relaxed max-w-2xl mx-auto">
            We define bespoke smart home solutions tailored to your architecture, lifestyle, and vision. 
            Every project engineered from the ground up.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-6">
          {subsystems.map((subsystem, index) => {
            const CardElement = (
              <motion.div
                initial={{ opacity: 0, y: 40 }}
                animate={isInView ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.7, delay: index * 0.1, ease: [0.16, 1, 0.3, 1] }}
                className="h-full"
              >
                <Card className="liquid-glass p-8 h-full">
                  <div className="flex items-start gap-6">
                    <div className="flex-shrink-0 w-14 h-14 rounded-xl bg-gradient-to-br from-primary/20 via-cyan-500/10 to-transparent border border-primary/20 flex items-center justify-center">
                      <subsystem.icon className="w-6 h-6 text-primary" data-testid={`icon-subsystem-${index}`} />
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-light text-foreground tracking-tight" data-testid={`text-subsystem-title-${index}`}>
                          {subsystem.title}
                        </h3>
                        {subsystem.href && (
                          <ArrowRight className="w-4 h-4 text-primary" />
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
    </section>
  );
}
