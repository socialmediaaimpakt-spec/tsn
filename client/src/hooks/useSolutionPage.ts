import { useQuery } from "@tanstack/react-query";
import type { 
  SolutionPage, SolutionProblemPoint, SolutionFeature, 
  SolutionBrand, SolutionCaseStudy, SolutionLifestyleImage 
} from "@shared/schema";

interface SolutionPageData {
  page: SolutionPage;
  problemPoints: SolutionProblemPoint[];
  features: SolutionFeature[];
  brands: SolutionBrand[];
  caseStudies: SolutionCaseStudy[];
  lifestyleImages: SolutionLifestyleImage[];
}

interface DefaultData {
  title: string;
  subtitle: string;
  heroImage: string;
  problemTitle: string;
  problemDescription: string;
  problemPoints: string[];
  approachTitle: string;
  approachDescription: string;
  features: { title: string; description: string }[];
  brands: { name: string; logo?: string; description: string }[];
  caseStudies: { title: string; location: string; description: string; image?: string }[];
  lifestyleImages?: { url: string; caption?: string }[];
}

export function useSolutionPage(slug: string, defaults: DefaultData) {
  const { data, isLoading, error } = useQuery<SolutionPageData>({
    queryKey: ["/api/solutions", slug],
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  if (error || !data || !data.page) {
    return {
      isLoading,
      data: defaults,
      isFromCms: false,
    };
  }

  const problemPoints = data.problemPoints ?? [];
  const features = data.features ?? [];
  const brands = data.brands ?? [];
  const caseStudies = data.caseStudies ?? [];
  const lifestyleImages = data.lifestyleImages ?? [];

  const cmsData: DefaultData = {
    title: data.page.title,
    subtitle: data.page.subtitle,
    heroImage: data.page.heroImage,
    problemTitle: data.page.problemTitle,
    problemDescription: data.page.problemDescription,
    problemPoints: problemPoints.length > 0 
      ? problemPoints.map(p => p.content) 
      : defaults.problemPoints,
    approachTitle: data.page.approachTitle,
    approachDescription: data.page.approachDescription,
    features: features.length > 0 
      ? features.map(f => ({ title: f.title, description: f.description }))
      : defaults.features,
    brands: brands.length > 0
      ? brands.map(b => ({ name: b.name, logo: b.logoUrl || undefined, description: b.description }))
      : defaults.brands,
    caseStudies: caseStudies.length > 0
      ? caseStudies.map(c => ({ 
          title: c.title, 
          location: c.location, 
          description: c.description, 
          image: c.imageUrl || undefined 
        }))
      : defaults.caseStudies,
    lifestyleImages: lifestyleImages.length > 0
      ? lifestyleImages.map(img => ({ url: img.imageUrl, caption: img.caption || undefined }))
      : defaults.lifestyleImages,
  };

  return {
    isLoading,
    data: cmsData,
    isFromCms: true,
  };
}
