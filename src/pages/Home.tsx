import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { AnimatedBackground } from "@/components/AnimatedBackground";
import { ShortenerPage } from "@/components/shortener/ShortenerPage";

/**
 * Home Page
 * Main shortener interface with header, animated background, and footer
 */
export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <AnimatedBackground />
      <Header />
      <ShortenerPage />
      <Footer />
    </div>
  );
}
