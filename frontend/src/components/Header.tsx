import { Link } from "wouter";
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
        <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          {/* Neon Cyan → Magenta Symbol */}
          <div className="w-8 h-8 rounded-sm bg-gradient-to-br from-primary to-accent flex items-center justify-center font-bold text-primary-foreground text-lg">
            →
          </div>
          <span className="text-lg font-bold text-foreground hidden sm:inline">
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

          {/* Theme Switcher */}
          <ThemeSwitcher />
        </nav>
      </div>
    </header>
  );
}
