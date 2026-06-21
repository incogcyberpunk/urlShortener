import { Button } from "@/components/ui/button";
import { AnimatedBackground } from "@/components/AnimatedBackground";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { AlertCircle, Home } from "lucide-react";
import { useLocation } from "wouter";

/**
 * NotFound Page (404)
 * Cyberpunk-themed error page
 */
export default function NotFound() {
  const [, setLocation] = useLocation();

  const handleGoHome = () => {
    setLocation("/");
  };

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <AnimatedBackground />
      <Header />

      <main className="flex-1 flex items-center justify-center py-12">
        <div className="max-w-lg mx-4 w-full">
          <div className="bg-card/50 backdrop-blur-sm border border-border rounded-lg p-8 text-center neon-border">
            {/* Icon */}
            <div className="flex justify-center mb-6">
              <div className="relative">
                <div className="absolute inset-0 bg-destructive/20 rounded-full animate-pulse" />
                <AlertCircle className="relative h-16 w-16 text-destructive" />
              </div>
            </div>

            {/* Heading */}
            <h1 className="text-6xl font-bold text-primary mb-2">404</h1>

            <h2 className="text-2xl font-bold text-foreground mb-4">
              Page Not Found
            </h2>

            {/* Description */}
            <p className="text-foreground/70 mb-8 leading-relaxed">
              Sorry, the page you are looking for doesn't exist.
              <br />
              It may have been moved or deleted.
            </p>

            {/* Action */}
            <Button
              onClick={handleGoHome}
              className="w-full neon-glow"
            >
              <Home className="w-4 h-4 mr-2" />
              Back to Shortener
            </Button>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
