import { useState } from "react";
import GlassNavbar from "@/components/GlassNavbar";
import Footer from "@/components/Footer";
import AmbientBackground from "@/components/AmbientBackground";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Search, Plus, Trash2, Save, Share2, Sparkles, X, Download, Building2, Home } from "lucide-react";

// Sample product data for mockup
const productCategories = [
  "All Products",
  "Control Panels",
  "Audio Systems",
  "Video & Displays",
  "Outdoor Solutions",
  "Lighting Control",
  "Shading",
];

const sampleProducts = [
  {
    id: 1,
    name: "Basalte Deseo Metal Keypad",
    brand: "Basalte",
    category: "Control Panels",
    image: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80",
    description: "Premium metal touch panel with capacitive controls",
    tags: ["Metal", "Touch", "Luxury"],
  },
  {
    id: 2,
    name: "Lutron Palladiom Keypad",
    brand: "Lutron",
    category: "Control Panels",
    image: "https://images.unsplash.com/photo-1558002038-1055907df827?w=400&q=80",
    description: "Architectural keypad with satin metal finish",
    tags: ["Lighting", "Metal", "Control"],
  },
  {
    id: 3,
    name: "Steinway Lyngdorf Model LS",
    brand: "Steinway Lyngdorf",
    category: "Audio Systems",
    image: "https://images.unsplash.com/photo-1545128485-c400e7702796?w=400&q=80",
    description: "Reference-grade speaker system with RoomPerfect™",
    tags: ["Audio", "Premium", "THX"],
  },
  {
    id: 4,
    name: "C SEED N1 Outdoor Display",
    brand: "C SEED",
    category: "Video & Displays",
    image: "https://images.unsplash.com/photo-1593784991095-a205069470b6?w=400&q=80",
    description: "201-inch retractable outdoor television",
    tags: ["Outdoor", "Display", "Luxury"],
  },
  {
    id: 5,
    name: "Sonos Architectural Speakers",
    brand: "Sonos",
    category: "Audio Systems",
    image: "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=400&q=80",
    description: "In-ceiling speakers for invisible audio",
    tags: ["Audio", "Architectural", "Multi-Room"],
  },
  {
    id: 6,
    name: "Outdoor Weatherproof Speakers",
    brand: "Premium Audio",
    category: "Outdoor Solutions",
    image: "https://images.unsplash.com/photo-1545127398-14699f92334b?w=400&q=80",
    description: "Weather-resistant outdoor audio solution",
    tags: ["Outdoor", "Weatherproof", "Audio"],
  },
  {
    id: 7,
    name: "Crestron Touch Panel",
    brand: "Crestron",
    category: "Control Panels",
    image: "https://images.unsplash.com/photo-1551808525-51a94da548ce?w=400&q=80",
    description: "10-inch touchscreen control interface",
    tags: ["Touch", "Control", "Smart Home"],
  },
  {
    id: 8,
    name: "Motorized Shading System",
    brand: "Lutron",
    category: "Shading",
    image: "https://images.unsplash.com/photo-1600607687644-c7171b42498b?w=400&q=80",
    description: "Automated window treatments with scenes",
    tags: ["Shading", "Motorized", "Energy"],
  },
];

export default function Moodboard() {
  const [selectedCategory, setSelectedCategory] = useState("All Products");
  const [searchQuery, setSearchQuery] = useState("");
  const [moodboardItems, setMoodboardItems] = useState<typeof sampleProducts>([]);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [userEmail, setUserEmail] = useState("");
  const [userName, setUserName] = useState("");
  const [userType, setUserType] = useState<"designer" | "homeowner" | "">("");

  const filteredProducts = sampleProducts.filter((product) => {
    const matchesCategory = selectedCategory === "All Products" || product.category === selectedCategory;
    const matchesSearch = searchQuery === "" || 
      product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      product.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const addToMoodboard = (product: typeof sampleProducts[0]) => {
    if (!moodboardItems.find(item => item.id === product.id)) {
      setMoodboardItems([...moodboardItems, product]);
    }
  };

  const removeFromMoodboard = (productId: number) => {
    setMoodboardItems(moodboardItems.filter(item => item.id !== productId));
  };

  const handleSave = () => {
    setShowSaveDialog(true);
  };

  return (
    <div className="min-h-screen relative">
      <AmbientBackground />
      <div className="relative z-10">
        <GlassNavbar />

        {/* Hero Section */}
        <section className="pt-32 pb-12 px-6">
          <div className="max-w-7xl mx-auto text-center">
            <Badge variant="outline" className="mb-4 border-primary/30 text-primary" data-testid="badge-moodboard">
              <Sparkles className="w-3 h-3 mr-1" />
              AI-Powered Design Tool
            </Badge>
            <h1 className="text-5xl md:text-6xl font-light mb-6 text-foreground leading-[1.1] tracking-tight">
              Create Your <span className="bg-gradient-to-r from-primary via-cyan-300 to-primary bg-clip-text text-transparent">Smart Home Vision</span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground max-w-3xl mx-auto font-light leading-relaxed mb-8">
              Explore premium smart home products and curate your personalized moodboard. Save and share your vision with architects and designers.
            </p>

            {/* AI Search */}
            <div className="max-w-2xl mx-auto mb-8">
              <div className="glass-premium rounded-2xl p-4 border border-primary/20">
                <div className="flex gap-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <Input
                      placeholder='Try "metal keypads" or "outdoor speakers" or "luxury audio"'
                      className="pl-12 pr-12 bg-background/50 border-border/50 h-12 text-base"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      data-testid="input-product-search"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery("")}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Moodboard Section */}
        {moodboardItems.length > 0 && (
          <section className="pb-12 px-6">
            <div className="max-w-7xl mx-auto">
              <div className="glass-heavy rounded-3xl p-8 border border-primary/30">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-2xl font-light text-foreground mb-2">Your Moodboard</h2>
                    <p className="text-sm text-muted-foreground">{moodboardItems.length} items selected</p>
                  </div>
                  <div className="flex gap-3">
                    <Button variant="outline" onClick={() => setMoodboardItems([])} data-testid="button-clear-board">
                      <Trash2 className="w-4 h-4 mr-2" />
                      Clear All
                    </Button>
                    <Button onClick={handleSave} data-testid="button-save-board">
                      <Save className="w-4 h-4 mr-2" />
                      Save & Share
                    </Button>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {moodboardItems.map((item) => (
                    <div key={item.id} className="relative group">
                      <Card className="overflow-hidden border-primary/20 hover-elevate transition-all">
                        <CardContent className="p-0">
                          <div className="relative h-40">
                            <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                            <button
                              onClick={() => removeFromMoodboard(item.id)}
                              className="absolute top-2 right-2 w-8 h-8 rounded-full bg-destructive/90 backdrop-blur-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                              data-testid={`button-remove-${item.id}`}
                            >
                              <X className="w-4 h-4 text-white" />
                            </button>
                          </div>
                          <div className="p-3">
                            <p className="text-sm font-light text-foreground line-clamp-1">{item.name}</p>
                            <Badge variant="outline" className="text-xs mt-1 border-primary/20">{item.brand}</Badge>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Category Filters */}
        <section className="pb-8 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-wrap gap-3 justify-center">
              {productCategories.map((category) => (
                <Button
                  key={category}
                  variant={selectedCategory === category ? "default" : "outline"}
                  onClick={() => setSelectedCategory(category)}
                  className="rounded-full"
                  data-testid={`button-category-${category.toLowerCase().replace(/\s+/g, "-")}`}
                >
                  {category}
                </Button>
              ))}
            </div>
          </div>
        </section>

        {/* Product Gallery */}
        <section className="pb-20 px-6">
          <div className="max-w-7xl mx-auto">
            <div className="mb-8">
              <h2 className="text-3xl font-light text-foreground mb-2">Product Gallery</h2>
              <p className="text-muted-foreground">Click the + icon to add products to your moodboard</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {filteredProducts.map((product) => (
                <Card key={product.id} className="overflow-hidden border-border/40 hover-elevate transition-all group" data-testid={`card-product-${product.id}`}>
                  <CardContent className="p-0">
                    <div className="relative h-48 overflow-hidden">
                      <img 
                        src={product.image} 
                        alt={product.name} 
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" 
                      />
                      <div className="absolute top-3 right-3">
                        <Badge className="bg-primary/90 backdrop-blur-sm border-primary/30">
                          {product.brand}
                        </Badge>
                      </div>
                      <button
                        onClick={() => addToMoodboard(product)}
                        className="absolute inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        data-testid={`button-add-${product.id}`}
                      >
                        <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center glow-primary">
                          <Plus className="w-8 h-8 text-white" />
                        </div>
                      </button>
                    </div>
                    <div className="p-4">
                      <h3 className="text-base font-light mb-1 text-foreground">{product.name}</h3>
                      <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{product.description}</p>
                      <div className="flex flex-wrap gap-1">
                        {product.tags.map((tag) => (
                          <Badge key={tag} variant="outline" className="text-xs border-primary/20">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {filteredProducts.length === 0 && (
              <div className="text-center py-20">
                <p className="text-muted-foreground text-lg">
                  No products found. Try adjusting your search or category filter.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Save Dialog */}
        <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
          <DialogContent className="max-w-lg glass-heavy border-border/40" data-testid="dialog-save">
            <DialogHeader>
              <DialogTitle className="text-2xl font-light">Save Your Moodboard</DialogTitle>
              <DialogDescription className="text-muted-foreground">
                Share your details to save and receive a personalized link to your curated smart home vision.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-5 mt-4">
              {/* User Type Selection */}
              <div className="space-y-3">
                <Label className="text-sm font-light text-foreground">I am a...</Label>
                <RadioGroup value={userType} onValueChange={(value) => setUserType(value as "designer" | "homeowner")} className="space-y-3">
                  <div 
                    className={`glass-premium rounded-xl p-4 border cursor-pointer transition-all ${
                      userType === "designer" ? "border-primary/60 bg-primary/5" : "border-border/40 hover:border-primary/30"
                    }`}
                    onClick={() => setUserType("designer")}
                  >
                    <div className="flex items-start gap-3">
                      <RadioGroupItem value="designer" id="designer" className="mt-1" data-testid="radio-designer" />
                      <div className="flex-1">
                        <Label htmlFor="designer" className="cursor-pointer flex items-center gap-2 text-base font-light text-foreground mb-1">
                          <Building2 className="w-4 h-4 text-primary" />
                          Interior Designer / Architect
                        </Label>
                        <p className="text-sm text-muted-foreground">
                          Get early access to SmartHomeConfigurator and exclusive designer resources
                        </p>
                      </div>
                    </div>
                  </div>
                  
                  <div 
                    className={`glass-premium rounded-xl p-4 border cursor-pointer transition-all ${
                      userType === "homeowner" ? "border-primary/60 bg-primary/5" : "border-border/40 hover:border-primary/30"
                    }`}
                    onClick={() => setUserType("homeowner")}
                  >
                    <div className="flex items-start gap-3">
                      <RadioGroupItem value="homeowner" id="homeowner" className="mt-1" data-testid="radio-homeowner" />
                      <div className="flex-1">
                        <Label htmlFor="homeowner" className="cursor-pointer flex items-center gap-2 text-base font-light text-foreground mb-1">
                          <Home className="w-4 h-4 text-primary" />
                          Homeowner
                        </Label>
                        <p className="text-sm text-muted-foreground">
                          Receive personalized consultation and product recommendations
                        </p>
                      </div>
                    </div>
                  </div>
                </RadioGroup>
              </div>

              {/* Name Input */}
              <div className="space-y-2">
                <Label htmlFor="name" className="text-sm font-light text-foreground">Name</Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="Your full name"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  className="bg-background/50 border-border/50"
                  data-testid="input-name"
                />
              </div>

              {/* Email Input */}
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-light text-foreground">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="your.email@example.com"
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  className="bg-background/50 border-border/50"
                  data-testid="input-email"
                />
              </div>

              {/* Benefits Box */}
              <div className="glass-premium rounded-xl p-4 border border-primary/20">
                <p className="text-sm text-foreground mb-2">What you'll receive:</p>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li className="flex items-center gap-2">
                    <div className="w-1 h-1 rounded-full bg-primary"></div>
                    Shareable moodboard link
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="w-1 h-1 rounded-full bg-primary"></div>
                    High-resolution PDF export
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="w-1 h-1 rounded-full bg-primary"></div>
                    {userType === "designer" ? "SmartHomeConfigurator early access" : "Personalized consultation booking"}
                  </li>
                </ul>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setShowSaveDialog(false)} className="flex-1">
                  Cancel
                </Button>
                <Button 
                  onClick={() => {
                    // TODO: Implement save functionality with CRM integration
                    const message = userType === "designer" 
                      ? `Moodboard saved! Welcome to our designer program. Check ${userEmail} for SmartHomeConfigurator access.`
                      : `Moodboard saved! Link and consultation details sent to ${userEmail}`;
                    alert(message);
                    setShowSaveDialog(false);
                  }} 
                  className="flex-1"
                  disabled={!userEmail || !userName || !userType}
                  data-testid="button-confirm-save"
                >
                  <Save className="w-4 h-4 mr-2" />
                  Save Moodboard
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Footer />
      </div>
    </div>
  );
}
