import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { 
  SolutionPage, SolutionProblemPoint, SolutionFeature, 
  SolutionBrand, SolutionCaseStudy, SolutionLifestyleImage 
} from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { Plus, Edit, Trash2, FileText, Image as ImageIcon, Star, Layers, Building2, BookOpen, Settings, Save, ChevronLeft, AlertCircle } from "lucide-react";
import { ImageUploadField } from "@/components/ImageUploadField";

export default function SolutionsPagesPanel() {
  const { toast } = useToast();
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null);
  const [pageDialogOpen, setPageDialogOpen] = useState(false);
  const [pageDialogTab, setPageDialogTab] = useState<"basic" | "hero" | "sections" | "cta">("basic");
  const [editingPage, setEditingPage] = useState<SolutionPage | null>(null);

  const { data: pages = [], isLoading } = useQuery<SolutionPage[]>({
    queryKey: ["/api/cms/solution-pages"],
  });

  const createPageMutation = useMutation({
    mutationFn: (data: Partial<SolutionPage>) => apiRequest("POST", "/api/cms/solution-pages", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/solution-pages"] });
      toast({ title: "Solution page created!" });
      setPageDialogOpen(false);
      resetPageForm();
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updatePageMutation = useMutation({
    mutationFn: (data: { id: string; updates: Partial<SolutionPage> }) => 
      apiRequest("PATCH", `/api/cms/solution-pages/${data.id}`, data.updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/solution-pages"] });
      toast({ title: "Solution page updated!" });
      setPageDialogOpen(false);
      resetPageForm();
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deletePageMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/cms/solution-pages/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/solution-pages"] });
      toast({ title: "Solution page deleted!" });
      setSelectedPageId(null);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const [pageFormData, setPageFormData] = useState({
    title: "",
    slug: "",
    subtitle: "",
    heroImage: "",
    problemTitle: "",
    problemDescription: "",
    approachTitle: "",
    approachDescription: "",
    ctaTitle: "",
    ctaDescription: "",
    sortOrder: 0,
    active: true,
  });

  const resetPageForm = () => {
    setPageFormData({
      title: "",
      slug: "",
      subtitle: "",
      heroImage: "",
      problemTitle: "",
      problemDescription: "",
      approachTitle: "",
      approachDescription: "",
      ctaTitle: "Ready to Transform Your Space?",
      ctaDescription: "Schedule a consultation to discuss how we can create the perfect experience for your home.",
      sortOrder: pages.length,
      active: true,
    });
    setEditingPage(null);
  };

  const handleEditPage = (page: SolutionPage, defaultTab: "basic" | "hero" | "sections" | "cta" = "basic") => {
    setEditingPage(page);
    setPageFormData({
      title: page.title,
      slug: page.slug,
      subtitle: page.subtitle,
      heroImage: page.heroImage,
      problemTitle: page.problemTitle,
      problemDescription: page.problemDescription,
      approachTitle: page.approachTitle,
      approachDescription: page.approachDescription,
      ctaTitle: page.ctaTitle,
      ctaDescription: page.ctaDescription,
      sortOrder: page.sortOrder,
      active: page.active,
    });
    setPageDialogTab(defaultTab);
    setPageDialogOpen(true);
  };

  const handleSubmitPage = () => {
    if (editingPage) {
      updatePageMutation.mutate({ id: editingPage.id, updates: pageFormData });
    } else {
      createPageMutation.mutate(pageFormData);
    }
  };

  const selectedPage = pages.find(p => p.id === selectedPageId);

  if (selectedPageId && selectedPage) {
    return (
      <SolutionPageEditor 
        page={selectedPage} 
        onBack={() => setSelectedPageId(null)}
        onEditPage={() => handleEditPage(selectedPage)}
        onEditHeroImage={() => handleEditPage(selectedPage, "hero")}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <p className="text-sm text-muted-foreground">
            Manage solution pages content - hero images, features, brands, and more.
          </p>
        </div>
        <Button onClick={() => { resetPageForm(); setPageDialogOpen(true); }} data-testid="button-add-solution-page">
          <Plus className="w-4 h-4 mr-2" />
          Add Solution Page
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-6">
                <div className="h-5 bg-muted rounded w-3/4 mb-2" />
                <div className="h-4 bg-muted rounded w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : pages.length === 0 ? (
        <Card className="p-8 text-center">
          <FileText className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="font-medium mb-2">No Solution Pages</h3>
          <p className="text-sm text-muted-foreground mb-4">Create your first solution page to get started.</p>
          <Button onClick={() => { resetPageForm(); setPageDialogOpen(true); }}>
            <Plus className="w-4 h-4 mr-2" />
            Add Solution Page
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {pages.map((page) => (
            <Card 
              key={page.id} 
              className={`cursor-pointer transition-all ${!page.active ? 'opacity-50' : ''}`}
              onClick={() => setSelectedPageId(page.id)}
              data-testid={`card-solution-page-${page.slug}`}
            >
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <CardTitle className="text-lg">{page.title}</CardTitle>
                    <CardDescription>/solutions/{page.slug}</CardDescription>
                  </div>
                  {page.active ? (
                    <Badge variant="default" className="bg-green-600">Active</Badge>
                  ) : (
                    <Badge variant="secondary">Inactive</Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2 flex-wrap">
                  <Button 
                    size="sm" 
                    variant="outline" 
                    onClick={(e) => { e.stopPropagation(); handleEditPage(page); }}
                    data-testid={`button-edit-page-${page.slug}`}
                  >
                    <Settings className="w-4 h-4 mr-1" />
                    Settings
                  </Button>
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={(e) => { e.stopPropagation(); setSelectedPageId(page.id); }}
                    data-testid={`button-manage-page-${page.slug}`}
                  >
                    <Layers className="w-4 h-4 mr-1" />
                    Content
                  </Button>
                  <Button 
                    size="sm" 
                    variant="ghost"
                    onClick={(e) => { 
                      e.stopPropagation(); 
                      if (confirm('Delete this solution page?')) {
                        deletePageMutation.mutate(page.id);
                      }
                    }}
                    data-testid={`button-delete-page-${page.slug}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={pageDialogOpen} onOpenChange={(open) => { setPageDialogOpen(open); if (!open) resetPageForm(); }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="dialog-solution-page">
          <DialogHeader>
            <DialogTitle>{editingPage ? "Edit Solution Page" : "Add Solution Page"}</DialogTitle>
            <DialogDescription>Configure page settings and section content</DialogDescription>
          </DialogHeader>
          
          <Tabs value={pageDialogTab} onValueChange={(v) => setPageDialogTab(v as any)} className="w-full">
            <TabsList className="grid grid-cols-4 w-full">
              <TabsTrigger value="basic">Basic</TabsTrigger>
              <TabsTrigger value="hero">Hero</TabsTrigger>
              <TabsTrigger value="sections">Sections</TabsTrigger>
              <TabsTrigger value="cta">CTA</TabsTrigger>
            </TabsList>
            
            <TabsContent value="basic" className="space-y-4 mt-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Page Title *</Label>
                  <Input
                    value={pageFormData.title}
                    onChange={(e) => setPageFormData({ ...pageFormData, title: e.target.value })}
                    placeholder="e.g., Lighting Intelligence"
                    data-testid="input-page-title"
                  />
                </div>
                <div>
                  <Label>URL Slug *</Label>
                  <Input
                    value={pageFormData.slug}
                    onChange={(e) => setPageFormData({ ...pageFormData, slug: e.target.value.toLowerCase().replace(/\s+/g, '-') })}
                    placeholder="e.g., lighting"
                    data-testid="input-page-slug"
                  />
                  <p className="text-xs text-muted-foreground mt-1">URL: /solutions/{pageFormData.slug || 'slug'}</p>
                </div>
              </div>
              <div>
                <Label>Subtitle *</Label>
                <Input
                  value={pageFormData.subtitle}
                  onChange={(e) => setPageFormData({ ...pageFormData, subtitle: e.target.value })}
                  placeholder="e.g., LUTRON AUTHORIZED DEALER"
                  data-testid="input-page-subtitle"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Sort Order</Label>
                  <Input
                    type="number"
                    value={pageFormData.sortOrder}
                    onChange={(e) => setPageFormData({ ...pageFormData, sortOrder: parseInt(e.target.value) || 0 })}
                    data-testid="input-page-sort"
                  />
                </div>
                <div className="flex items-center gap-2 pt-6">
                  <Switch
                    checked={pageFormData.active}
                    onCheckedChange={(checked) => setPageFormData({ ...pageFormData, active: checked })}
                    data-testid="switch-page-active"
                  />
                  <Label>Active</Label>
                </div>
              </div>
            </TabsContent>
            
            <TabsContent value="hero" className="space-y-4 mt-4">
              <ImageUploadField
                label="Hero Image"
                value={pageFormData.heroImage}
                onChange={(url) => setPageFormData({ ...pageFormData, heroImage: url })}
                placeholder="Enter URL or upload image"
                helpText="Large background image for page hero section (recommended: 1920x1080)"
                aspectRatio="video"
                required
              />
            </TabsContent>
            
            <TabsContent value="sections" className="space-y-4 mt-4">
              <div className="p-4 border border-border rounded-lg space-y-3">
                <h4 className="font-medium">Problem Section</h4>
                <div>
                  <Label>Section Title *</Label>
                  <Input
                    value={pageFormData.problemTitle}
                    onChange={(e) => setPageFormData({ ...pageFormData, problemTitle: e.target.value })}
                    placeholder="e.g., The Challenge"
                    data-testid="input-problem-title"
                  />
                </div>
                <div>
                  <Label>Section Description *</Label>
                  <Textarea
                    value={pageFormData.problemDescription}
                    onChange={(e) => setPageFormData({ ...pageFormData, problemDescription: e.target.value })}
                    placeholder="Describe the problem this solution solves"
                    data-testid="input-problem-desc"
                  />
                </div>
              </div>
              
              <div className="p-4 border border-border rounded-lg space-y-3">
                <h4 className="font-medium">Approach Section</h4>
                <div>
                  <Label>Section Title *</Label>
                  <Input
                    value={pageFormData.approachTitle}
                    onChange={(e) => setPageFormData({ ...pageFormData, approachTitle: e.target.value })}
                    placeholder="e.g., Our Approach"
                    data-testid="input-approach-title"
                  />
                </div>
                <div>
                  <Label>Section Description *</Label>
                  <Textarea
                    value={pageFormData.approachDescription}
                    onChange={(e) => setPageFormData({ ...pageFormData, approachDescription: e.target.value })}
                    placeholder="Describe your approach to solving this"
                    data-testid="input-approach-desc"
                  />
                </div>
              </div>
            </TabsContent>
            
            <TabsContent value="cta" className="space-y-4 mt-4">
              <div>
                <Label>CTA Title</Label>
                <Input
                  value={pageFormData.ctaTitle}
                  onChange={(e) => setPageFormData({ ...pageFormData, ctaTitle: e.target.value })}
                  placeholder="e.g., Ready to Transform Your Space?"
                  data-testid="input-cta-title"
                />
              </div>
              <div>
                <Label>CTA Description</Label>
                <Textarea
                  value={pageFormData.ctaDescription}
                  onChange={(e) => setPageFormData({ ...pageFormData, ctaDescription: e.target.value })}
                  placeholder="Compelling call to action text"
                  data-testid="input-cta-desc"
                />
              </div>
            </TabsContent>
          </Tabs>

          <DialogFooter>
            <Button variant="outline" onClick={() => setPageDialogOpen(false)}>Cancel</Button>
            <Button 
              onClick={handleSubmitPage} 
              disabled={!pageFormData.title || !pageFormData.slug || !pageFormData.subtitle || !pageFormData.heroImage || createPageMutation.isPending || updatePageMutation.isPending}
              data-testid="button-save-page"
            >
              <Save className="w-4 h-4 mr-2" />
              {editingPage ? "Save Changes" : "Create Page"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SolutionPageEditor({ 
  page, 
  onBack, 
  onEditPage,
  onEditHeroImage
}: { 
  page: SolutionPage; 
  onBack: () => void; 
  onEditPage: () => void;
  onEditHeroImage: () => void;
}) {
  const [activeTab, setActiveTab] = useState<"features" | "brands" | "problem" | "cases" | "images">("features");
  
  const { data: problemPoints = [], isLoading: loadingProblem } = useQuery<SolutionProblemPoint[]>({
    queryKey: ["/api/cms/solution-pages", page.id, "problem-points"],
    queryFn: () => fetch(`/api/cms/solution-pages/${page.id}/problem-points`).then(r => r.json()),
  });
  
  const { data: features = [], isLoading: loadingFeatures } = useQuery<SolutionFeature[]>({
    queryKey: ["/api/cms/solution-pages", page.id, "features"],
    queryFn: () => fetch(`/api/cms/solution-pages/${page.id}/features`).then(r => r.json()),
  });
  
  const { data: brands = [], isLoading: loadingBrands } = useQuery<SolutionBrand[]>({
    queryKey: ["/api/cms/solution-pages", page.id, "brands"],
    queryFn: () => fetch(`/api/cms/solution-pages/${page.id}/brands`).then(r => r.json()),
  });
  
  const { data: caseStudies = [], isLoading: loadingCases } = useQuery<SolutionCaseStudy[]>({
    queryKey: ["/api/cms/solution-pages", page.id, "case-studies"],
    queryFn: () => fetch(`/api/cms/solution-pages/${page.id}/case-studies`).then(r => r.json()),
  });
  
  const { data: lifestyleImages = [], isLoading: loadingImages } = useQuery<SolutionLifestyleImage[]>({
    queryKey: ["/api/cms/solution-pages", page.id, "lifestyle-images"],
    queryFn: () => fetch(`/api/cms/solution-pages/${page.id}/lifestyle-images`).then(r => r.json()),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" onClick={onBack} data-testid="button-back-to-pages">
          <ChevronLeft className="w-4 h-4 mr-1" />
          Back to Pages
        </Button>
        <div className="flex-1">
          <h2 className="text-xl font-light">{page.title}</h2>
          <p className="text-sm text-muted-foreground">/solutions/{page.slug}</p>
        </div>
        <Button variant="outline" size="sm" onClick={onEditPage}>
          <Settings className="w-4 h-4 mr-2" />
          Page Settings
        </Button>
        <Button variant="outline" size="sm" onClick={() => window.open(`/solutions/${page.slug}`, '_blank')}>
          Preview
        </Button>
      </div>

      {/* Hero Image Preview */}
      <Card className="overflow-hidden">
        <div className="relative aspect-[3/1] bg-muted">
          {page.heroImage ? (
            <img 
              src={page.heroImage} 
              alt="Hero preview" 
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              <ImageIcon className="w-8 h-8 mr-2" />
              No hero image set
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-background/80 via-transparent to-background/80" />
          <div className="absolute bottom-4 right-4">
            <Button size="sm" variant="secondary" onClick={onEditHeroImage} data-testid="button-edit-hero">
              <Edit className="w-4 h-4 mr-2" />
              Edit Hero Image
            </Button>
          </div>
          <div className="absolute bottom-4 left-4">
            <p className="text-xs text-muted-foreground bg-background/80 px-2 py-1 rounded">
              Hero Image (edit via Page Settings → Hero tab)
            </p>
          </div>
        </div>
      </Card>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
        <TabsList>
          <TabsTrigger value="features" data-testid="tab-features">
            <Star className="w-4 h-4 mr-2" />
            Features ({features.length})
          </TabsTrigger>
          <TabsTrigger value="brands" data-testid="tab-brands">
            <Building2 className="w-4 h-4 mr-2" />
            Brands ({brands.length})
          </TabsTrigger>
          <TabsTrigger value="problem" data-testid="tab-problem">
            <AlertCircle className="w-4 h-4 mr-2" />
            Problem Points ({problemPoints.length})
          </TabsTrigger>
          <TabsTrigger value="cases" data-testid="tab-cases">
            <BookOpen className="w-4 h-4 mr-2" />
            Case Studies ({caseStudies.length})
          </TabsTrigger>
          <TabsTrigger value="images" data-testid="tab-images">
            <ImageIcon className="w-4 h-4 mr-2" />
            Lifestyle Images ({lifestyleImages.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="features" className="mt-6">
          <FeaturesSection pageId={page.id} features={features} isLoading={loadingFeatures} />
        </TabsContent>

        <TabsContent value="brands" className="mt-6">
          <BrandsSection pageId={page.id} brands={brands} isLoading={loadingBrands} />
        </TabsContent>

        <TabsContent value="problem" className="mt-6">
          <ProblemPointsSection pageId={page.id} points={problemPoints} isLoading={loadingProblem} />
        </TabsContent>

        <TabsContent value="cases" className="mt-6">
          <CaseStudiesSection pageId={page.id} studies={caseStudies} isLoading={loadingCases} />
        </TabsContent>

        <TabsContent value="images" className="mt-6">
          <LifestyleImagesSection pageId={page.id} images={lifestyleImages} isLoading={loadingImages} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function FeaturesSection({ pageId, features, isLoading }: { pageId: string; features: SolutionFeature[]; isLoading: boolean }) {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SolutionFeature | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    sortOrder: 0,
  });

  const resetForm = () => {
    setFormData({ title: "", description: "", sortOrder: features.length });
    setEditing(null);
  };

  const createMutation = useMutation({
    mutationFn: (data: typeof formData) => apiRequest("POST", `/api/cms/solution-pages/${pageId}/features`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/solution-pages", pageId, "features"] });
      toast({ title: "Feature added!" });
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => toast({ title: "Error", description: error.message, variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: (data: { id: string; updates: Partial<typeof formData> }) => 
      apiRequest("PATCH", `/api/cms/solution-features/${data.id}`, data.updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/solution-pages", pageId, "features"] });
      toast({ title: "Feature updated!" });
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => toast({ title: "Error", description: error.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/cms/solution-features/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/solution-pages", pageId, "features"] });
      toast({ title: "Feature deleted!" });
    },
    onError: (error: any) => toast({ title: "Error", description: error.message, variant: "destructive" }),
  });

  const handleEdit = (item: SolutionFeature) => {
    setEditing(item);
    setFormData({
      title: item.title,
      description: item.description,
      sortOrder: item.sortOrder,
    });
    setDialogOpen(true);
  };

  const handleSubmit = () => {
    if (editing) {
      updateMutation.mutate({ id: editing.id, updates: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">Features highlight key capabilities of this solution.</p>
        <Button onClick={() => { resetForm(); setDialogOpen(true); }} data-testid="button-add-feature">
          <Plus className="w-4 h-4 mr-2" />
          Add Feature
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => <Card key={i} className="animate-pulse"><CardContent className="p-6"><div className="h-4 bg-muted rounded w-3/4" /></CardContent></Card>)}
        </div>
      ) : features.length === 0 ? (
        <Card className="p-8 text-center">
          <Star className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No features yet. Add your first feature.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {features.map((feature) => (
            <Card key={feature.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium truncate">{feature.title}</h4>
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{feature.description}</p>
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <Button size="icon" variant="ghost" onClick={() => handleEdit(feature)}><Edit className="w-4 h-4" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => deleteMutation.mutate(feature.id)}><Trash2 className="w-4 h-4" /></Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Feature" : "Add Feature"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div><Label>Title *</Label><Input value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} placeholder="Feature title" data-testid="input-feature-title" /></div>
            <div><Label>Description *</Label><Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} placeholder="Feature description" data-testid="input-feature-desc" /></div>
            <div><Label>Sort Order</Label><Input type="number" value={formData.sortOrder} onChange={(e) => setFormData({ ...formData, sortOrder: parseInt(e.target.value) || 0 })} data-testid="input-feature-sort" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={!formData.title || !formData.description} data-testid="button-save-feature"><Save className="w-4 h-4 mr-2" />Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BrandsSection({ pageId, brands, isLoading }: { pageId: string; brands: SolutionBrand[]; isLoading: boolean }) {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SolutionBrand | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    logoUrl: "",
    sortOrder: 0,
  });

  const resetForm = () => {
    setFormData({ name: "", description: "", logoUrl: "", sortOrder: brands.length });
    setEditing(null);
  };

  const createMutation = useMutation({
    mutationFn: (data: typeof formData) => apiRequest("POST", `/api/cms/solution-pages/${pageId}/brands`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/solution-pages", pageId, "brands"] });
      toast({ title: "Brand added!" });
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => toast({ title: "Error", description: error.message, variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: (data: { id: string; updates: Partial<typeof formData> }) => 
      apiRequest("PATCH", `/api/cms/solution-brands/${data.id}`, data.updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/solution-pages", pageId, "brands"] });
      toast({ title: "Brand updated!" });
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => toast({ title: "Error", description: error.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/cms/solution-brands/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/solution-pages", pageId, "brands"] });
      toast({ title: "Brand deleted!" });
    },
    onError: (error: any) => toast({ title: "Error", description: error.message, variant: "destructive" }),
  });

  const handleEdit = (item: SolutionBrand) => {
    setEditing(item);
    setFormData({
      name: item.name,
      description: item.description,
      logoUrl: item.logoUrl || "",
      sortOrder: item.sortOrder,
    });
    setDialogOpen(true);
  };

  const handleSubmit = () => {
    if (editing) {
      updateMutation.mutate({ id: editing.id, updates: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">Partner brands for this solution category.</p>
        <Button onClick={() => { resetForm(); setDialogOpen(true); }} data-testid="button-add-brand">
          <Plus className="w-4 h-4 mr-2" />
          Add Brand
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <Card key={i} className="animate-pulse"><CardContent className="p-4"><div className="h-12 bg-muted rounded" /></CardContent></Card>)}
        </div>
      ) : brands.length === 0 ? (
        <Card className="p-8 text-center">
          <Building2 className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No brands yet. Add partner brands.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {brands.map((brand) => (
            <Card key={brand.id}>
              <CardContent className="p-4 text-center">
                {brand.logoUrl ? (
                  <img src={brand.logoUrl} alt={brand.name} className="h-12 mx-auto mb-2 object-contain" />
                ) : (
                  <div className="h-12 flex items-center justify-center mb-2">
                    <Building2 className="w-8 h-8 text-muted-foreground" />
                  </div>
                )}
                <h4 className="font-medium text-sm truncate">{brand.name}</h4>
                <div className="flex justify-center gap-1 mt-2">
                  <Button size="icon" variant="ghost" onClick={() => handleEdit(brand)}><Edit className="w-4 h-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => deleteMutation.mutate(brand.id)}><Trash2 className="w-4 h-4" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Brand" : "Add Brand"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div><Label>Brand Name *</Label><Input value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="e.g., Lutron" data-testid="input-brand-name" /></div>
            <div><Label>Description *</Label><Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} placeholder="Brand description" data-testid="input-brand-desc" /></div>
            <ImageUploadField
              label="Brand Logo"
              value={formData.logoUrl}
              onChange={(url) => setFormData({ ...formData, logoUrl: url })}
              placeholder="Upload brand logo"
              helpText="Transparent PNG recommended"
              aspectRatio="square"
            />
            <div><Label>Sort Order</Label><Input type="number" value={formData.sortOrder} onChange={(e) => setFormData({ ...formData, sortOrder: parseInt(e.target.value) || 0 })} data-testid="input-brand-sort" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={!formData.name || !formData.description} data-testid="button-save-brand"><Save className="w-4 h-4 mr-2" />Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ProblemPointsSection({ pageId, points, isLoading }: { pageId: string; points: SolutionProblemPoint[]; isLoading: boolean }) {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SolutionProblemPoint | null>(null);
  const [formData, setFormData] = useState({
    content: "",
    sortOrder: 0,
  });

  const resetForm = () => {
    setFormData({ content: "", sortOrder: points.length });
    setEditing(null);
  };

  const createMutation = useMutation({
    mutationFn: (data: typeof formData) => apiRequest("POST", `/api/cms/solution-pages/${pageId}/problem-points`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/solution-pages", pageId, "problem-points"] });
      toast({ title: "Problem point added!" });
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => toast({ title: "Error", description: error.message, variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: (data: { id: string; updates: Partial<typeof formData> }) => 
      apiRequest("PATCH", `/api/cms/solution-problem-points/${data.id}`, data.updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/solution-pages", pageId, "problem-points"] });
      toast({ title: "Problem point updated!" });
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => toast({ title: "Error", description: error.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/cms/solution-problem-points/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/solution-pages", pageId, "problem-points"] });
      toast({ title: "Problem point deleted!" });
    },
    onError: (error: any) => toast({ title: "Error", description: error.message, variant: "destructive" }),
  });

  const handleEdit = (item: SolutionProblemPoint) => {
    setEditing(item);
    setFormData({
      content: item.content,
      sortOrder: item.sortOrder,
    });
    setDialogOpen(true);
  };

  const handleSubmit = () => {
    if (editing) {
      updateMutation.mutate({ id: editing.id, updates: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">Problem points describe challenges this solution addresses.</p>
        <Button onClick={() => { resetForm(); setDialogOpen(true); }} data-testid="button-add-problem">
          <Plus className="w-4 h-4 mr-2" />
          Add Problem Point
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => <Card key={i} className="animate-pulse"><CardContent className="p-4"><div className="h-4 bg-muted rounded w-1/2" /></CardContent></Card>)}
        </div>
      ) : points.length === 0 ? (
        <Card className="p-8 text-center">
          <AlertCircle className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No problem points yet.</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {points.map((point) => (
            <Card key={point.id}>
              <CardContent className="p-4 flex items-center justify-between gap-2">
                <p className="flex-1 min-w-0">{point.content}</p>
                <div className="flex gap-1 flex-shrink-0">
                  <Button size="icon" variant="ghost" onClick={() => handleEdit(point)}><Edit className="w-4 h-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => deleteMutation.mutate(point.id)}><Trash2 className="w-4 h-4" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Problem Point" : "Add Problem Point"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div><Label>Content *</Label><Textarea value={formData.content} onChange={(e) => setFormData({ ...formData, content: e.target.value })} placeholder="Describe a problem or challenge" data-testid="input-problem-content" /></div>
            <div><Label>Sort Order</Label><Input type="number" value={formData.sortOrder} onChange={(e) => setFormData({ ...formData, sortOrder: parseInt(e.target.value) || 0 })} data-testid="input-problem-sort" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={!formData.content} data-testid="button-save-problem"><Save className="w-4 h-4 mr-2" />Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CaseStudiesSection({ pageId, studies, isLoading }: { pageId: string; studies: SolutionCaseStudy[]; isLoading: boolean }) {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SolutionCaseStudy | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    location: "",
    description: "",
    imageUrl: "",
    sortOrder: 0,
  });

  const resetForm = () => {
    setFormData({ title: "", location: "", description: "", imageUrl: "", sortOrder: studies.length });
    setEditing(null);
  };

  const createMutation = useMutation({
    mutationFn: (data: typeof formData) => apiRequest("POST", `/api/cms/solution-pages/${pageId}/case-studies`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/solution-pages", pageId, "case-studies"] });
      toast({ title: "Case study added!" });
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => toast({ title: "Error", description: error.message, variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: (data: { id: string; updates: Partial<typeof formData> }) => 
      apiRequest("PATCH", `/api/cms/solution-case-studies/${data.id}`, data.updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/solution-pages", pageId, "case-studies"] });
      toast({ title: "Case study updated!" });
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => toast({ title: "Error", description: error.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/cms/solution-case-studies/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/solution-pages", pageId, "case-studies"] });
      toast({ title: "Case study deleted!" });
    },
    onError: (error: any) => toast({ title: "Error", description: error.message, variant: "destructive" }),
  });

  const handleEdit = (item: SolutionCaseStudy) => {
    setEditing(item);
    setFormData({
      title: item.title,
      location: item.location,
      description: item.description,
      imageUrl: item.imageUrl || "",
      sortOrder: item.sortOrder,
    });
    setDialogOpen(true);
  };

  const handleSubmit = () => {
    if (editing) {
      updateMutation.mutate({ id: editing.id, updates: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">Showcase successful projects.</p>
        <Button onClick={() => { resetForm(); setDialogOpen(true); }} data-testid="button-add-case">
          <Plus className="w-4 h-4 mr-2" />
          Add Case Study
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => <Card key={i} className="animate-pulse"><div className="aspect-video bg-muted" /><CardContent className="p-4"><div className="h-4 bg-muted rounded w-3/4" /></CardContent></Card>)}
        </div>
      ) : studies.length === 0 ? (
        <Card className="p-8 text-center">
          <BookOpen className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No case studies yet.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {studies.map((study) => (
            <Card key={study.id} className="overflow-hidden">
              {study.imageUrl && (
                <div className="aspect-video bg-muted">
                  <img src={study.imageUrl} alt={study.title} className="w-full h-full object-cover" />
                </div>
              )}
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium">{study.title}</h4>
                    <p className="text-sm text-muted-foreground">{study.location}</p>
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <Button size="icon" variant="ghost" onClick={() => handleEdit(study)}><Edit className="w-4 h-4" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => deleteMutation.mutate(study.id)}><Trash2 className="w-4 h-4" /></Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Case Study" : "Add Case Study"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 max-h-[60vh] overflow-y-auto">
            <div><Label>Title *</Label><Input value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} placeholder="Project title" data-testid="input-case-title" /></div>
            <div><Label>Location *</Label><Input value={formData.location} onChange={(e) => setFormData({ ...formData, location: e.target.value })} placeholder="e.g., Mumbai, India" data-testid="input-case-location" /></div>
            <div><Label>Description *</Label><Textarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} placeholder="Project description" data-testid="input-case-desc" /></div>
            <ImageUploadField
              label="Project Image"
              value={formData.imageUrl}
              onChange={(url) => setFormData({ ...formData, imageUrl: url })}
              placeholder="Upload project image"
              helpText="Featured image for case study (recommended: 1280x720)"
              aspectRatio="video"
            />
            <div><Label>Sort Order</Label><Input type="number" value={formData.sortOrder} onChange={(e) => setFormData({ ...formData, sortOrder: parseInt(e.target.value) || 0 })} data-testid="input-case-sort" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={!formData.title || !formData.location || !formData.description} data-testid="button-save-case"><Save className="w-4 h-4 mr-2" />Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function LifestyleImagesSection({ pageId, images, isLoading }: { pageId: string; images: SolutionLifestyleImage[]; isLoading: boolean }) {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SolutionLifestyleImage | null>(null);
  const [formData, setFormData] = useState({
    imageUrl: "",
    caption: "",
    sortOrder: 0,
  });

  const resetForm = () => {
    setFormData({ imageUrl: "", caption: "", sortOrder: images.length });
    setEditing(null);
  };

  const createMutation = useMutation({
    mutationFn: (data: typeof formData) => apiRequest("POST", `/api/cms/solution-pages/${pageId}/lifestyle-images`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/solution-pages", pageId, "lifestyle-images"] });
      toast({ title: "Image added!" });
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => toast({ title: "Error", description: error.message, variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: (data: { id: string; updates: Partial<typeof formData> }) => 
      apiRequest("PATCH", `/api/cms/solution-lifestyle-images/${data.id}`, data.updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/solution-pages", pageId, "lifestyle-images"] });
      toast({ title: "Image updated!" });
      setDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => toast({ title: "Error", description: error.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/cms/solution-lifestyle-images/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/solution-pages", pageId, "lifestyle-images"] });
      toast({ title: "Image deleted!" });
    },
    onError: (error: any) => toast({ title: "Error", description: error.message, variant: "destructive" }),
  });

  const handleEdit = (item: SolutionLifestyleImage) => {
    setEditing(item);
    setFormData({
      imageUrl: item.imageUrl,
      caption: item.caption || "",
      sortOrder: item.sortOrder,
    });
    setDialogOpen(true);
  };

  const handleSubmit = () => {
    if (editing) {
      updateMutation.mutate({ id: editing.id, updates: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">Full-width lifestyle images for page breaks.</p>
        <Button onClick={() => { resetForm(); setDialogOpen(true); }} data-testid="button-add-image">
          <Plus className="w-4 h-4 mr-2" />
          Add Image
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <Card key={i} className="animate-pulse"><div className="aspect-video bg-muted" /></Card>)}
        </div>
      ) : images.length === 0 ? (
        <Card className="p-8 text-center">
          <ImageIcon className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">No lifestyle images yet.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {images.map((image) => (
            <Card key={image.id} className="overflow-hidden">
              <div className="aspect-video bg-muted relative">
                <img src={image.imageUrl} alt={image.caption || ""} className="w-full h-full object-cover" />
              </div>
              <CardContent className="p-2">
                {image.caption && <p className="text-xs text-muted-foreground truncate mb-1">{image.caption}</p>}
                <div className="flex justify-center gap-1">
                  <Button size="icon" variant="ghost" onClick={() => handleEdit(image)}><Edit className="w-4 h-4" /></Button>
                  <Button size="icon" variant="ghost" onClick={() => deleteMutation.mutate(image.id)}><Trash2 className="w-4 h-4" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Image" : "Add Image"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <ImageUploadField
              label="Lifestyle Image"
              value={formData.imageUrl}
              onChange={(url) => setFormData({ ...formData, imageUrl: url })}
              placeholder="Upload lifestyle image"
              helpText="Full-width lifestyle image for page breaks (recommended: 1920x1080)"
              aspectRatio="video"
              required
            />
            <div><Label>Caption</Label><Input value={formData.caption} onChange={(e) => setFormData({ ...formData, caption: e.target.value })} placeholder="Optional caption" data-testid="input-image-caption" /></div>
            <div><Label>Sort Order</Label><Input type="number" value={formData.sortOrder} onChange={(e) => setFormData({ ...formData, sortOrder: parseInt(e.target.value) || 0 })} data-testid="input-image-sort" /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={!formData.imageUrl} data-testid="button-save-image"><Save className="w-4 h-4 mr-2" />Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
