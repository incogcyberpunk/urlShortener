import { useEffect, useState } from "react";
import { getApiHost } from "@/lib/api";

/**
 * ShrinkDemo Component
 * Decorative looping animation showing URL shortening process
 * Fully dynamic: derives host from API base URL, generates random short codes
 */
export function ShrinkDemo() {
  const [displayLongUrl, setDisplayLongUrl] = useState("");
  const [displayShortUrl, setDisplayShortUrl] = useState("");
  const [phase, setPhase] = useState<"typing" | "shrinking" | "showing" | "reset">("typing");

  const SAMPLE_URLS = [
    "https://incogcyberpunk.dev",
    "https://github.com/incogcyberpunk",
    "https://linkedin.com/in/incogcyberpunk",
  ];

  const generateShortCode = (): string => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let code = "";
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  useEffect(() => {
    const apiHost = getApiHost();
    let currentUrlIndex = 0;
    let charIndex = 0;

    const runCycle = async () => {
      const longUrl = SAMPLE_URLS[currentUrlIndex];
      const shortCode = generateShortCode();
      const shortUrl = `${apiHost}/${shortCode}`;

      // Phase 1: Type long URL (35ms per character)
      setPhase("typing");
      setDisplayLongUrl("");
      setDisplayShortUrl("");
      charIndex = 0;

      const typeInterval = setInterval(() => {
        if (charIndex < longUrl.length) {
          setDisplayLongUrl(longUrl.substring(0, charIndex + 1));
          charIndex++;
        } else {
          clearInterval(typeInterval);
          // Move to shrinking phase
          setPhase("shrinking");
          setTimeout(() => {
            // Phase 2: Show short URL (900ms shrink animation)
            setDisplayShortUrl(shortUrl);
            setPhase("showing");

            // Phase 3: Hold short URL (2200ms)
            setTimeout(() => {
              setPhase("reset");
              // Phase 4: Reset (400ms)
              setTimeout(() => {
                currentUrlIndex = (currentUrlIndex + 1) % SAMPLE_URLS.length;
                runCycle();
              }, 400);
            }, 2200);
          }, 900);
        }
      }, 35);
    };

    runCycle();
  }, []);

  return (
    <div className="mb-12 relative">
      {/* Demo Container */}
      <div className="max-w-2xl mx-auto px-4">
        <div className="bg-card/50 backdrop-blur-sm border border-border rounded-lg p-6 neon-border">
          {/* Long URL Display */}
          <div className="mb-4">
            <p className="text-xs text-muted-foreground mb-2">Original URL</p>
            <div className="font-mono text-sm text-foreground break-all min-h-6">
              {displayLongUrl}
              {phase === "typing" && <span className="animate-pulse">|</span>}
            </div>
          </div>

          {/* Divider */}
          <div className="flex items-center gap-2 my-4">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs text-primary">SHRINK</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          {/* Short URL Display - Now with animation */}
          <div>
            <p className="text-xs text-muted-foreground mb-2">Short URL</p>
            <div
              className={`font-mono text-sm text-primary font-bold transition-all duration-300 ${
                phase === "showing" ? "animate-short-url-appear" : ""
              }`}
              style={{
                opacity: phase === "showing" || phase === "reset" ? 1 : 0,
                transform:
                  phase === "showing" || phase === "reset"
                    ? "scale(1)"
                    : "scale(0.8)",
              }}
            >
              {displayShortUrl || "..."}
            </div>
          </div>
        </div>
      </div>

      {/* Animated dots indicator */}
      <div className="flex justify-center gap-2 mt-6">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="w-2 h-2 rounded-full bg-primary transition-opacity duration-300"
            style={{
              opacity:
                phase === "typing"
                  ? i === 0
                    ? 1
                    : 0.3
                  : phase === "shrinking"
                    ? i === 1
                      ? 1
                      : 0.3
                    : i === 2
                      ? 1
                      : 0.3,
            }}
          />
        ))}
      </div>
    </div>
  );
}
