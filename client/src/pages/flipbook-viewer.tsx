import { useEffect, useRef, useState, forwardRef } from 'react';
import { useRoute } from 'wouter';
import { Document, Page, pdfjs } from 'react-pdf';
import HTMLFlipBook from 'react-pageflip';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Download, Loader2, AlertCircle, ZoomIn, ZoomOut } from 'lucide-react';

import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

// Configure PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

// Forwarded ref page component for react-pageflip compatibility
const PDFPageWrapper = forwardRef<HTMLDivElement, { pageNumber: number; width: number; pdfUrl: string }>(
  ({ pageNumber, width, pdfUrl }, ref) => {
    return (
      <div 
        ref={ref} 
        className="bg-[#0A1120] flex items-center justify-center"
        style={{ width, height: width * 1.414 }}
        data-testid={`flipbook-page-${pageNumber}`}
      >
        <Document file={pdfUrl} loading={null}>
          <Page 
            pageNumber={pageNumber} 
            width={width}
            renderTextLayer={false}
            renderAnnotationLayer={false}
          />
        </Document>
      </div>
    );
  }
);

PDFPageWrapper.displayName = 'PDFPageWrapper';

export default function FlipbookViewer() {
  const [, params] = useRoute('/view/:token');
  const token = params?.token;
  const bookRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pageWidth, setPageWidth] = useState(400);
  const [scale, setScale] = useState(1);

  const pdfUrl = token ? `/api/pdf/${token}` : '';

  // Calculate page dimensions based on container size
  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        const containerWidth = containerRef.current.clientWidth;
        const containerHeight = containerRef.current.clientHeight;
        
        // For flipbook, we show 2 pages side by side
        // Each page should fit within half the container width
        const maxPageWidth = Math.min((containerWidth - 100) / 2, 500);
        const maxPageHeight = containerHeight - 150;
        
        // A4 aspect ratio is 1:1.414
        const widthFromHeight = maxPageHeight / 1.414;
        
        setPageWidth(Math.min(maxPageWidth, widthFromHeight) * scale);
      }
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, [scale]);

  // Handle PDF load success
  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    setIsLoading(false);
  };

  // Handle PDF load error
  const onDocumentLoadError = (err: Error) => {
    console.error('PDF load error:', err);
    setError('Failed to load PDF. The moodboard may not have been generated yet.');
    setIsLoading(false);
  };

  // Navigation handlers
  const goToPrevPage = () => {
    if (bookRef.current) {
      bookRef.current.pageFlip().flipPrev();
    }
  };

  const goToNextPage = () => {
    if (bookRef.current) {
      bookRef.current.pageFlip().flipNext();
    }
  };

  const onFlip = (e: any) => {
    setCurrentPage(e.data);
  };

  // Zoom handlers
  const zoomIn = () => setScale(prev => Math.min(prev + 0.25, 2));
  const zoomOut = () => setScale(prev => Math.max(prev - 0.25, 0.5));

  // Download handler
  const handleDownload = () => {
    if (token) {
      window.open(`/api/pdf/${token}/download`, '_blank');
    }
  };

  // Loading state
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

      {/* Main flipbook area */}
      <main className="flex-1 flex items-center justify-center p-4 overflow-hidden">
        {isLoading && (
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="w-12 h-12 animate-spin text-cyan-400" />
            <p className="text-white/70">Loading your moodboard...</p>
          </div>
        )}

        {/* Hidden document loader to get page count */}
        <Document 
          file={pdfUrl} 
          onLoadSuccess={onDocumentLoadSuccess}
          onLoadError={onDocumentLoadError}
          loading={null}
          className="hidden"
        >
          <Page pageNumber={1} width={1} />
        </Document>

        {/* Flipbook with PDF pages */}
        {numPages > 0 && (
          <div className="relative">
            <HTMLFlipBook
              ref={bookRef}
              width={pageWidth}
              height={pageWidth * 1.414}
              size="stretch"
              minWidth={300}
              maxWidth={600}
              minHeight={424}
              maxHeight={848}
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
              {Array.from({ length: numPages }, (_, index) => (
                <PDFPageWrapper 
                  key={index}
                  pageNumber={index + 1} 
                  width={pageWidth}
                  pdfUrl={pdfUrl}
                />
              ))}
            </HTMLFlipBook>
          </div>
        )}
      </main>

      {/* Navigation footer */}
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
            {numPages}
          </span>
        </div>
        
        <Button
          size="icon"
          variant="ghost"
          onClick={goToNextPage}
          disabled={currentPage >= numPages - 1}
          className="h-10 w-10 text-white/70 hover:text-white disabled:opacity-30"
          data-testid="button-next-page"
        >
          <ChevronRight className="h-6 w-6" />
        </Button>
      </footer>
    </div>
  );
}
