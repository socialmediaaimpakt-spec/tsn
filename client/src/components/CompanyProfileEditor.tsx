import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { CompanyProfileContent } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Save, Plus, Trash2, FileText, Award, Users, Building2, Newspaper, Eye, Download, Layout, Upload, X, Image, Sparkles } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Slider } from "@/components/ui/slider";

interface Milestone {
  year: string;
  title: string;
  description: string;
}

interface PressFeature {
  publication: string;
  description: string;
}

const SECTION_ICONS: Record<string, any> = {
  milestones: FileText,
  awards: Award,
  celebrities: Users,
  corporateClients: Building2,
  pressFeatures: Newspaper,
};

const SECTION_LABELS: Record<string, string> = {
  milestones: "Company Milestones",
  awards: "Awards & Recognition",
  celebrities: "Celebrity Clients",
  corporateClients: "Corporate Partners",
  pressFeatures: "Press Features",
};

export default function CompanyProfileEditor() {
  const { toast } = useToast();
  const [pdfStyle, setPdfStyle] = useState<'standard' | 'premium'>('standard');
  
  const { data: sections = [], isLoading } = useQuery<CompanyProfileContent[]>({
    queryKey: ["/api/cms/company-profile"],
  });

  const saveMutation = useMutation({
    mutationFn: async (data: { section: string; title?: string; subtitle?: string; content: string }) => {
      return await apiRequest("POST", "/api/cms/company-profile", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/company-profile"] });
      toast({ title: "Saved", description: "Company profile content updated" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const parseContent = (content: string | null): any[] => {
    if (!content) return [];
    try {
      return JSON.parse(content);
    } catch {
      return [];
    }
  };

  const getSectionData = (sectionName: string) => {
    return sections.find(s => s.section === sectionName);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-light">Company Profile PDF</h2>
          <p className="text-sm text-muted-foreground">Edit content for the company brochure PDF</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Style Selector */}
          <div className="flex items-center gap-2">
            <Label className="text-xs text-muted-foreground whitespace-nowrap">Style:</Label>
            <Select value={pdfStyle} onValueChange={(v: 'standard' | 'premium') => setPdfStyle(v)}>
              <SelectTrigger className="w-[140px] h-9" data-testid="select-pdf-style">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="standard">Standard</SelectItem>
                <SelectItem value="premium">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="h-3 w-3 text-purple-400" />
                    Premium
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open(`/api/company-profile/view?style=${pdfStyle}&refresh=true`, '_blank')}
            data-testid="button-preview-profile-pdf"
          >
            <Eye className="h-4 w-4 mr-2" />
            Preview
          </Button>
          <Button
            variant="default"
            size="sm"
            onClick={() => window.open(`/api/company-profile/download?style=${pdfStyle}`, '_blank')}
            data-testid="button-download-profile-pdf"
          >
            <Download className="h-4 w-4 mr-2" />
            Download
          </Button>
        </div>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Loading...</p>
      ) : (
        <Accordion type="single" collapsible className="space-y-4">
          <CoverLayoutSection />
          <MilestonesSection 
            data={getSectionData("milestones")} 
            onSave={(content) => saveMutation.mutate({ section: "milestones", title: "Our Journey", subtitle: "Two Decades of Innovation", content })}
            isPending={saveMutation.isPending}
          />
          <ListSection
            sectionKey="awards"
            label="Awards & Recognition"
            data={getSectionData("awards")}
            onSave={(content) => saveMutation.mutate({ section: "awards", title: "Recognition", subtitle: "Industry Awards", content })}
            isPending={saveMutation.isPending}
          />
          <ListSection
            sectionKey="celebrities"
            label="Celebrity Clients"
            data={getSectionData("celebrities")}
            onSave={(content) => saveMutation.mutate({ section: "celebrities", title: "Celebrity Clients", subtitle: "Trusted by India's Elite", content })}
            isPending={saveMutation.isPending}
          />
          <ListSection
            sectionKey="corporateClients"
            label="Corporate Partners"
            data={getSectionData("corporateClients")}
            onSave={(content) => saveMutation.mutate({ section: "corporateClients", title: "Corporate Partners", subtitle: "Enterprise Clients", content })}
            isPending={saveMutation.isPending}
          />
          <PressFeaturesSection
            data={getSectionData("pressFeatures")}
            onSave={(content) => saveMutation.mutate({ section: "pressFeatures", title: "Press Coverage", subtitle: "Featured In", content })}
            isPending={saveMutation.isPending}
          />
        </Accordion>
      )}
    </div>
  );
}

interface CoverLayoutSettings {
  logoTopPx: number;
  logoMaxWidthPx: number;
  footerBottomPx: number;
  footerGapPx: number;
  footerFontSize: number;
  customLogoPath?: string;
}

function CoverLayoutSection() {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const { data: layoutSettings, isLoading } = useQuery<CoverLayoutSettings>({
    queryKey: ["/api/cms/cover-layout"],
  });
  
  const [settings, setSettings] = useState<CoverLayoutSettings>({
    logoTopPx: 100,
    logoMaxWidthPx: 420,
    footerBottomPx: 40,
    footerGapPx: 40,
    footerFontSize: 10,
  });
  
  // Update local state when data loads
  useEffect(() => {
    if (layoutSettings) {
      setSettings(layoutSettings);
    }
  }, [layoutSettings]);
  
  const saveMutation = useMutation({
    mutationFn: async (data: CoverLayoutSettings) => {
      return await apiRequest("POST", "/api/cms/cover-layout", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/cover-layout"] });
      toast({ title: "Saved", description: "Cover layout updated. PDF will regenerate on next view." });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });
  
  const uploadLogoMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('logo', file);
      const response = await fetch('/api/cms/cover-layout/upload-logo', {
        method: 'POST',
        body: formData,
      });
      if (!response.ok) throw new Error('Upload failed');
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/cover-layout"] });
      toast({ title: "Logo uploaded", description: "Custom logo set. PDF will regenerate on next view." });
    },
    onError: (error: any) => {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    },
  });
  
  const clearLogoMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("DELETE", "/api/cms/cover-layout/logo");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/cms/cover-layout"] });
      toast({ title: "Logo cleared", description: "Reverted to default logo." });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });
  
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadLogoMutation.mutate(file);
    }
  };
  
  // Use settings as single source of truth for display and editing
  const displaySettings = settings;
  
  return (
    <AccordionItem value="cover-layout" className="border rounded-lg overflow-hidden">
      <AccordionTrigger className="px-4 py-3 hover:bg-muted/50" data-testid="accordion-cover-layout">
        <div className="flex items-center gap-3">
          <Layout className="h-5 w-5 text-cyan-400" />
          <span className="font-medium">Cover Page Layout</span>
        </div>
      </AccordionTrigger>
      <AccordionContent className="px-4 pb-4">
        <div className="flex gap-6">
          {/* Live Preview */}
          <div className="flex-shrink-0">
            <Label className="text-sm font-medium mb-2 block">Live Preview</Label>
            <CoverPreview settings={displaySettings} />
          </div>
          
          {/* Controls */}
          <div className="flex-1 space-y-6">
          {/* Logo Upload Section */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Cover Logo</Label>
            <div className="flex items-center gap-3">
              {displaySettings.customLogoPath ? (
                <div className="flex items-center gap-2 px-3 py-2 bg-muted rounded-md">
                  <Image className="h-4 w-4 text-green-500" />
                  <span className="text-sm">Custom logo set</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => clearLogoMutation.mutate()}
                    disabled={clearLogoMutation.isPending}
                    data-testid="button-clear-logo"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <span className="text-sm text-muted-foreground">Using default logo</span>
              )}
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                className="hidden"
                onChange={handleFileSelect}
                data-testid="input-logo-file"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadLogoMutation.isPending}
                data-testid="button-upload-logo"
              >
                <Upload className="h-4 w-4 mr-2" />
                {uploadLogoMutation.isPending ? "Uploading..." : "Upload Logo"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Upload a PNG with transparent or black background (black will be removed automatically)</p>
          </div>
          
          {/* Layout Settings */}
          <div className="grid grid-cols-2 gap-6">
            <div className="space-y-3">
              <Label className="text-sm" data-testid="label-logo-top">Logo Top Position: {displaySettings.logoTopPx}px</Label>
              <Slider
                value={[displaySettings.logoTopPx]}
                onValueChange={([value]) => setSettings(prev => ({ ...prev, logoTopPx: value }))}
                min={20}
                max={300}
                step={10}
                data-testid="slider-logo-top"
              />
            </div>
            
            <div className="space-y-3">
              <Label className="text-sm" data-testid="label-logo-width">Logo Width: {displaySettings.logoMaxWidthPx}px</Label>
              <Slider
                value={[displaySettings.logoMaxWidthPx]}
                onValueChange={([value]) => setSettings(prev => ({ ...prev, logoMaxWidthPx: value }))}
                min={100}
                max={600}
                step={20}
                data-testid="slider-logo-width"
              />
            </div>
            
            <div className="space-y-3">
              <Label className="text-sm" data-testid="label-footer-bottom">Footer Bottom: {displaySettings.footerBottomPx}px</Label>
              <Slider
                value={[displaySettings.footerBottomPx]}
                onValueChange={([value]) => setSettings(prev => ({ ...prev, footerBottomPx: value }))}
                min={20}
                max={100}
                step={5}
                data-testid="slider-footer-bottom"
              />
            </div>
            
            <div className="space-y-3">
              <Label className="text-sm" data-testid="label-footer-gap">Footer Gap: {displaySettings.footerGapPx}px</Label>
              <Slider
                value={[displaySettings.footerGapPx]}
                onValueChange={([value]) => setSettings(prev => ({ ...prev, footerGapPx: value }))}
                min={10}
                max={80}
                step={5}
                data-testid="slider-footer-gap"
              />
            </div>
            
            <div className="space-y-3">
              <Label className="text-sm" data-testid="label-footer-font">Footer Font Size: {displaySettings.footerFontSize}px</Label>
              <Slider
                value={[displaySettings.footerFontSize]}
                onValueChange={([value]) => setSettings(prev => ({ ...prev, footerFontSize: value }))}
                min={8}
                max={16}
                step={1}
                data-testid="slider-footer-font"
              />
            </div>
          </div>
          
          <Button
            onClick={() => saveMutation.mutate(settings)}
            disabled={saveMutation.isPending}
            data-testid="button-save-layout"
          >
            <Save className="h-4 w-4 mr-2" />
            {saveMutation.isPending ? "Saving..." : "Save Layout Settings"}
          </Button>
          </div>
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}

// Live preview component showing cover page layout
function CoverPreview({ settings }: { settings: CoverLayoutSettings }) {
  // Scale factor: PDF is 816x1056, preview is ~200x260
  const scale = 0.24;
  const previewWidth = 200;
  const previewHeight = 260;
  
  // Scale values for preview
  const scaledLogoTop = settings.logoTopPx * scale;
  const scaledLogoWidth = settings.logoMaxWidthPx * scale;
  const scaledFooterBottom = settings.footerBottomPx * scale;
  const scaledFooterGap = settings.footerGapPx * scale;
  const scaledFooterFontSize = Math.max(6, settings.footerFontSize * scale);
  
  return (
    <div 
      className="relative rounded-md overflow-hidden border border-border"
      style={{ 
        width: previewWidth, 
        height: previewHeight,
        background: 'linear-gradient(180deg, rgba(7,11,20,0.3) 0%, rgba(7,11,20,0.1) 40%, rgba(7,11,20,0.1) 60%, rgba(7,11,20,0.4) 100%), linear-gradient(135deg, #0a1628 0%, #1a2f4a 50%, #0f1d32 100%)'
      }}
      data-testid="cover-preview"
    >
      {/* Logo placeholder */}
      <div 
        className="absolute left-1/2 -translate-x-1/2 flex flex-col items-center"
        style={{ top: scaledLogoTop }}
      >
        <div 
          className="bg-gradient-to-b from-cyan-400/30 to-cyan-600/20 rounded flex items-center justify-center border border-cyan-500/30"
          style={{ 
            width: scaledLogoWidth, 
            height: scaledLogoWidth * 0.8,
          }}
        >
          <span className="text-cyan-400/60 text-[8px] font-medium">LOGO</span>
        </div>
        <span className="text-white/60 text-[6px] mt-1 tracking-[2px] uppercase">Tagline</span>
      </div>
      
      {/* Footer placeholder */}
      <div 
        className="absolute left-0 right-0 flex justify-center"
        style={{ 
          bottom: scaledFooterBottom,
          gap: scaledFooterGap,
          fontSize: scaledFooterFontSize
        }}
      >
        <span className="text-white/50">Est. 2005</span>
        <span className="text-cyan-400">Mumbai</span>
        <span className="text-white/50">20 Years</span>
      </div>
    </div>
  );
}

function MilestonesSection({ data, onSave, isPending }: { data?: CompanyProfileContent; onSave: (content: string) => void; isPending: boolean }) {
  const [milestones, setMilestones] = useState<Milestone[]>(() => {
    if (!data?.content) return [];
    try {
      return JSON.parse(data.content);
    } catch {
      return [];
    }
  });

  const addMilestone = () => {
    setMilestones([...milestones, { year: "", title: "", description: "" }]);
  };

  const updateMilestone = (index: number, field: keyof Milestone, value: string) => {
    const updated = [...milestones];
    updated[index][field] = value;
    setMilestones(updated);
  };

  const removeMilestone = (index: number) => {
    setMilestones(milestones.filter((_, i) => i !== index));
  };

  return (
    <AccordionItem value="milestones" className="border rounded-lg px-4">
      <AccordionTrigger className="hover:no-underline">
        <div className="flex items-center gap-3">
          <FileText className="w-5 h-5 text-primary" />
          <span className="font-medium">Company Milestones</span>
          <span className="text-xs text-muted-foreground">({milestones.length} items)</span>
        </div>
      </AccordionTrigger>
      <AccordionContent className="pt-4 space-y-4">
        {milestones.map((m, i) => (
          <Card key={i} className="bg-background/50">
            <CardContent className="pt-4 space-y-3">
              <div className="flex gap-3">
                <div className="w-24">
                  <Label className="text-xs">Year</Label>
                  <Input 
                    value={m.year} 
                    onChange={(e) => updateMilestone(i, "year", e.target.value)}
                    placeholder="2006"
                    data-testid={`milestone-year-${i}`}
                  />
                </div>
                <div className="flex-1">
                  <Label className="text-xs">Title</Label>
                  <Input 
                    value={m.title} 
                    onChange={(e) => updateMilestone(i, "title", e.target.value)}
                    placeholder="Foundation"
                    data-testid={`milestone-title-${i}`}
                  />
                </div>
                <Button size="icon" variant="ghost" onClick={() => removeMilestone(i)} data-testid={`remove-milestone-${i}`}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
              <div>
                <Label className="text-xs">Description</Label>
                <Textarea 
                  value={m.description} 
                  onChange={(e) => updateMilestone(i, "description", e.target.value)}
                  placeholder="Trescent Lifestyles founded..."
                  rows={2}
                  data-testid={`milestone-description-${i}`}
                />
              </div>
            </CardContent>
          </Card>
        ))}
        <div className="flex gap-2">
          <Button variant="outline" onClick={addMilestone} data-testid="add-milestone">
            <Plus className="w-4 h-4 mr-2" /> Add Milestone
          </Button>
          <Button onClick={() => onSave(JSON.stringify(milestones))} disabled={isPending} data-testid="save-milestones">
            <Save className="w-4 h-4 mr-2" /> Save Changes
          </Button>
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}

function ListSection({ sectionKey, label, data, onSave, isPending }: { 
  sectionKey: string; 
  label: string; 
  data?: CompanyProfileContent; 
  onSave: (content: string) => void; 
  isPending: boolean 
}) {
  const [items, setItems] = useState<string[]>(() => {
    if (!data?.content) return [];
    try {
      return JSON.parse(data.content);
    } catch {
      return [];
    }
  });
  const [newItem, setNewItem] = useState("");

  const addItem = () => {
    if (newItem.trim()) {
      setItems([...items, newItem.trim()]);
      setNewItem("");
    }
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const Icon = SECTION_ICONS[sectionKey] || FileText;

  return (
    <AccordionItem value={sectionKey} className="border rounded-lg px-4">
      <AccordionTrigger className="hover:no-underline">
        <div className="flex items-center gap-3">
          <Icon className="w-5 h-5 text-primary" />
          <span className="font-medium">{label}</span>
          <span className="text-xs text-muted-foreground">({items.length} items)</span>
        </div>
      </AccordionTrigger>
      <AccordionContent className="pt-4 space-y-4">
        <div className="flex flex-wrap gap-2">
          {items.map((item, i) => (
            <div key={i} className="flex items-center gap-1 bg-muted px-3 py-1 rounded-full">
              <span className="text-sm">{item}</span>
              <Button size="icon" variant="ghost" className="w-5 h-5" onClick={() => removeItem(i)} data-testid={`remove-${sectionKey}-${i}`}>
                <Trash2 className="w-3 h-3" />
              </Button>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <Input 
            value={newItem} 
            onChange={(e) => setNewItem(e.target.value)}
            placeholder={`Add ${label.toLowerCase()}...`}
            onKeyDown={(e) => e.key === "Enter" && addItem()}
            data-testid={`new-${sectionKey}-input`}
          />
          <Button variant="outline" onClick={addItem} data-testid={`add-${sectionKey}`}>
            <Plus className="w-4 h-4" />
          </Button>
        </div>
        <Button onClick={() => onSave(JSON.stringify(items))} disabled={isPending} data-testid={`save-${sectionKey}`}>
          <Save className="w-4 h-4 mr-2" /> Save Changes
        </Button>
      </AccordionContent>
    </AccordionItem>
  );
}

function PressFeaturesSection({ data, onSave, isPending }: { data?: CompanyProfileContent; onSave: (content: string) => void; isPending: boolean }) {
  const [features, setFeatures] = useState<PressFeature[]>(() => {
    if (!data?.content) return [];
    try {
      return JSON.parse(data.content);
    } catch {
      return [];
    }
  });

  const addFeature = () => {
    setFeatures([...features, { publication: "", description: "" }]);
  };

  const updateFeature = (index: number, field: keyof PressFeature, value: string) => {
    const updated = [...features];
    updated[index][field] = value;
    setFeatures(updated);
  };

  const removeFeature = (index: number) => {
    setFeatures(features.filter((_, i) => i !== index));
  };

  return (
    <AccordionItem value="pressFeatures" className="border rounded-lg px-4">
      <AccordionTrigger className="hover:no-underline">
        <div className="flex items-center gap-3">
          <Newspaper className="w-5 h-5 text-primary" />
          <span className="font-medium">Press Features</span>
          <span className="text-xs text-muted-foreground">({features.length} items)</span>
        </div>
      </AccordionTrigger>
      <AccordionContent className="pt-4 space-y-4">
        {features.map((f, i) => (
          <Card key={i} className="bg-background/50">
            <CardContent className="pt-4 space-y-3">
              <div className="flex gap-3">
                <div className="flex-1">
                  <Label className="text-xs">Publication</Label>
                  <Input 
                    value={f.publication} 
                    onChange={(e) => updateFeature(i, "publication", e.target.value)}
                    placeholder="Robb Report"
                    data-testid={`press-publication-${i}`}
                  />
                </div>
                <Button size="icon" variant="ghost" onClick={() => removeFeature(i)} data-testid={`remove-press-${i}`}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
              <div>
                <Label className="text-xs">Description</Label>
                <Textarea 
                  value={f.description} 
                  onChange={(e) => updateFeature(i, "description", e.target.value)}
                  placeholder="Featured 5 consecutive years..."
                  rows={2}
                  data-testid={`press-description-${i}`}
                />
              </div>
            </CardContent>
          </Card>
        ))}
        <div className="flex gap-2">
          <Button variant="outline" onClick={addFeature} data-testid="add-press-feature">
            <Plus className="w-4 h-4 mr-2" /> Add Press Feature
          </Button>
          <Button onClick={() => onSave(JSON.stringify(features))} disabled={isPending} data-testid="save-press-features">
            <Save className="w-4 h-4 mr-2" /> Save Changes
          </Button>
        </div>
      </AccordionContent>
    </AccordionItem>
  );
}
