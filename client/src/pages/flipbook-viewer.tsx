import { useState, useEffect, useCallback } from 'react';
import { useRoute } from 'wouter';
import { Document, Page, pdfjs } from 'react-pdf';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Download, Loader2, AlertCircle, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, BookOpen, FileText } from 'lucide-react';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

type ViewMode = 'single' | 'spread';

export default function MoodboardViewer() {
  const [, params] = useRoute('/view/:token');
  const token = params?.token;
  
  const [numPages, setNumPages] = useState<number>(0);
  const [currentSpread, setCurrentSpread] = useState<number>(0); // 0-indexed spread number
  const [scale, setScale] = useState<number>(1.0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('spread');
  const [containerWidth, setContainerWidth] = useState(0);

  const pdfUrl = token ? `/api/pdf/${token}` : '';

  // Calculate pages in current spread
  const getSpreadPages = useCallback((spreadIndex: number): number[] => {
    if (viewMode === 'single') {
      const pageNum = spreadIndex + 1;
      return pageNum <= numPages ? [pageNum] : [];
    }
    
    // Spread mode: page 1 alone (cover), then pairs
    if (spreadIndex === 0) {
      return [1]; // Cover page alone
    }
    
    const leftPage = spreadIndex * 2;
    const rightPage = leftPage + 1;
    
    const pages: number[] = [];
    if (leftPage <= numPages) pages.push(leftPage);
    if (rightPage <= numPages) pages.push(rightPage);
    
    return pages;
  }, [viewMode, numPages]);

  // Total number of spreads
  const totalSpreads = viewMode === 'single' 
    ? numPages 
    : Math.ceil((numPages + 1) / 2); // +1 for cover being alone

  useEffect(() => {
    if (!token) {
      setError('Invalid share link');
      setIsLoading(false);
    }
  }, [token]);

  // Handle responsive layout
  useEffect(() => {
    const updateWidth = () => {
      setContainerWidth(window.innerWidth);
      // Auto-switch to single page on mobile
      if (window.innerWidth < 768) {
        setViewMode('single');
      }
    };
    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    setIsLoading(false);
    setCurrentSpread(0);
  };

  const onDocumentLoadError = () => {
    setError('Failed to load PDF. The moodboard may not have been generated yet.');
    setIsLoading(false);
  };

  const goToPrevSpread = () => setCurrentSpread(prev => Math.max(0, prev - 1));
  const goToNextSpread = () => setCurrentSpread(prev => Math.min(totalSpreads - 1, prev + 1));
  const zoomIn = () => setScale(prev => Math.min(1.5, prev + 0.1));
  const zoomOut = () => setScale(prev => Math.max(0.3, prev - 0.1));

  const toggleViewMode = () => {
    const newMode = viewMode === 'single' ? 'spread' : 'single';
    setViewMode(newMode);
    // Recalculate spread position when switching modes
    const currentPages = getSpreadPages(currentSpread);
    const firstPage = currentPages[0] || 1;
    if (newMode === 'single') {
      setCurrentSpread(firstPage - 1);
    } else {
      // Convert single page to spread
      if (firstPage === 1) {
        setCurrentSpread(0);
      } else {
        setCurrentSpread(Math.ceil(firstPage / 2));
      }
    }
  };

  const handleDownload = () => {
    window.open(`/api/pdf/${token}/download`, '_blank');
  };

  // Get current pages to display
  const currentPages = getSpreadPages(currentSpread);

  // Get page range display
  const getPageDisplay = () => {
    if (currentPages.length === 0) return '...';
    if (currentPages.length === 1) return `${currentPages[0]}`;
    return `${currentPages[0]}-${currentPages[1]}`;
  };

  if (!token) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
        <Card className="max-w-md w-full p-8 bg-slate-800/50 border-red-500/30 text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-white mb-2">Invalid Link</h2>
          <p className="text-slate-400">This share link is not valid.</p>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
        <Card className="max-w-md w-full p-8 bg-slate-800/50 border-orange-500/30 text-center">
          <AlertCircle className="w-12 h-12 text-orange-400 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-white mb-2">Unable to Load</h2>
          <p className="text-slate-400 mb-4">{error}</p>
          <Button 
            onClick={() => window.location.reload()} 
            variant="outline"
            className="border-cyan-500/30 text-cyan-400"
            data-testid="button-try-again"
          >
            Try Again
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex flex-col">
      <header className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-black/30 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-semibold text-white">
            <span className="text-cyan-400">Architectural Intelligence</span>
          </h1>
          <span className="text-xs text-white/50 hidden sm:inline">Powered by AURA</span>
        </div>
        
        <div className="flex items-center gap-2">
          {/* View mode toggle - hide on mobile */}
          <div className="hidden md:flex items-center gap-1 mr-2">
            <Button 
              size="icon" 
              variant={viewMode === 'single' ? 'secondary' : 'ghost'}
              onClick={() => setViewMode('single')}
              className="h-8 w-8 text-white/70 hover:text-white"
              title="Single page view"
              data-testid="button-single-view"
            >
              <FileText className="h-4 w-4" />
            </Button>
            <Button 
              size="icon" 
              variant={viewMode === 'spread' ? 'secondary' : 'ghost'}
              onClick={() => setViewMode('spread')}
              className="h-8 w-8 text-white/70 hover:text-white"
              title="Spread view (magazine)"
              data-testid="button-spread-view"
            >
              <BookOpen className="h-4 w-4" />
            </Button>
          </div>
          
          <div className="hidden sm:flex items-center gap-1 mr-2">
            <Button 
              size="icon" 
              variant="ghost" 
              onClick={zoomOut}
              disabled={scale <= 0.3}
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
              disabled={scale >= 1.5}
              className="h-8 w-8 text-white/70 hover:text-white"
              data-testid="button-zoom-in"
            >
              <ZoomIn className="h-4 w-4" />
            </Button>
          </div>
          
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

      <main className="flex-1 overflow-auto flex items-center justify-center p-4 relative">
        {isLoading && (
          <div className="text-center">
            <Loader2 className="w-12 h-12 animate-spin text-cyan-400 mx-auto mb-4" />
            <p className="text-white/70">Loading your moodboard...</p>
          </div>
        )}
        
        {/* Left Navigation Arrow */}
        {numPages > 0 && (
          <Button
            size="icon"
            variant="ghost"
            onClick={goToPrevSpread}
            disabled={currentSpread <= 0}
            className="absolute left-4 top-1/2 -translate-y-1/2 h-12 w-12 text-white/50 hover:text-white hover:bg-white/10 disabled:opacity-20 z-10 rounded-full"
            data-testid="button-prev-page"
          >
            <ChevronLeft className="h-8 w-8" />
          </Button>
        )}
        
        <Document
          file={pdfUrl}
          onLoadSuccess={onDocumentLoadSuccess}
          onLoadError={onDocumentLoadError}
          loading={null}
          className="flex justify-center items-center gap-1"
        >
          {currentPages.map((pageNum, idx) => (
            <Page 
              key={`page-${pageNum}`}
              pageNumber={pageNum} 
              scale={scale}
              className="shadow-2xl"
              renderTextLayer={true}
              renderAnnotationLayer={true}
            />
          ))}
        </Document>
        
        {/* Right Navigation Arrow */}
        {numPages > 0 && (
          <Button
            size="icon"
            variant="ghost"
            onClick={goToNextSpread}
            disabled={currentSpread >= totalSpreads - 1}
            className="absolute right-4 top-1/2 -translate-y-1/2 h-12 w-12 text-white/50 hover:text-white hover:bg-white/10 disabled:opacity-20 z-10 rounded-full"
            data-testid="button-next-page"
          >
            <ChevronRight className="h-8 w-8" />
          </Button>
        )}
      </main>
      
      {/* Page indicator at bottom */}
      {numPages > 0 && (
        <footer className="flex items-center justify-center p-3 border-t border-white/10 bg-black/20 backdrop-blur-sm">
          <span className="text-white/70 text-sm" data-testid="text-page-info">
            {viewMode === 'spread' ? (
              <>Page {getPageDisplay()} of {numPages}</>
            ) : (
              <>{currentPages[0] || 1} / {numPages}</>
            )}
          </span>
        </footer>
      )}
    </div>
  );
}
