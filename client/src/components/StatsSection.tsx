import { useQuery } from "@tanstack/react-query";
import { Calendar, Building, Users, Star, Award, Globe, Zap, Shield } from "lucide-react";
import { motion, useInView } from "framer-motion";
import { useRef } from "react";
import { Card } from "@/components/ui/card";
import type { Stat } from "@shared/schema";

const iconMap: Record<string, any> = {
  Calendar,
  Building,
  Users,
  Star,
  Award,
  Globe,
  Zap,
  Shield,
};

const defaultStats = [
  { id: "default-1", label: "Years of Excellence", value: "20+", description: "Pioneering smart home integration", icon: "Calendar" },
  { id: "default-2", label: "Projects Completed", value: "500+", description: "Luxury residences worldwide", icon: "Building" },
  { id: "default-3", label: "Premium Partners", value: "50+", description: "World-class brands", icon: "Users" },
  { id: "default-4", label: "Client Satisfaction", value: "99%", description: "Five-star service", icon: "Star" },
];

export default function StatsSection() {
  const containerRef = useRef(null);
  const isInView = useInView(containerRef, { once: true, margin: "-100px" });
  
  const { data: cmsStats = [] } = useQuery<Stat[]>({
    queryKey: ["/api/cms/stats", { active: true }],
  });

  const stats = cmsStats && cmsStats.length > 0 ? cmsStats : defaultStats;

  return (
    <section className="py-32 px-6 relative overflow-hidden" ref={containerRef}>
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-gold/[0.02] to-transparent pointer-events-none" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-24 bg-gradient-to-b from-transparent via-gold/20 to-transparent" />
      
      <div className="max-w-6xl mx-auto relative z-10">
        <motion.div 
          className="text-center mb-20"
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
        >
          <div className="inline-flex items-center gap-3 mb-6">
            <div className="h-px w-8 bg-gradient-to-r from-transparent to-gold/50" />
            <span className="text-gold text-xs tracking-[0.3em] uppercase font-light">Legacy of Excellence</span>
            <div className="h-px w-8 bg-gradient-to-l from-transparent to-gold/50" />
          </div>
          
          <h2 className="text-3xl md:text-4xl lg:text-5xl font-light mb-4 tracking-tight">
            Two Decades of{" "}
            <span className="text-gradient-gold">Trusted Excellence</span>
          </h2>
          
          <p className="text-muted-foreground max-w-xl mx-auto font-light text-base">
            Transforming luxury living through intelligent integration since 2005
          </p>
        </motion.div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
          {stats.map((stat, index) => {
            const IconComponent = iconMap[stat.icon || "Star"] || Star;
            
            return (
              <motion.div
                key={stat.id || index}
                initial={{ opacity: 0, y: 30 }}
                animate={isInView ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.6, delay: index * 0.1, ease: [0.16, 1, 0.3, 1] }}
              >
                <Card
                  className="liquid-glass text-center p-6 lg:p-8"
                  data-testid={`stat-card-${index}`}
                >
                  <div className="w-12 h-12 mx-auto mb-5 rounded-xl bg-gradient-to-br from-primary/15 to-cyan-500/5 border border-primary/20 flex items-center justify-center">
                    <IconComponent className="w-5 h-5 text-primary" />
                  </div>
                  
                  <div 
                    className="text-4xl lg:text-5xl font-light text-gradient-gold mb-3 tracking-tight" 
                    data-testid={`stat-value-${index}`}
                  >
                    {stat.value}
                  </div>
                  
                  <div 
                    className="text-sm font-medium text-foreground mb-1 tracking-wide" 
                    data-testid={`stat-label-${index}`}
                  >
                    {stat.label}
                  </div>
                  
                  {stat.description && (
                    <div 
                      className="text-xs text-muted-foreground/70 font-light" 
                      data-testid={`stat-description-${index}`}
                    >
                      {stat.description}
                    </div>
                  )}
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
