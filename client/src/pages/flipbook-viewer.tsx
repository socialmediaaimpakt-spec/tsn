import { useState, useEffect } from 'react';
import { useRoute } from 'wouter';
import { Document, Page, pdfjs } from 'react-pdf';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Download, Loader2, AlertCircle, ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

export default function MoodboardViewer() {
  const [, params] = useRoute('/view/:token');
  const token = params?.token;
  
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [scale, setScale] = useState<number>(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const pdfUrl = token ? `/api/pdf/${token}` : '';

  useEffect(() => {
    if (!token) {
      setError('Invalid share link');
      setIsLoading(false);
    }
  }, [token]);

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    setIsLoading(false);
  };

  const onDocumentLoadError = () => {
    setError('Failed to load PDF. The moodboard may not have been generated yet.');
    setIsLoading(false);
  };

  const goToPrevPage = () => setCurrentPage(prev => Math.max(1, prev - 1));
  const goToNextPage = () => setCurrentPage(prev => Math.min(numPages, prev + 1));
  const zoomIn = () => setScale(prev => Math.min(2, prev + 0.25));
  const zoomOut = () => setScale(prev => Math.max(0.5, prev - 0.25));

  const handleDownload = () => {
    window.open(`/api/pdf/${token}/download`, '_blank');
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

      <main className="flex-1 overflow-auto flex items-center justify-center p-4">
        {isLoading && (
          <div className="text-center">
            <Loader2 className="w-12 h-12 animate-spin text-cyan-400 mx-auto mb-4" />
            <p className="text-white/70">Loading your moodboard...</p>
          </div>
        )}
        
        <Document
          file={pdfUrl}
          onLoadSuccess={onDocumentLoadSuccess}
          onLoadError={onDocumentLoadError}
          loading={null}
          className="flex justify-center"
        >
          <Page 
            pageNumber={currentPage} 
            scale={scale}
            className="shadow-2xl"
            renderTextLayer={true}
            renderAnnotationLayer={true}
          />
        </Document>
      </main>
      
      {numPages > 0 && (
        <footer className="flex items-center justify-center gap-4 p-4 border-t border-white/10 bg-black/20 backdrop-blur-sm">
          <Button
            size="icon"
            variant="ghost"
            onClick={goToPrevPage}
            disabled={currentPage <= 1}
            className="h-10 w-10 text-white/70 hover:text-white disabled:opacity-30"
            data-testid="button-prev-page"
          >
            <ChevronLeft className="h-6 w-6" />
          </Button>
          
          <span className="text-white/70 min-w-[80px] text-center" data-testid="text-page-info">
            {currentPage} / {numPages}
          </span>
          
          <Button
            size="icon"
            variant="ghost"
            onClick={goToNextPage}
            disabled={currentPage >= numPages}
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
