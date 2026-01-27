import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, X, Image as ImageIcon, FileText, Sparkles, Check, Wand2, Loader2, Grid3X3, Search } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface ProductCreationWizardProps {
  availableImages: string[];
  onSubmit: (data: any) => void;
  onCancel: () => void;
  isSubmitting: boolean;
  productCategories: string[];
}

interface FinishData {
  name: string;
  closeUpImages: string[];
  lifestyleImages: string[];
}

export default function ProductCreationWizard({
  availableImages,
  onSubmit,
  onCancel,
  isSubmitting,
  productCategories,
}: ProductCreationWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [hasMultipleFinishes, setHasMultipleFinishes] = useState<boolean | null>(null);
  const [finishes, setFinishes] = useState<FinishData[]>([{ name: "", closeUpImages: [], lifestyleImages: [] }]);
  const [singleCloseUpImages, setSingleCloseUpImages] = useState<string[]>([]);
  const [singleLifestyleImages, setSingleLifestyleImages] = useState<string[]>([]);
  
  // AI extraction state
  const [isExtracting, setIsExtracting] = useState(false);
  
  // Image browser modal state
  const [imageBrowserOpen, setImageBrowserOpen] = useState(false);
  const [imageBrowserMode, setImageBrowserMode] = useState<{ type: "closeUp" | "lifestyle"; finishIndex?: number }>({ type: "closeUp" });
  const [imageSearchTerm, setImageSearchTerm] = useState("");
  
  const { toast } = useToast();
  
  const [productData, setProductData] = useState({
    name: "",
    brand: "",
    category: "",
    description: "",
    manufacturerUrl: "",
    specSheetUrl: "",
    tags: [] as string[],
  });
  const [tagInput, setTagInput] = useState("");

  const handleAddFinish = () => {
    if (finishes.length < 10) {
      setFinishes([...finishes, { name: "", closeUpImages: [], lifestyleImages: [] }]);
    }
  };

  const handleRemoveFinish = (index: number) => {
    if (finishes.length > 1) {
      setFinishes(finishes.filter((_, i) => i !== index));
    }
  };

  const handleFinishChange = (index: number, field: keyof FinishData, value: any) => {
    const updated = [...finishes];
    updated[index] = { ...updated[index], [field]: value };
    setFinishes(updated);
  };

  const toggleImageForFinish = (finishIndex: number, image: string, type: "closeUp" | "lifestyle") => {
    const finish = finishes[finishIndex];
    const field = type === "closeUp" ? "closeUpImages" : "lifestyleImages";
    const current = finish[field];
    const maxImages = 2;
    
    if (current.includes(image)) {
      handleFinishChange(finishIndex, field, current.filter(img => img !== image));
    } else if (current.length < maxImages) {
      handleFinishChange(finishIndex, field, [...current, image]);
    }
  };

  const toggleSingleImage = (image: string, type: "closeUp" | "lifestyle") => {
    if (type === "closeUp") {
      if (singleCloseUpImages.includes(image)) {
        setSingleCloseUpImages(singleCloseUpImages.filter(img => img !== image));
      } else if (singleCloseUpImages.length < 2) {
        setSingleCloseUpImages([...singleCloseUpImages, image]);
      }
    } else {
      if (singleLifestyleImages.includes(image)) {
        setSingleLifestyleImages(singleLifestyleImages.filter(img => img !== image));
      } else if (singleLifestyleImages.length < 2) {
        setSingleLifestyleImages([...singleLifestyleImages, image]);
      }
    }
  };

  const handleAddTag = () => {
    if (tagInput.trim() && !productData.tags.includes(tagInput.trim())) {
      setProductData({ ...productData, tags: [...productData.tags, tagInput.trim()] });
      setTagInput("");
    }
  };

  // AI Extract from URL
  const handleAIExtract = async () => {
    const url = productData.specSheetUrl;
    if (!url) {
      toast({ title: "Enter a product URL first", variant: "destructive" });
      return;
    }
    
    setIsExtracting(true);
    try {
      const response = await apiRequest("POST", "/api/scrape-product", { url });
      const data = await response.json();
      
      if (data.description || data.tags) {
        setProductData(prev => ({
          ...prev,
          description: data.description || prev.description,
          tags: data.tags?.length ? Array.from(new Set([...prev.tags, ...data.tags])) : prev.tags,
          name: data.name || prev.name,
        }));
        toast({ title: "Product info extracted successfully!" });
      } else {
        toast({ title: "Couldn't extract info from this page", variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Failed to extract product info", variant: "destructive" });
    } finally {
      setIsExtracting(false);
    }
  };

  // Background removal for an image
  const [removingBgFor, setRemovingBgFor] = useState<string | null>(null);
  
  const handleRemoveBackground = async (imageName: string) => {
    setRemovingBgFor(imageName);
    try {
      const response = await apiRequest("POST", "/api/remove-background", {
        imagePath: `/attached_assets/products/${imageName}`
      });
      const data = await response.json();
      
      if (data.success) {
        toast({ title: "Background removed! Image updated." });
        // The image should now be updated in the library
      } else {
        toast({ title: data.error || "Failed to remove background", variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Background removal failed", variant: "destructive" });
    } finally {
      setRemovingBgFor(null);
    }
  };

  // Open image browser modal
  const openImageBrowser = (type: "closeUp" | "lifestyle", finishIndex?: number) => {
    setImageBrowserMode({ type, finishIndex });
    setImageSearchTerm("");
    setImageBrowserOpen(true);
  };

  // Filter images by search term
  const filteredImages = availableImages.filter(img => 
    img.toLowerCase().includes(imageSearchTerm.toLowerCase())
  );

  // Get currently selected images for the browser
  const getSelectedImagesForBrowser = () => {
    if (hasMultipleFinishes && imageBrowserMode.finishIndex !== undefined) {
      const finish = finishes[imageBrowserMode.finishIndex];
      return imageBrowserMode.type === "closeUp" ? finish.closeUpImages : finish.lifestyleImages;
    }
    return imageBrowserMode.type === "closeUp" ? singleCloseUpImages : singleLifestyleImages;
  };

  // Toggle image in browser
  const toggleImageInBrowser = (image: string) => {
    if (hasMultipleFinishes && imageBrowserMode.finishIndex !== undefined) {
      toggleImageForFinish(imageBrowserMode.finishIndex, image, imageBrowserMode.type);
    } else {
      toggleSingleImage(image, imageBrowserMode.type);
    }
  };

  const handleSubmit = () => {
    const formattedData = {
      ...productData,
      imageType: "close-up",
      hasVariants: hasMultipleFinishes === true,
      featured: false,
      orientation: "square",
      aspectRatio: "1.0",
      images: hasMultipleFinishes 
        ? finishes[0]?.closeUpImages.map(img => `/attached_assets/products/${img}`) || []
        : singleCloseUpImages.map(img => `/attached_assets/products/${img}`),
      lifestyleImages: hasMultipleFinishes
        ? finishes[0]?.lifestyleImages.map(img => `/attached_assets/products/${img}`) || []
        : singleLifestyleImages.map(img => `/attached_assets/products/${img}`),
      variants: hasMultipleFinishes
        ? finishes.map((f, i) => ({
            finishName: f.name || `Finish ${i + 1}`,
            images: f.closeUpImages.map(img => `/attached_assets/products/${img}`),
            isDefault: i === 0,
          }))
        : [],
    };
    onSubmit(formattedData);
  };

  const canProceedToStep2 = hasMultipleFinishes !== null;
  const canProceedToStep3 = hasMultipleFinishes 
    ? finishes.some(f => f.closeUpImages.length > 0)
    : singleCloseUpImages.length > 0;
  const canSubmit = productData.name && productData.brand && productData.category && productData.description;

  return (
    <div className="space-y-6">
      {/* Progress Steps */}
      <div className="flex items-center justify-center gap-2 mb-6">
        {[1, 2, 3].map((s) => (
          <div key={s} className="flex items-center">
            <div 
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                step >= s 
                  ? "bg-primary text-white" 
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {step > s ? <Check className="w-4 h-4" /> : s}
            </div>
            {s < 3 && <div className={`w-12 h-0.5 mx-2 ${step > s ? "bg-primary" : "bg-muted"}`} />}
          </div>
        ))}
      </div>

      {/* Step 1: Product Type */}
      {step === 1 && (
        <div className="space-y-6">
          <div className="text-center mb-6">
            <h3 className="text-xl font-light mb-2">Does this product have multiple finishes?</h3>
            <p className="text-sm text-muted-foreground">
              Products like keypads often come in different colors (e.g., Black, White, Soft Copper)
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Card 
              className={`cursor-pointer transition-all hover-elevate ${
                hasMultipleFinishes === true ? "border-primary ring-2 ring-primary/20" : "border-border/40 hover:border-border"
              }`}
              onClick={() => setHasMultipleFinishes(true)}
              data-testid="card-multiple-finishes"
            >
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 rounded-full bg-primary/10 mx-auto mb-3 flex items-center justify-center">
                  <Sparkles className="w-6 h-6 text-primary" />
                </div>
                <h4 className="font-medium mb-1">Yes, Multiple Finishes</h4>
                <p className="text-sm text-muted-foreground">
                  I'll set up different color/finish options
                </p>
              </CardContent>
            </Card>

            <Card 
              className={`cursor-pointer transition-all hover-elevate ${
                hasMultipleFinishes === false ? "border-primary ring-2 ring-primary/20" : "border-border/40 hover:border-border"
              }`}
              onClick={() => setHasMultipleFinishes(false)}
              data-testid="card-single-finish"
            >
              <CardContent className="p-6 text-center">
                <div className="w-12 h-12 rounded-full bg-muted mx-auto mb-3 flex items-center justify-center">
                  <ImageIcon className="w-6 h-6 text-muted-foreground" />
                </div>
                <h4 className="font-medium mb-1">No, Single Version</h4>
                <p className="text-sm text-muted-foreground">
                  This product comes in one style only
                </p>
              </CardContent>
            </Card>
          </div>

          {/* PDF Extraction Section - Collapsible */}
          <Card className="border-dashed border-border/40 bg-muted/10">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <FileText className="w-5 h-5 text-muted-foreground" />
                <div className="flex-1">
                  <p className="text-sm font-medium">Need to extract images from a PDF?</p>
                  <p className="text-xs text-muted-foreground">
                    Switch to Classic mode for PDF brochure extraction with AI analysis
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end pt-4">
            <Button onClick={() => setStep(2)} disabled={!canProceedToStep2} data-testid="button-next-step1">
              Continue
            </Button>
          </div>
        </div>
      )}

      {/* Step 2: Image Selection */}
      {step === 2 && (
        <div className="space-y-6">
          <div className="text-center mb-4">
            <h3 className="text-xl font-light mb-2">Select Product Images</h3>
            <p className="text-sm text-muted-foreground">
              Choose up to 2 close-up views and optionally 2 lifestyle images
            </p>
          </div>

          {hasMultipleFinishes ? (
            /* Multiple Finishes - Show finish cards */
            <div className="space-y-4">
              {finishes.map((finish, index) => (
                <Card key={index} className="border-border/40">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Input
                          value={finish.name}
                          onChange={(e) => handleFinishChange(index, "name", e.target.value)}
                          placeholder={`Finish ${index + 1} name (e.g., Black)`}
                          className="w-48"
                          data-testid={`input-finish-name-${index}`}
                        />
                        {index === 0 && <Badge variant="secondary">Default</Badge>}
                      </div>
                      {finishes.length > 1 && (
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          onClick={() => handleRemoveFinish(index)}
                          data-testid={`button-remove-finish-${index}`}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Close-up Images */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <Label className="text-sm">Close-up Images ({finish.closeUpImages.length}/2)</Label>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openImageBrowser("closeUp", index)}
                          data-testid={`button-browse-closeup-${index}`}
                        >
                          <Grid3X3 className="w-4 h-4 mr-2" />
                          Browse Library
                        </Button>
                      </div>
                      {finish.closeUpImages.length > 0 ? (
                        <div className="flex gap-3">
                          {finish.closeUpImages.map((image) => (
                            <div key={image} className="relative group">
                              <div className="w-24 h-24 rounded-lg overflow-hidden border-2 border-primary">
                                <img
                                  src={`/attached_assets/products/${image}`}
                                  alt={image}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <Button
                                size="icon"
                                variant="destructive"
                                onClick={() => toggleImageForFinish(index, image, "closeUp")}
                                className="absolute -top-3 -right-3 rounded-full opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                                data-testid={`button-remove-closeup-${index}-${image}`}
                              >
                                <X className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                className="absolute bottom-1 left-1 right-1 text-xs opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                                onClick={() => handleRemoveBackground(image)}
                                disabled={removingBgFor === image}
                                data-testid={`button-removebg-${index}-${image}`}
                              >
                                {removingBgFor === image ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Wand2 className="w-3 h-3 mr-1" />}
                                Remove BG
                              </Button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="h-24 rounded-lg border-2 border-dashed border-border/40 flex items-center justify-center text-muted-foreground text-sm">
                          No images selected
                        </div>
                      )}
                    </div>

                    {/* Lifestyle Images */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <Label className="text-sm">Lifestyle Images ({finish.lifestyleImages.length}/2) - Optional</Label>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openImageBrowser("lifestyle", index)}
                          data-testid={`button-browse-lifestyle-${index}`}
                        >
                          <Grid3X3 className="w-4 h-4 mr-2" />
                          Browse Library
                        </Button>
                      </div>
                      {finish.lifestyleImages.length > 0 ? (
                        <div className="flex gap-3">
                          {finish.lifestyleImages.map((image) => (
                            <div key={image} className="relative group">
                              <div className="w-24 h-24 rounded-lg overflow-hidden border-2 border-cyan-500">
                                <img
                                  src={`/attached_assets/products/${image}`}
                                  alt={image}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <Button
                                size="icon"
                                variant="destructive"
                                onClick={() => toggleImageForFinish(index, image, "lifestyle")}
                                className="absolute -top-3 -right-3 rounded-full opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                                data-testid={`button-remove-lifestyle-${index}-${image}`}
                              >
                                <X className="w-4 h-4" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="h-24 rounded-lg border-2 border-dashed border-border/40 flex items-center justify-center text-muted-foreground text-sm">
                          No images selected
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}

              <Button variant="outline" onClick={handleAddFinish} className="w-full" data-testid="button-add-finish">
                <Plus className="w-4 h-4 mr-2" />
                Add Another Finish
              </Button>
            </div>
          ) : (
            /* Single Finish - Simple image selection with modal browser */
            <div className="space-y-6">
              <Card className="border-border/40">
                <CardContent className="p-4 space-y-4">
                  {/* Close-up Images */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <Label className="text-base">Close-up Images ({singleCloseUpImages.length}/2) *</Label>
                        <p className="text-xs text-muted-foreground mt-1">Product shots on clean backgrounds</p>
                      </div>
                      <Button
                        variant="outline"
                        onClick={() => openImageBrowser("closeUp")}
                        data-testid="button-browse-closeup-single"
                      >
                        <Grid3X3 className="w-4 h-4 mr-2" />
                        Browse Library ({availableImages.length})
                      </Button>
                    </div>
                    {singleCloseUpImages.length > 0 ? (
                      <div className="flex gap-4">
                        {singleCloseUpImages.map((image) => (
                          <div key={image} className="relative group">
                            <div className="w-32 h-32 rounded-lg overflow-hidden border-2 border-primary">
                              <img
                                src={`/attached_assets/products/${image}`}
                                alt={image}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <Button
                              size="icon"
                              variant="destructive"
                              onClick={() => toggleSingleImage(image, "closeUp")}
                              className="absolute -top-3 -right-3 rounded-full opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                              data-testid={`button-remove-single-closeup-${image}`}
                            >
                              <X className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              className="absolute bottom-1 left-1 right-1 text-xs opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                              onClick={() => handleRemoveBackground(image)}
                              disabled={removingBgFor === image}
                              data-testid={`button-removebg-single-${image}`}
                            >
                              {removingBgFor === image ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <Wand2 className="w-3 h-3 mr-1" />}
                              Remove BG
                            </Button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="h-32 rounded-lg border-2 border-dashed border-border/40 flex items-center justify-center text-muted-foreground">
                        Click "Browse Library" to select images
                      </div>
                    )}
                  </div>

                  {/* Lifestyle Images */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <Label className="text-base">Lifestyle Images ({singleLifestyleImages.length}/2)</Label>
                        <p className="text-xs text-muted-foreground mt-1">Optional - product in real-world settings</p>
                      </div>
                      <Button
                        variant="outline"
                        onClick={() => openImageBrowser("lifestyle")}
                        data-testid="button-browse-lifestyle-single"
                      >
                        <Grid3X3 className="w-4 h-4 mr-2" />
                        Browse Library
                      </Button>
                    </div>
                    {singleLifestyleImages.length > 0 ? (
                      <div className="flex gap-4">
                        {singleLifestyleImages.map((image) => (
                          <div key={image} className="relative group">
                            <div className="w-32 h-32 rounded-lg overflow-hidden border-2 border-cyan-500">
                              <img
                                src={`/attached_assets/products/${image}`}
                                alt={image}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <Button
                              size="icon"
                              variant="destructive"
                              onClick={() => toggleSingleImage(image, "lifestyle")}
                              className="absolute -top-3 -right-3 rounded-full opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                              data-testid={`button-remove-single-lifestyle-${image}`}
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="h-32 rounded-lg border-2 border-dashed border-border/40 flex items-center justify-center text-muted-foreground">
                        Click "Browse Library" to select images (optional)
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          <div className="flex justify-between pt-4">
            <Button variant="outline" onClick={() => setStep(1)} data-testid="button-back-step2">
              Back
            </Button>
            <Button onClick={() => setStep(3)} disabled={!canProceedToStep3} data-testid="button-next-step2">
              Continue
            </Button>
          </div>
        </div>
      )}

      {/* Step 3: Product Details */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="text-center mb-4">
            <h3 className="text-xl font-light mb-2">Product Details</h3>
            <p className="text-sm text-muted-foreground">
              Fill in the product information
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Product Name *</Label>
              <Input
                value={productData.name}
                onChange={(e) => setProductData({ ...productData, name: e.target.value })}
                placeholder="e.g., Seetouch Keypad"
                data-testid="input-wizard-name"
              />
            </div>
            <div>
              <Label>Brand *</Label>
              <Input
                value={productData.brand}
                onChange={(e) => setProductData({ ...productData, brand: e.target.value })}
                placeholder="e.g., Lutron"
                data-testid="input-wizard-brand"
              />
            </div>
          </div>

          <div>
            <Label>Category *</Label>
            <Select 
              value={productData.category} 
              onValueChange={(value) => setProductData({ ...productData, category: value })}
            >
              <SelectTrigger data-testid="select-wizard-category">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {productCategories.map((cat) => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label>Description *</Label>
            <Textarea
              value={productData.description}
              onChange={(e) => setProductData({ ...productData, description: e.target.value })}
              placeholder="Brief description of the product..."
              rows={3}
              data-testid="textarea-wizard-description"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Brand Website</Label>
              <Input
                value={productData.manufacturerUrl}
                onChange={(e) => setProductData({ ...productData, manufacturerUrl: e.target.value })}
                placeholder="https://www.lutron.com"
                data-testid="input-wizard-manufacturer"
              />
            </div>
            <div>
              <Label>Product Link</Label>
              <div className="flex gap-2">
                <Input
                  value={productData.specSheetUrl}
                  onChange={(e) => setProductData({ ...productData, specSheetUrl: e.target.value })}
                  placeholder="https://..."
                  className="flex-1"
                  data-testid="input-wizard-spec"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleAIExtract}
                  disabled={isExtracting || !productData.specSheetUrl}
                  className="shrink-0"
                  data-testid="button-ai-extract"
                >
                  {isExtracting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Wand2 className="w-4 h-4" />
                  )}
                  <span className="ml-2 hidden sm:inline">AI Extract</span>
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Enter URL and click AI Extract to auto-fill description & tags
              </p>
            </div>
          </div>

          <div>
            <Label>Tags (optional)</Label>
            <div className="flex gap-2 mb-2">
              <Input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddTag())}
                placeholder="Add tags..."
                data-testid="input-wizard-tags"
              />
              <Button type="button" onClick={handleAddTag} variant="outline" size="icon" data-testid="button-add-tag">
                <Plus className="w-4 h-4" />
              </Button>
            </div>
            {productData.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {productData.tags.map((tag) => (
                  <Badge key={tag} variant="outline">
                    {tag}
                    <button 
                      onClick={() => setProductData({ 
                        ...productData, 
                        tags: productData.tags.filter(t => t !== tag) 
                      })}
                      className="ml-1"
                      data-testid={`button-remove-tag-${tag}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-between pt-4">
            <Button variant="outline" onClick={() => setStep(2)} data-testid="button-back-step3">
              Back
            </Button>
            <Button 
              onClick={handleSubmit} 
              disabled={!canSubmit || isSubmitting}
              data-testid="button-create-product"
            >
              {isSubmitting ? "Creating..." : "Create Product"}
            </Button>
          </div>
        </div>
      )}

      {/* Image Browser Modal */}
      <Dialog open={imageBrowserOpen} onOpenChange={setImageBrowserOpen}>
        <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Grid3X3 className="w-5 h-5" />
              Select {imageBrowserMode.type === "closeUp" ? "Close-up" : "Lifestyle"} Images
              {imageBrowserMode.finishIndex !== undefined && ` for ${finishes[imageBrowserMode.finishIndex]?.name || `Finish ${imageBrowserMode.finishIndex + 1}`}`}
            </DialogTitle>
          </DialogHeader>
          
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={imageSearchTerm}
              onChange={(e) => setImageSearchTerm(e.target.value)}
              placeholder="Search images by filename..."
              className="pl-10"
              data-testid="input-image-search"
            />
          </div>

          {/* Selected count */}
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>{filteredImages.length} images in library</span>
            <span className={getSelectedImagesForBrowser().length >= 2 ? "text-primary font-medium" : ""}>
              {getSelectedImagesForBrowser().length}/2 selected
            </span>
          </div>

          {/* Image Grid */}
          <ScrollArea className="flex-1 -mx-6 px-6">
            <div className="grid grid-cols-5 gap-3 pb-4">
              {filteredImages.map((image) => {
                const selectedImages = getSelectedImagesForBrowser();
                const isSelected = selectedImages.includes(image);
                const isDisabled = !isSelected && selectedImages.length >= 2;
                
                return (
                  <button
                    key={image}
                    onClick={() => toggleImageInBrowser(image)}
                    disabled={isDisabled}
                    className={`group relative aspect-square rounded-lg overflow-hidden border-2 transition-all ${
                      isSelected 
                        ? imageBrowserMode.type === "closeUp" 
                          ? "border-primary ring-2 ring-primary/20" 
                          : "border-cyan-500 ring-2 ring-cyan-500/20"
                        : isDisabled 
                          ? "border-border/20 opacity-50 cursor-not-allowed" 
                          : "border-border/40 hover:border-border hover-elevate"
                    }`}
                    data-testid={`button-modal-image-${image}`}
                  >
                    <img
                      src={`/attached_assets/products/${image}`}
                      alt={image}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                    {isSelected && (
                      <div className={`absolute inset-0 ${
                        imageBrowserMode.type === "closeUp" ? "bg-primary/20" : "bg-cyan-500/20"
                      } flex items-center justify-center`}>
                        <div className={`w-8 h-8 rounded-full ${
                          imageBrowserMode.type === "closeUp" ? "bg-primary" : "bg-cyan-500"
                        } flex items-center justify-center`}>
                          <Check className="w-5 h-5 text-white" />
                        </div>
                      </div>
                    )}
                    {/* Image name on hover */}
                    <div className="absolute bottom-0 left-0 right-0 bg-black/70 text-white text-xs p-1.5 truncate opacity-0 group-hover:opacity-100 transition-opacity">
                      {image}
                    </div>
                    {/* Remove BG button for close-ups */}
                    {imageBrowserMode.type === "closeUp" && isSelected && (
                      <Button
                        size="icon"
                        variant="secondary"
                        className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveBackground(image);
                        }}
                        disabled={removingBgFor === image}
                        data-testid={`button-modal-removebg-${image}`}
                      >
                        {removingBgFor === image ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                      </Button>
                    )}
                  </button>
                );
              })}
            </div>
          </ScrollArea>

          {/* Done button */}
          <div className="flex justify-end pt-2 border-t">
            <Button onClick={() => setImageBrowserOpen(false)} data-testid="button-done-browsing">
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
