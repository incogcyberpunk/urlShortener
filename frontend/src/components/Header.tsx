import { Link } from "wouter";
import { Github } from "lucide-react";
import { ThemeSwitcher } from "./ThemeSwitcher";

/**
 * Header Component
 * Logo + navigation + theme switcher
 * Design: Minimal top nav with neon accents
 */
export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/50 backdrop-blur-sm bg-background/80">
      <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
        {/* Logo & Brand */}
        <Link href="/" className="brand-logo flex items-center gap-2 transition-opacity">
          {/* Neon Cyan → Magenta Symbol */}
          <div className="brand-arrow w-8 h-8 rounded-sm bg-gradient-to-br from-primary to-accent flex items-center justify-center font-bold text-primary-foreground text-lg">
            →
          </div>
          <span className="animate-brand-appear brand-shimmer text-lg font-bold hidden sm:inline">
            Snipurl
          </span>
        </Link>

        {/* Navigation Links */}
        <nav className="flex items-center gap-6">
          <Link href="/" className="text-sm text-foreground/70 hover:text-primary transition-colors">
            Shorten
          </Link>
          <Link href="/about" className="text-sm text-foreground/70 hover:text-primary transition-colors">
            About
          </Link>

          {/* GitHub Link */}
          <a
            href="https://github.com/incogcyberpunk/urlShortener"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="View source on GitHub"
            className="text-foreground/70 hover:text-primary transition-colors"
          >
            <Github className="w-5 h-5" />
          </a>

          {/* Theme Switcher */}
          <ThemeSwitcher />
        </nav>
      </div>
    </header>
  );
}
