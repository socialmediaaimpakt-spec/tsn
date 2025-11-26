import GlassNavbar from "@/components/GlassNavbar";
import HeroSection from "@/components/HeroSection";
import FeaturedBrands from "@/components/FeaturedBrands";
import FeaturesGrid from "@/components/FeaturesGrid";
import SubsystemsGrid from "@/components/SubsystemsGrid";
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
        <FeaturedBrands />
        <FeaturesGrid />
        <SubsystemsGrid />
        <TestimonialsSection />
        <CTASection />
        <Footer />
      </div>
    </div>
  );
}
