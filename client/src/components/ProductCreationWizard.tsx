import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, X, Image as ImageIcon, FileText, Sparkles, Check } from "lucide-react";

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
            /* Multiple Finishes - Show finish tabs */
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
                      <Label className="text-sm mb-2 block">
                        Close-up Images ({finish.closeUpImages.length}/2)
                      </Label>
                      <div className="grid grid-cols-6 gap-2 max-h-32 overflow-y-auto">
                        {availableImages.map((image) => {
                          const isSelected = finish.closeUpImages.includes(image);
                          return (
                            <button
                              key={image}
                              onClick={() => toggleImageForFinish(index, image, "closeUp")}
                              className={`aspect-square rounded-lg overflow-hidden border-2 transition-all hover-elevate ${
                                isSelected ? "border-primary ring-2 ring-primary/20" : "border-border/40"
                              }`}
                              disabled={!isSelected && finish.closeUpImages.length >= 2}
                              data-testid={`button-closeup-${index}-${image}`}
                            >
                              <img
                                src={`/attached_assets/products/${image}`}
                                alt={image}
                                className="w-full h-full object-cover"
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Lifestyle Images */}
                    <div>
                      <Label className="text-sm mb-2 block">
                        Lifestyle Images ({finish.lifestyleImages.length}/2) - Optional
                      </Label>
                      <div className="grid grid-cols-6 gap-2 max-h-32 overflow-y-auto">
                        {availableImages.map((image) => {
                          const isSelected = finish.lifestyleImages.includes(image);
                          return (
                            <button
                              key={image}
                              onClick={() => toggleImageForFinish(index, image, "lifestyle")}
                              className={`aspect-square rounded-lg overflow-hidden border-2 transition-all hover-elevate ${
                                isSelected ? "border-cyan-500 ring-2 ring-cyan-500/20" : "border-border/40"
                              }`}
                              disabled={!isSelected && finish.lifestyleImages.length >= 2}
                              data-testid={`button-lifestyle-${index}-${image}`}
                            >
                              <img
                                src={`/attached_assets/products/${image}`}
                                alt={image}
                                className="w-full h-full object-cover"
                              />
                            </button>
                          );
                        })}
                      </div>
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
            /* Single Finish - Simple image selection */
            <div className="space-y-6">
              <div>
                <Label className="text-base mb-3 block">
                  Close-up Images ({singleCloseUpImages.length}/2) *
                </Label>
                <div className="grid grid-cols-5 gap-3 max-h-48 overflow-y-auto p-1">
                  {availableImages.map((image) => {
                    const isSelected = singleCloseUpImages.includes(image);
                    return (
                      <button
                        key={image}
                        onClick={() => toggleSingleImage(image, "closeUp")}
                        className={`aspect-square rounded-lg overflow-hidden border-2 transition-all hover-elevate ${
                          isSelected ? "border-primary ring-2 ring-primary/20" : "border-border/40"
                        }`}
                        disabled={!isSelected && singleCloseUpImages.length >= 2}
                        data-testid={`button-single-closeup-${image}`}
                      >
                        <img
                          src={`/attached_assets/products/${image}`}
                          alt={image}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <Label className="text-base mb-3 block">
                  Lifestyle Images ({singleLifestyleImages.length}/2) - Optional
                </Label>
                <p className="text-xs text-muted-foreground mb-2">
                  These show the product in real-world settings
                </p>
                <div className="grid grid-cols-5 gap-3 max-h-48 overflow-y-auto p-1">
                  {availableImages.map((image) => {
                    const isSelected = singleLifestyleImages.includes(image);
                    return (
                      <button
                        key={image}
                        onClick={() => toggleSingleImage(image, "lifestyle")}
                        className={`aspect-square rounded-lg overflow-hidden border-2 transition-all hover-elevate ${
                          isSelected ? "border-cyan-500 ring-2 ring-cyan-500/20" : "border-border/40"
                        }`}
                        disabled={!isSelected && singleLifestyleImages.length >= 2}
                        data-testid={`button-single-lifestyle-${image}`}
                      >
                        <img
                          src={`/attached_assets/products/${image}`}
                          alt={image}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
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
              <Input
                value={productData.specSheetUrl}
                onChange={(e) => setProductData({ ...productData, specSheetUrl: e.target.value })}
                placeholder="https://..."
                data-testid="input-wizard-spec"
              />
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
              <Button type="button" onClick={handleAddTag} variant="outline" size="icon">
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
    </div>
  );
}
