import { Link } from "wouter";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { AnimatedBackground } from "@/components/AnimatedBackground";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

/**
 * About Page
 * Information about Snipurl
 */
export default function About() {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <AnimatedBackground />
      <Header />

      <main className="flex-1 py-12">
        <div className="max-w-2xl mx-auto px-4">
          {/* Back Button */}
          <Link href="/" className="inline-flex items-center gap-2 text-primary hover:text-accent transition-colors mb-8">
            <ArrowLeft className="w-4 h-4" />
            Back to Shortener
          </Link>

          {/* Content */}
          <article className="bg-card/50 backdrop-blur-sm border border-border rounded-lg p-8 space-y-6">
            <div>
              <h1 className="text-4xl font-bold text-primary mb-2">
                About Snipurl
              </h1>
              <p className="text-foreground/70">
                The hacker's URL shortener. Fast, powerful, and unapologetically cyberpunk.
              </p>
            </div>

            <div className="h-px bg-border" />

            <section>
              <h2 className="text-2xl font-bold text-foreground mb-3">
                What is Snipurl?
              </h2>
              <p className="text-foreground/80 leading-relaxed">
                Snipurl is a minimalist URL shortener designed for developers who want simplicity without compromise. Paste a long URL, get a short one instantly. Optionally customize the code. Copy, open, or delete—that's it.
              </p>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-foreground mb-3">
                Features
              </h2>
              <ul className="space-y-2 text-foreground/80">
                <li className="flex gap-3">
                  <span className="text-primary">→</span>
                  <span>Auto-generate short codes or create custom ones</span>
                </li>
                <li className="flex gap-3">
                  <span className="text-primary">→</span>
                  <span>Multi-theme support with light/dark modes</span>
                </li>
                <li className="flex gap-3">
                  <span className="text-primary">→</span>
                  <span>Copy, open, or delete URLs instantly</span>
                </li>
                <li className="flex gap-3">
                  <span className="text-primary">→</span>
                  <span>Cyberpunk neon design with animated background</span>
                </li>
                <li className="flex gap-3">
                  <span className="text-primary">→</span>
                  <span>Built with React, TypeScript, and Tailwind CSS</span>
                </li>
              </ul>
            </section>

            <section>
              <h2 className="text-2xl font-bold text-foreground mb-3">
                Built By
              </h2>
              <p className="text-foreground/80">
                Snipurl is built with ❤️ by{" "}
                <a
                  href="https://github.com/incogcyberpunk"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:text-accent transition-colors font-bold"
                >
                  incogcyberpunk
                </a>
              </p>
            </section>

            <div className="h-px bg-border" />

            <div className="flex gap-3">
              <Link href="/" className="flex-1">
                <Button className="w-full neon-glow">
                  Back to Shortener
                </Button>
              </Link>
            </div>
          </article>
        </div>
      </main>

      <Footer />
    </div>
  );
}
