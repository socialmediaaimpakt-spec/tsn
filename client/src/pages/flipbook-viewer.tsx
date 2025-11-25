import { useEffect, useRef, useState, forwardRef, useCallback } from 'react';
import { useRoute } from 'wouter';
import * as pdfjsLib from 'pdfjs-dist';
import HTMLFlipBook from 'react-pageflip';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Download, Loader2, AlertCircle, ZoomIn, ZoomOut } from 'lucide-react';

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

  const pdfUrl = token ? `/api/pdf/${token}` : '';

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

  // Reference for the main content area
  const mainRef = useRef<HTMLDivElement>(null);

  // Calculate page dimensions to fill available space
  useEffect(() => {
    const updateDimensions = () => {
      if (!mainRef.current) return;
      
      // Get actual container dimensions from flexbox-computed size
      const rect = mainRef.current.getBoundingClientRect();
      const containerWidth = rect.width;
      const containerHeight = rect.height;
      
      // Skip if container hasn't been laid out yet
      if (containerHeight < 100) {
        console.log('Flipbook: Container not ready, height:', containerHeight);
        return;
      }
      
      // Use 95% of available height for the page
      const availableHeight = containerHeight * 0.95;
      
      // A4 aspect ratio: width = height / 1.414
      const widthFromHeight = availableHeight / 1.414;
      
      // For 2-page spread, each page can use up to 48% of width
      const maxWidthPerPage = containerWidth * 0.48;
      
      // Use height-based calculation primarily, cap at max width
      const baseWidth = Math.max(Math.min(widthFromHeight, maxWidthPerPage), 300);
      
      // Apply zoom scale
      const finalWidth = Math.round(baseWidth * scale);
      const finalHeight = Math.round(finalWidth * 1.414);
      
      console.log('Flipbook v4:', { containerWidth, containerHeight, availableHeight, baseWidth, scale, finalWidth, finalHeight });
      setPageWidth(finalWidth);
    };

    // Use ResizeObserver for accurate measurements
    const resizeObserver = new ResizeObserver((entries) => {
      // Only update if we have valid dimensions
      for (const entry of entries) {
        if (entry.contentRect.height > 100) {
          updateDimensions();
        }
      }
    });

    if (mainRef.current) {
      resizeObserver.observe(mainRef.current);
    }

    // Initial calculation with increasing delays to catch layout settling
    const timers = [
      setTimeout(updateDimensions, 50),
      setTimeout(updateDimensions, 200),
      setTimeout(updateDimensions, 500),
    ];

    return () => {
      resizeObserver.disconnect();
      timers.forEach(t => clearTimeout(t));
    };
  }, [scale]);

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

  // Update flipbook when scale/pageWidth changes
  useEffect(() => {
    if (bookRef.current && pageWidth > 0) {
      try {
        bookRef.current.pageFlip().updateOptions({
          width: pageWidth,
          height: pageWidth * 1.414
        });
      } catch (e) {
        // Flipbook not ready yet
      }
    }
  }, [pageWidth]);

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
      className="min-h-screen bg-gradient-to-br from-[#0A1120] via-[#0D1528] to-[#0A1120] flex flex-col"
    >
      {/* Header with controls */}
      <header className="flex items-center justify-between p-4 border-b border-white/10 bg-black/20 backdrop-blur-sm">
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

      {/* Main flipbook area - flexbox handles height, no fixed calc */}
      <main 
        ref={mainRef}
        className="flex-1 flex items-center justify-center overflow-hidden min-h-0"
      >
        {pageImages.length > 0 && (
          <div className="relative">
            <HTMLFlipBook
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
        <footer className="flex items-center justify-center gap-4 p-4 border-t border-white/10 bg-black/20 backdrop-blur-sm">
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
