/**
 * Footer Component
 * Branding and attribution
 * Design: Minimal cyberpunk footer with neon accent
 */
export function Footer() {
  return (
    <footer className="mt-auto border-t border-border/50 py-6 bg-background/50 backdrop-blur-sm">
      <div className="mx-auto max-w-5xl px-4 text-center text-xs text-muted-foreground">
        <p>
          Built with{" "}
          <span className="text-primary animate-pulse">❤️</span> by{" "}
          <a
            href="https://github.com/incogcyberpunk"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-primary hover:text-accent transition-colors"
          >
            incogcyberpunk
          </a>
        </p>
      </div>
    </footer>
  );
}
