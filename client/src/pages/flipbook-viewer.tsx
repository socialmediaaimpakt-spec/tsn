import { useEffect, useRef, useState, forwardRef, useCallback } from 'react';
import { useRoute } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import * as pdfjsLib from 'pdfjs-dist';
import HTMLFlipBook from 'react-pageflip';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Download, Loader2, AlertCircle, ZoomIn, ZoomOut, Link2, ExternalLink, X } from 'lucide-react';

interface ProductLink {
  name: string;
  brand: string;
  specSheetUrl?: string;
  manufacturerUrl?: string;
}

interface MoodboardData {
  products?: ProductLink[];
}

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

// Page component that displays a pre-rendered image
const FlipbookPage = forwardRef<HTMLDivElement, { imageUrl: string; width: number; pageNumber: number }>(
  ({ imageUrl, width, pageNumber }, ref) => {
    return (
      <div 
        ref={ref} 
        className="bg-[#0A1120] flex items-center justify-center overflow-hidden"
        style={{ width, height: width * 1.414 }}
        data-testid={`flipbook-page-${pageNumber}`}
      >
        {imageUrl ? (
          <img 
            src={imageUrl} 
            alt={`Page ${pageNumber}`}
            className="w-full h-full object-contain"
            draggable={false}
          />
        ) : (
          <div className="flex items-center justify-center w-full h-full">
            <Loader2 className="w-8 h-8 animate-spin text-cyan-400/50" />
          </div>
        )}
      </div>
    );
  }
);

FlipbookPage.displayName = 'FlipbookPage';

export default function FlipbookViewer() {
  const [, params] = useRoute('/view/:token');
  const token = params?.token;
  const bookRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const [pageImages, setPageImages] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pageWidth, setPageWidth] = useState(400);
  const [scale, setScale] = useState(1);
  const [showLinksPanel, setShowLinksPanel] = useState(false);

  const pdfUrl = token ? `/api/pdf/${token}` : '';

  // Fetch moodboard links data
  const { data: linksData } = useQuery<ProductLink[]>({
    queryKey: ['/api/moodboard-links', token],
    enabled: !!token,
  });

  // Load and render PDF pages to images
  useEffect(() => {
    if (!pdfUrl) return;

    const loadPdf = async () => {
      try {
        setIsLoading(true);
        setError(null);
        
        // Load the PDF document
        const loadingTask = pdfjsLib.getDocument(pdfUrl);
        const pdf = await loadingTask.promise;
        
        const numPages = pdf.numPages;
        const images: string[] = [];
        
        // Render each page to canvas and convert to image
        for (let i = 1; i <= numPages; i++) {
          const page = await pdf.getPage(i);
          
          // Use higher scale for better quality
          const renderScale = 2;
          const viewport = page.getViewport({ scale: renderScale });
          
          // Create canvas
          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d');
          
          if (!context) {
            throw new Error('Could not get canvas context');
          }
          
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          
          // Render page to canvas
          await page.render({
            canvasContext: context,
            viewport: viewport,
            canvas: canvas,
          } as any).promise;
          
          // Convert canvas to data URL
          const imageUrl = canvas.toDataURL('image/jpeg', 0.9);
          images.push(imageUrl);
          
          // Update loading progress
          setLoadingProgress(Math.round((i / numPages) * 100));
        }
        
        setPageImages(images);
        setIsLoading(false);
      } catch (err: any) {
        console.error('PDF load error:', err);
        setError('Failed to load PDF. The moodboard may not have been generated yet.');
        setIsLoading(false);
      }
    };

    loadPdf();
  }, [pdfUrl]);

  // Refs for measuring actual element heights
  const headerRef = useRef<HTMLElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const [baseWidth, setBaseWidth] = useState(400);

  // Calculate page dimensions using window.innerHeight directly
  useEffect(() => {
    const computeDimensions = () => {
      // Get actual header/footer heights, fallback to reasonable defaults
      const headerHeight = headerRef.current?.getBoundingClientRect().height || 60;
      const footerHeight = footerRef.current?.getBoundingClientRect().height || 60;
      
      // Use window dimensions directly - this is the most reliable approach
      const viewportHeight = window.innerHeight;
      const viewportWidth = window.innerWidth;
      
      // Available height = viewport - header - footer - small padding
      const availableHeight = viewportHeight - headerHeight - footerHeight - 40;
      
      // A4 aspect ratio: width = height / 1.414
      const widthFromHeight = availableHeight / 1.414;
      
      // Cap at 48% of viewport width for 2-page spread
      const maxWidth = viewportWidth * 0.48;
      
      // Use smaller of height-based or width-based, minimum 300px
      const newBaseWidth = Math.max(Math.min(widthFromHeight, maxWidth), 300);
      
      console.log('Flipbook FINAL:', { 
        viewportHeight, viewportWidth, 
        headerHeight, footerHeight, 
        availableHeight, widthFromHeight, maxWidth, 
        newBaseWidth 
      });
      
      setBaseWidth(newBaseWidth);
    };

    // Compute on mount and window resize
    computeDimensions();
    window.addEventListener('resize', computeDimensions);
    
    // Also compute after a delay to ensure layout is ready
    const timer = setTimeout(computeDimensions, 100);
    
    return () => {
      window.removeEventListener('resize', computeDimensions);
      clearTimeout(timer);
    };
  }, []);

  // Calculate final pageWidth from baseWidth and scale
  useEffect(() => {
    const finalWidth = Math.round(baseWidth * scale);
    setPageWidth(finalWidth);
  }, [baseWidth, scale]);

  // Navigation handlers
  const goToPrevPage = useCallback(() => {
    if (bookRef.current) {
      bookRef.current.pageFlip().flipPrev();
    }
  }, []);

  const goToNextPage = useCallback(() => {
    if (bookRef.current) {
      bookRef.current.pageFlip().flipNext();
    }
  }, []);

  const onFlip = useCallback((e: any) => {
    setCurrentPage(e.data);
  }, []);

  // Zoom handlers
  const zoomIn = useCallback(() => setScale(prev => Math.min(prev + 0.25, 2)), []);
  const zoomOut = useCallback(() => setScale(prev => Math.max(prev - 0.25, 0.5)), []);

  // Track flipbook key for forcing re-render on zoom
  const [flipbookKey, setFlipbookKey] = useState(0);
  
  // Update flipbook when scale changes - force re-render for reliable sizing
  useEffect(() => {
    if (pageWidth > 0) {
      // Force flipbook re-render by changing key
      setFlipbookKey(prev => prev + 1);
    }
  }, [scale]);

  // Download handler
  const handleDownload = useCallback(() => {
    if (token) {
      window.open(`/api/pdf/${token}/download`, '_blank');
    }
  }, [token]);

  // Invalid token
  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="p-8 max-w-md text-center">
          <AlertCircle className="w-16 h-16 mx-auto mb-4 text-destructive" />
          <h2 className="text-2xl font-bold mb-2">Invalid Link</h2>
          <p className="text-muted-foreground">
            Please use a valid moodboard share link.
          </p>
        </Card>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="p-8 max-w-md text-center">
          <AlertCircle className="w-16 h-16 mx-auto mb-4 text-destructive" />
          <h2 className="text-2xl font-bold mb-2">Unable to Load</h2>
          <p className="text-muted-foreground mb-4">{error}</p>
          <Button onClick={() => window.location.reload()} data-testid="button-retry">
            Try Again
          </Button>
        </Card>
      </div>
    );
  }

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0A1120] via-[#0D1528] to-[#0A1120] p-4">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-12 h-12 animate-spin text-cyan-400" />
          <p className="text-white/70">Loading your moodboard...</p>
          <div className="w-48 h-2 bg-white/10 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all duration-300"
              style={{ width: `${loadingProgress}%` }}
            />
          </div>
          <p className="text-white/50 text-sm">{loadingProgress}%</p>
        </div>
      </div>
    );
  }

  return (
    <div 
      ref={containerRef}
      className="min-h-screen bg-gradient-to-br from-[#2d3748] via-[#4a5568] to-[#2d3748] flex flex-col"
    >
      {/* Header with controls */}
      <header ref={headerRef} className="flex items-center justify-between p-4 border-b border-white/10 bg-black/20 backdrop-blur-sm">
        <div className="flex items-center gap-4">
          <h1 className="text-lg font-semibold text-white/90">
            <span className="bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">
              Architectural Intelligence
            </span>
          </h1>
          <span className="text-xs text-white/50 hidden sm:inline">Powered by AURA</span>
                  </div>
        
        <div className="flex items-center gap-2">
          {/* Zoom controls */}
          <div className="hidden sm:flex items-center gap-1 mr-2">
            <Button 
              size="icon" 
              variant="ghost" 
              onClick={zoomOut}
              disabled={scale <= 0.5}
              className="h-8 w-8 text-white/70 hover:text-white"
              data-testid="button-zoom-out"
            >
              <ZoomOut className="h-4 w-4" />
            </Button>
            <span className="text-xs text-white/50 w-12 text-center">{Math.round(scale * 100)}%</span>
            <Button 
              size="icon" 
              variant="ghost" 
              onClick={zoomIn}
              disabled={scale >= 2}
              className="h-8 w-8 text-white/70 hover:text-white"
              data-testid="button-zoom-in"
            >
              <ZoomIn className="h-4 w-4" />
            </Button>
          </div>
          
          {/* Quick Links button */}
          {linksData && linksData.length > 0 && (
            <Button 
              onClick={() => setShowLinksPanel(!showLinksPanel)}
              variant={showLinksPanel ? "default" : "outline"}
              className={showLinksPanel 
                ? "gap-2 bg-cyan-500 text-black hover:bg-cyan-400" 
                : "gap-2 border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10"
              }
              data-testid="button-quick-links"
            >
              <Link2 className="h-4 w-4" />
              <span className="hidden sm:inline">Quick Links</span>
            </Button>
          )}
          
          {/* Download button */}
          <Button 
            onClick={handleDownload}
            variant="outline"
            className="gap-2 border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10"
            data-testid="button-download-pdf"
          >
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Download PDF</span>
          </Button>
        </div>
      </header>

      {/* Quick Links Panel */}
      {showLinksPanel && linksData && linksData.length > 0 && (
        <div className="absolute top-16 right-4 z-50 w-80 max-h-[60vh] overflow-y-auto bg-slate-900/95 backdrop-blur-lg border border-cyan-500/30 rounded-xl shadow-2xl">
          <div className="sticky top-0 flex items-center justify-between p-4 border-b border-white/10 bg-slate-900/95">
            <h3 className="text-sm font-semibold text-white">Quick Links</h3>
            <Button 
              size="icon" 
              variant="ghost" 
              onClick={() => setShowLinksPanel(false)}
              className="h-6 w-6 text-white/50 hover:text-white"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <div className="p-4 space-y-4">
            {linksData.map((product, index) => (
              <div key={index} className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-white">{product.name}</span>
                  <span className="text-xs text-cyan-400">{product.brand}</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.specSheetUrl && (
                    <a 
                      href={product.specSheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 rounded-lg hover:bg-cyan-500/20 transition-colors"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Specifications
                    </a>
                  )}
                  {product.manufacturerUrl && (
                    <a 
                      href={product.manufacturerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-white/5 text-white/70 border border-white/10 rounded-lg hover:bg-white/10 transition-colors"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Visit {product.brand}
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main flipbook area - flexbox handles height */}
      <main className="flex-1 flex items-center justify-center overflow-hidden min-h-0">
        {pageImages.length > 0 && (
          <div className="relative">
            <HTMLFlipBook
              key={`flipbook-${flipbookKey}`}
              ref={bookRef}
              width={pageWidth}
              height={pageWidth * 1.414}
              size="fixed"
              minWidth={300}
              maxWidth={2000}
              minHeight={400}
              maxHeight={3000}
              showCover={true}
              mobileScrollSupport={true}
              onFlip={onFlip}
              className="shadow-2xl"
              style={{}}
              startPage={0}
              drawShadow={true}
              flippingTime={600}
              usePortrait={false}
              startZIndex={0}
              autoSize={false}
              maxShadowOpacity={0.5}
              showPageCorners={true}
              disableFlipByClick={false}
              swipeDistance={30}
              clickEventForward={true}
              useMouseEvents={true}
            >
              {pageImages.map((imageUrl, index) => (
                <FlipbookPage 
                  key={`page-${index}`}
                  imageUrl={imageUrl}
                  width={pageWidth}
                  pageNumber={index + 1}
                />
              ))}
            </HTMLFlipBook>
          </div>
        )}
      </main>

      {/* Navigation footer */}
      {pageImages.length > 0 && (
        <footer ref={footerRef} className="flex items-center justify-center gap-4 p-4 border-t border-white/10 bg-black/20 backdrop-blur-sm">
          <Button
            size="icon"
            variant="ghost"
            onClick={goToPrevPage}
            disabled={currentPage === 0}
            className="h-10 w-10 text-white/70 hover:text-white disabled:opacity-30"
            data-testid="button-prev-page"
          >
            <ChevronLeft className="h-6 w-6" />
          </Button>
          
          <div className="flex items-center gap-2 min-w-[120px] justify-center">
            <span className="text-white/90 font-medium" data-testid="text-current-page">
              {currentPage + 1}
            </span>
            <span className="text-white/50">/</span>
            <span className="text-white/50" data-testid="text-total-pages">
              {pageImages.length}
            </span>
          </div>
          
          <Button
            size="icon"
            variant="ghost"
            onClick={goToNextPage}
            disabled={currentPage >= pageImages.length - 1}
            className="h-10 w-10 text-white/70 hover:text-white disabled:opacity-30"
            data-testid="button-next-page"
          >
            <ChevronRight className="h-6 w-6" />
          </Button>
        </footer>
      )}
    </div>
  );
}
