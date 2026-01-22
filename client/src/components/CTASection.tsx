import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { motion, useInView } from "framer-motion";
import { useRef } from "react";
import { Card } from "@/components/ui/card";

export default function CTASection() {
  const containerRef = useRef(null);
  const isInView = useInView(containerRef, { once: true, margin: "-100px" });

  return (
    <section className="py-32 px-6 relative" ref={containerRef}>
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-px h-24 bg-gradient-to-b from-transparent via-gold/20 to-transparent" />
      
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        >
          <Card className="liquid-glass p-12 md:p-20 text-center relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-gold/40 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-gold/20 to-transparent" />
            
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              <div className="inline-flex items-center gap-3 mb-8">
                <div className="h-px w-8 bg-gradient-to-r from-transparent to-gold/50" />
                <span className="text-gold text-xs tracking-[0.3em] uppercase font-light">Begin Your Journey</span>
                <div className="h-px w-8 bg-gradient-to-l from-transparent to-gold/50" />
              </div>
            </motion.div>
            
            <motion.h2 
              className="text-3xl md:text-4xl lg:text-5xl font-light mb-6 tracking-tight leading-[1.2]"
              data-testid="text-cta-title"
              initial={{ opacity: 0, y: 20 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.6, delay: 0.3 }}
            >
              Ready to Experience{" "}
              <span className="text-gradient-gold">True Intelligence</span>?
            </motion.h2>
            
            <motion.p 
              className="text-base md:text-lg text-muted-foreground mb-12 max-w-2xl mx-auto font-light leading-relaxed" 
              data-testid="text-cta-description"
              initial={{ opacity: 0, y: 20 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.6, delay: 0.4 }}
            >
              Join the elite homeowners experiencing the perfect harmony of luxury brands 
              unified by Architectural Intelligence. Transform your home into an intelligent sanctuary.
            </motion.p>
            
            <motion.div 
              className="flex flex-wrap items-center justify-center gap-4"
              initial={{ opacity: 0, y: 20 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.6, delay: 0.5 }}
            >
              <Link href="/consultation">
                <Button
                  size="lg"
                  className="bg-gold text-background border border-gold-light"
                  data-testid="button-get-started-cta"
                >
                  Schedule Consultation
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Button>
              </Link>
              <Link href="/showcase">
                <Button
                  size="lg"
                  variant="outline"
                  className="border-gold/40 text-gold"
                  data-testid="button-view-pricing"
                >
                  Explore Portfolio
                </Button>
              </Link>
            </motion.div>
          </Card>
        </motion.div>
      </div>
    </section>
  );
}
