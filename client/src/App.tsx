import { Switch, Route } from "wouter";
import { lazy, Suspense } from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

// Lazy load pages for better performance
const Home = lazy(() => import("@/pages/home"));
const About = lazy(() => import("@/pages/about"));
const Contact = lazy(() => import("@/pages/contact"));
const Showcase = lazy(() => import("@/pages/showcase"));
const Moodboard = lazy(() => import("@/pages/moodboard"));
const ProductDetail = lazy(() => import("@/pages/product-detail"));
const Admin = lazy(() => import("@/pages/admin"));
const FlipbookViewer = lazy(() => import("@/pages/flipbook-viewer"));
const LightingSolution = lazy(() => import("@/pages/solutions/lighting"));
const TheaterSolution = lazy(() => import("@/pages/solutions/theater"));
const AudioSolution = lazy(() => import("@/pages/solutions/audio"));
const NotFound = lazy(() => import("@/pages/not-found"));

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/about" component={About} />
      <Route path="/contact" component={Contact} />
      <Route path="/showcase" component={Showcase} />
      <Route path="/moodboard" component={Moodboard} />
      <Route path="/product/:id" component={ProductDetail} />
      <Route path="/view/:token" component={FlipbookViewer} />
      <Route path="/admin" component={Admin} />
      <Route path="/solutions/lighting" component={LightingSolution} />
      <Route path="/solutions/theater" component={TheaterSolution} />
      <Route path="/solutions/audio" component={AudioSolution} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Suspense fallback={<PageLoader />}>
          <Router />
        </Suspense>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
