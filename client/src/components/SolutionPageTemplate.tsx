import { Link } from "wouter";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import GlassNavbar from "@/components/GlassNavbar";
import Footer from "@/components/Footer";
import AmbientBackground from "@/components/AmbientBackground";
import ConsultationModal from "@/components/ConsultationModal";
import { useState, useRef } from "react";
import { motion, useInView, useScroll, useTransform } from "framer-motion";

interface Brand {
  name: string;
  logo?: string;
  description: string;
}

interface Feature {
  title: string;
  description: string;
}

interface CaseStudy {
  title: string;
  location: string;
  description: string;
  image?: string;
}

interface LifestyleImage {
  url: string;
  caption?: string;
}

interface SolutionPageProps {
  title: string;
  subtitle: string;
  heroImage: string;
  problemTitle: string;
  problemDescription: string;
  problemPoints: string[];
  approachTitle: string;
  approachDescription: string;
  features: Feature[];
  brands: Brand[];
  caseStudies: CaseStudy[];
  specifications: string[];
  relatedSolutions: { title: string; href: string; icon: any }[];
  lifestyleImages?: LifestyleImage[];
}

// Animated Problem Section
function ProblemSection({ problemTitle, problemDescription, problemPoints }: {
  problemTitle: string;
  problemDescription: string;
  problemPoints: string[];
}) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });

  return (
    <section ref={ref} className="py-32 px-6">
      <div className="max-w-6xl mx-auto">
        <div className="grid md:grid-cols-2 gap-16 items-center">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={isInView ? { opacity: 1, x: 0 } : {}}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="h-px w-12 bg-gradient-to-r from-primary to-transparent mb-6" />
            <p className="text-xs text-primary mb-4 uppercase tracking-[0.3em] font-light">
              The Challenge
            </p>
            <h2 className="text-4xl md:text-5xl font-light text-foreground tracking-tight mb-6" data-testid="text-problem-title">
              {problemTitle}
            </h2>
            <p className="text-lg text-muted-foreground leading-relaxed font-light">
              {problemDescription}
            </p>
          </motion.div>
          <div className="space-y-4">
            {problemPoints.map((point, index) => (
              <motion.div 
                key={index}
                initial={{ opacity: 0, x: 30 }}
                animate={isInView ? { opacity: 1, x: 0 } : {}}
                transition={{ duration: 0.6, delay: index * 0.1, ease: [0.16, 1, 0.3, 1] }}
              >
                <Card
                  className="liquid-glass p-5 flex items-start gap-4"
                  data-testid={`card-problem-point-${index}`}
                >
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/20 to-cyan-500/10 border border-primary/20 flex items-center justify-center flex-shrink-0">
                    <span className="text-primary text-sm font-medium">{String(index + 1).padStart(2, '0')}</span>
                  </div>
                  <p className="text-muted-foreground text-sm leading-relaxed pt-2">{point}</p>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// Full-width Lifestyle Image Section
function LifestyleImageSection({ image }: { image: LifestyleImage }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"]
  });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "20%"]);

  return (
    <section ref={ref} className="relative h-[60vh] min-h-[400px] overflow-hidden">
      <motion.div 
        className="absolute inset-0 bg-cover bg-center scale-110"
        style={{ 
          backgroundImage: `url(${image.url})`,
          y,
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-background via-transparent to-background" />
      {image.caption && (
        <div className="absolute bottom-0 left-0 right-0 p-8">
          <div className="max-w-6xl mx-auto">
            <p className="text-sm text-white/70 font-light tracking-wide">
              {image.caption}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

// Animated Approach Section
function ApproachSection({ approachTitle, approachDescription, features }: {
  approachTitle: string;
  approachDescription: string;
  features: Feature[];
}) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });

  return (
    <section ref={ref} className="py-32 px-6">
      <div className="max-w-6xl mx-auto">
        <motion.div 
          className="text-center mb-20"
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="inline-flex items-center gap-3 mb-6">
            <div className="h-px w-8 bg-gradient-to-r from-transparent to-gold/50" />
            <p className="text-gold text-xs tracking-[0.3em] uppercase font-light">
              Our Approach
            </p>
            <div className="h-px w-8 bg-gradient-to-l from-transparent to-gold/50" />
          </div>
          <h2 className="text-4xl md:text-5xl font-light text-foreground tracking-tight mb-6" data-testid="text-approach-title">
            {approachTitle}
          </h2>
          <p className="text-lg text-muted-foreground max-w-3xl mx-auto leading-relaxed font-light">
            {approachDescription}
          </p>
        </motion.div>
        
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 40 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.7, delay: index * 0.1, ease: [0.16, 1, 0.3, 1] }}
            >
              <Card
                className="liquid-glass p-8 h-full"
                data-testid={`card-feature-${index}`}
              >
                <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-primary/20 via-cyan-500/10 to-transparent border border-primary/20 flex items-center justify-center mb-6">
                  <Check className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-light text-foreground mb-3 tracking-tight">{feature.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed font-light">{feature.description}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// Brands Section with improved visual treatment
function BrandsSection({ brands }: { brands: Brand[] }) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });

  return (
    <section ref={ref} className="py-32 px-6">
      <div className="max-w-6xl mx-auto">
        <motion.div 
          className="text-center mb-20"
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="inline-flex items-center gap-3 mb-6">
            <div className="h-px w-8 bg-gradient-to-r from-transparent to-gold/50" />
            <p className="text-gold text-xs tracking-[0.3em] uppercase font-light">
              Curated Partners
            </p>
            <div className="h-px w-8 bg-gradient-to-l from-transparent to-gold/50" />
          </div>
          <h2 className="text-4xl md:text-5xl font-light text-foreground tracking-tight mb-6" data-testid="text-brands-title">
            Best-in-Class Brands
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto font-light">
            We exclusively partner with industry-leading manufacturers who share our commitment to excellence.
          </p>
        </motion.div>
        
        <div className="grid md:grid-cols-3 gap-8">
          {brands.map((brand, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 40 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.7, delay: index * 0.15, ease: [0.16, 1, 0.3, 1] }}
            >
              <Card
                className="liquid-glass p-10 text-center h-full group"
                data-testid={`card-brand-${index}`}
              >
                <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-gold/20 via-gold/10 to-transparent border border-gold/20 flex items-center justify-center mx-auto mb-8">
                  <span className="text-3xl font-light text-gold">{brand.name.charAt(0)}</span>
                </div>
                <h3 className="text-2xl font-light text-foreground mb-3 tracking-tight">{brand.name}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed font-light">{brand.description}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

// Case Studies Section with visual improvements
function CaseStudiesSection({ caseStudies }: { caseStudies: CaseStudy[] }) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });

  return (
    <section ref={ref} className="py-32 px-6">
      <div className="max-w-6xl mx-auto">
        <motion.div 
          className="text-center mb-20"
          initial={{ opacity: 0, y: 30 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="inline-flex items-center gap-3 mb-6">
            <div className="h-px w-8 bg-gradient-to-r from-transparent to-gold/50" />
            <p className="text-gold text-xs tracking-[0.3em] uppercase font-light">
              Project Gallery
            </p>
            <div className="h-px w-8 bg-gradient-to-l from-transparent to-gold/50" />
          </div>
          <h2 className="text-4xl md:text-5xl font-light text-foreground tracking-tight" data-testid="text-casestudies-title">
            Featured Installations
          </h2>
        </motion.div>
        
        <div className="grid md:grid-cols-2 gap-8">
          {caseStudies.map((study, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 40 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.7, delay: index * 0.15, ease: [0.16, 1, 0.3, 1] }}
            >
              <Card
                className="liquid-glass overflow-hidden group"
                data-testid={`card-casestudy-${index}`}
              >
                <div className="aspect-video bg-gradient-to-br from-primary/10 via-card to-gold/5 flex items-center justify-center relative overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
                  <span className="text-muted-foreground/50 text-sm font-light">Project Image</span>
                </div>
                <div className="p-8">
                  <p className="text-xs text-gold mb-3 uppercase tracking-[0.2em] font-light">{study.location}</p>
                  <h3 className="text-xl font-light text-foreground mb-4 tracking-tight">{study.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed font-light">{study.description}</p>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function SolutionPageTemplate({
  title,
  subtitle,
  heroImage,
  problemTitle,
  problemDescription,
  problemPoints,
  approachTitle,
  approachDescription,
  features,
  brands,
  caseStudies,
  specifications,
  relatedSolutions,
  lifestyleImages = [],
}: SolutionPageProps) {
  const [consultationOpen, setConsultationOpen] = useState(false);
  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"]
  });
  const heroY = useTransform(scrollYProgress, [0, 1], ["0%", "30%"]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.5], [1, 0]);

  return (
    <div className="min-h-screen relative">
      <AmbientBackground />
      <div className="relative z-10">
        <GlassNavbar />
        
        {/* Hero Section with Parallax */}
        <section ref={heroRef} className="relative h-[85vh] min-h-[600px] flex items-center justify-center overflow-hidden">
          <motion.div 
            className="absolute inset-0 bg-cover bg-center scale-110"
            style={{ 
              backgroundImage: `url(${heroImage})`,
              y: heroY,
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/70 via-background/50 to-background" />
          <motion.div 
            className="relative z-10 text-center px-6 max-w-4xl mx-auto"
            style={{ opacity: heroOpacity }}
          >
            <Link href="/#solutions">
              <Button variant="outline" size="sm" className="mb-8 backdrop-blur-sm bg-white/5" data-testid="button-back-solutions">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Solutions
              </Button>
            </Link>
            <motion.p 
              className="text-xs text-gold mb-4 uppercase tracking-[0.3em] font-light"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
            >
              {subtitle}
            </motion.p>
            <motion.h1 
              className="text-5xl md:text-7xl lg:text-8xl font-light text-white tracking-tight mb-8"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.3 }}
              data-testid="text-solution-title"
            >
              {title}
            </motion.h1>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.5 }}
            >
              <Button 
                size="lg" 
                className="bg-gold text-background border-gold"
                onClick={() => setConsultationOpen(true)}
                data-testid="button-hero-consultation"
              >
                Book a Consultation
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </motion.div>
          </motion.div>
          
          {/* Scroll indicator */}
          <motion.div 
            className="absolute bottom-8 left-1/2 -translate-x-1/2"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
          >
            <motion.div 
              className="w-6 h-10 rounded-full border-2 border-white/30 flex items-start justify-center p-2"
              animate={{ y: [0, 8, 0] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              <div className="w-1 h-2 bg-white/50 rounded-full" />
            </motion.div>
          </motion.div>
        </section>

        {/* Problem Section */}
        <ProblemSection 
          problemTitle={problemTitle}
          problemDescription={problemDescription}
          problemPoints={problemPoints}
        />

        {/* Lifestyle Image Break 1 */}
        {lifestyleImages[0] && (
          <LifestyleImageSection image={lifestyleImages[0]} />
        )}

        {/* Approach Section */}
        <ApproachSection 
          approachTitle={approachTitle}
          approachDescription={approachDescription}
          features={features}
        />

        {/* Lifestyle Image Break 2 */}
        {lifestyleImages[1] && (
          <LifestyleImageSection image={lifestyleImages[1]} />
        )}

        {/* Brands Section */}
        <BrandsSection brands={brands} />

        {/* Case Studies Section */}
        {caseStudies.length > 0 && (
          <CaseStudiesSection caseStudies={caseStudies} />
        )}

        {/* Specifications Section */}
        <section className="py-24 px-6 bg-gradient-to-b from-background to-card/30">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-16">
              <p className="text-xs text-primary mb-4 uppercase tracking-[0.2em] font-light">
                CAPABILITIES
              </p>
              <h2 className="text-4xl font-light text-foreground tracking-tight mb-6" data-testid="text-specs-title">
                Technical Specifications
              </h2>
            </div>
            
            <div className="grid md:grid-cols-2 gap-4">
              {specifications.map((spec, index) => (
                <div 
                  key={index}
                  className="flex items-center gap-4 p-4 rounded-xl bg-card/50 border border-border/40"
                  data-testid={`card-spec-${index}`}
                >
                  <Check className="w-5 h-5 text-primary flex-shrink-0" />
                  <span className="text-muted-foreground">{spec}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-24 px-6">
          <div className="max-w-4xl mx-auto text-center">
            <div className="p-12 rounded-3xl bg-gradient-to-br from-card via-card to-primary/5 border border-border/40">
              <h2 className="text-4xl font-light text-foreground tracking-tight mb-4">
                Ready to Transform Your Space?
              </h2>
              <p className="text-muted-foreground mb-8 max-w-2xl mx-auto">
                Experience the future of intelligent living with a personalized consultation from our architectural intelligence experts.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button 
                  size="lg"
                  onClick={() => setConsultationOpen(true)}
                  data-testid="button-cta-consultation"
                >
                  Book a Consultation
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
                <Link href="/moodboard">
                  <Button size="lg" variant="outline" data-testid="button-cta-moodboard">
                    Build Your Moodboard
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Related Solutions */}
        {relatedSolutions.length > 0 && (
          <section className="py-16 px-6 border-t border-border/40">
            <div className="max-w-6xl mx-auto">
              <p className="text-xs text-muted-foreground mb-6 uppercase tracking-[0.2em] text-center">
                EXPLORE MORE SOLUTIONS
              </p>
              <div className="flex flex-wrap justify-center gap-4">
                {relatedSolutions.map((solution, index) => (
                  <Link key={index} href={solution.href}>
                    <Button variant="outline" className="gap-2" data-testid={`button-related-${index}`}>
                      <solution.icon className="w-4 h-4" />
                      {solution.title}
                    </Button>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        <Footer />
      </div>

      <ConsultationModal 
        open={consultationOpen} 
        onOpenChange={setConsultationOpen}
      />
    </div>
  );
}
