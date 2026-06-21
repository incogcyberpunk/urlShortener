/**
 * Animated Background Component
 * Fixed background with radial gradients, grid overlay, and drifting orbs
 * Design: Cyberpunk neon with layered depth
 */
export function AnimatedBackground() {
  return (
    <div className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
      {/* Layer 1: Radial Gradient Washes */}
      <div
        className="absolute inset-0"
        style={{
          background: `
            radial-gradient(ellipse at top left, color-mix(in oklch, var(--primary) 22%, transparent), transparent 60%),
            radial-gradient(ellipse at bottom right, color-mix(in oklch, var(--accent) 28%, transparent), transparent 55%),
            var(--background)
          `,
        }}
      />

      {/* Layer 2: Grid Overlay */}
      <div
        className="absolute inset-0 animate-grid-pulse"
        style={{
          backgroundImage: `
            linear-gradient(0deg, color-mix(in oklch, var(--foreground) 10%, transparent) 1px, transparent 1px),
            linear-gradient(90deg, color-mix(in oklch, var(--foreground) 10%, transparent) 1px, transparent 1px)
          `,
          backgroundSize: "50px 50px",
          maskImage: "radial-gradient(ellipse at center, black, transparent 70%)",
        }}
      />

      {/* Layer 3: Drifting Orbs - Now more visible */}
      {/* Orb A - Cyan */}
      <div
        className="absolute rounded-full blur-3xl animate-orb-a"
        style={{
          top: "-10%",
          left: "-5%",
          width: "600px",
          height: "600px",
          background: "color-mix(in oklch, var(--primary) 50%, transparent)",
          opacity: 0.5,
        }}
      />

      {/* Orb B - Magenta */}
      <div
        className="absolute rounded-full blur-3xl animate-orb-b"
        style={{
          bottom: "-10%",
          right: "-5%",
          width: "500px",
          height: "500px",
          background: "color-mix(in oklch, var(--accent) 50%, transparent)",
          opacity: 0.4,
        }}
      />

      {/* Orb C - Purple/Mixed */}
      <div
        className="absolute rounded-full blur-3xl animate-orb-c"
        style={{
          top: "20%",
          right: "-10%",
          width: "550px",
          height: "550px",
          background:
            "color-mix(in oklch, color-mix(in oklch, var(--primary) 50%, var(--accent)) 50%, transparent)",
          opacity: 0.35,
        }}
      />
    </div>
  );
}
