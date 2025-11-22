import GlassNavbar from "@/components/GlassNavbar";
import HeroSection from "@/components/HeroSection";
import FeaturesGrid from "@/components/FeaturesGrid";
import SubsystemsGrid from "@/components/SubsystemsGrid";
import ContentSection from "@/components/ContentSection";
import TestimonialsSection from "@/components/TestimonialsSection";
import CTASection from "@/components/CTASection";
import Footer from "@/components/Footer";
import AmbientBackground from "@/components/AmbientBackground";

export default function Home() {
  return (
    <div className="min-h-screen relative">
      <AmbientBackground />
      <div className="relative z-10">
        <GlassNavbar />
        <HeroSection />
        <FeaturesGrid />
        <SubsystemsGrid />
        <ContentSection />
        <ContentSection reverse />
        <TestimonialsSection />
        <CTASection />
        <Footer />
      </div>
    </div>
  );
}
