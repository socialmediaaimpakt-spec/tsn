import GlassNavbar from "@/components/GlassNavbar";
import HeroSection from "@/components/HeroSection";
import FeaturesGrid from "@/components/FeaturesGrid";
import ContentSection from "@/components/ContentSection";
import TestimonialsSection from "@/components/TestimonialsSection";
import CTASection from "@/components/CTASection";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <div className="min-h-screen">
      <GlassNavbar />
      <HeroSection />
      <FeaturesGrid />
      <ContentSection />
      <ContentSection reverse />
      <TestimonialsSection />
      <CTASection />
      <Footer />
    </div>
  );
}
