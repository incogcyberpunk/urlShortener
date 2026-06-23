# Snipurl Design Brainstorm

## Three Stylistic Approaches

### 1. **Minimalist Brutalism**
A raw, unpolished aesthetic with stark typography, minimal color, and geometric precision. Feels like a developer's tool—honest and direct.
- **Probability:** 0.06

### 2. **Cyberpunk Neon**
High-contrast dark theme with electric neon accents, glitch effects, and tech-forward vibes. Energetic and visually striking.
- **Probability:** 0.08

### 3. **Soft Gradient Modernism**
Smooth, flowing gradients with rounded forms, soft shadows, and a contemporary tech aesthetic. Approachable and polished.
- **Probability:** 0.03

---

## Selected Approach: **Cyberpunk Neon**

This aligns with the developer identity (incogcyberpunk) and creates a memorable, high-energy experience that stands out from typical utility apps.

### Design Movement
**Cyberpunk + Digital Maximalism** — inspired by 80s/90s hacker aesthetics merged with modern glassmorphism and neon accents.

### Core Principles
1. **High Contrast & Neon Energy** — Electric accent colors against deep dark backgrounds create visual intensity
2. **Geometric Precision** — Sharp lines, grid overlays, and structured layouts reflect technical precision
3. **Layered Depth** — Multiple visual layers (animated background, grid, orbs, content) create dimensionality
4. **Tech-Forward Typography** — Bold, modern typefaces with intentional hierarchy

### Color Philosophy
- **Primary Dark:** Deep navy/charcoal (`oklch(0.12 0.01 265)`) — feels like a terminal
- **Neon Accent:** Electric cyan (`oklch(0.65 0.25 200)`) — unmistakable, energetic
- **Secondary Accent:** Hot magenta/pink (`oklch(0.60 0.20 320)`) — for highlights and CTAs
- **Neutral Foreground:** Off-white/light gray (`oklch(0.92 0.01 65)`) — readable without harshness
- **Emotional Intent:** Feels like stepping into a high-tech command center—powerful, capable, slightly dangerous

### Layout Paradigm
- **Hero Section:** Asymmetric layout with animated background and floating demo animation
- **Form Container:** Centered but with offset accent borders and glowing effects
- **Result Card:** Floating above background with subtle glow and neon border highlights
- **Navigation:** Minimal top nav with theme switcher positioned as a secondary control

### Signature Elements
1. **Neon Borders** — Cyan/magenta glowing borders on interactive elements
2. **Animated Grid Overlay** — Subtle grid pattern that pulses gently
3. **Drifting Orbs** — Three colored orbs (cyan, magenta, purple) that drift slowly behind content
4. **Glitch Accents** — Subtle text shadow/chromatic aberration effects on headings

### Interaction Philosophy
- **Snappy Feedback** — All interactions feel instant and responsive (100–160ms)
- **Glow on Hover** — Buttons and interactive elements glow with neon color on interaction
- **Smooth Transitions** — Form states transition smoothly with opacity and scale
- **Copy Confirmation** — Toast notifications with neon styling confirm user actions

### Animation
- **Orb Drift:** 20–30s slow, continuous drift with opacity variations
- **Grid Pulse:** Subtle 8–12s pulse on grid opacity
- **Button Glow:** 200ms ease-out on hover, scale(0.97) on active
- **Demo Animation:** Smooth typing effect (35ms/char), shrink animation (900ms), reset (400ms)
- **Entrance:** Elements fade in with slight scale-up (0.95 → 1) over 300ms

### Typography System
- **Display Font:** `Space Mono` (bold, monospace) — for headings and branding
- **Body Font:** `Inter` (400/500/600) — for readable body text and UI
- **Hierarchy:** 
  - H1: 48px Space Mono 700, neon cyan
  - H2: 28px Space Mono 600, off-white
  - Body: 14–16px Inter 400, light gray
  - Buttons: 14px Inter 600, uppercase with letter-spacing

### Brand Essence
**Snipurl** — The hacker's URL shortener. For developers who want power and style. *Cyberpunk. Precise. Unforgettable.*

**Personality Adjectives:** Bold, Technical, Energetic

### Brand Voice
- **Headlines:** Direct, punchy, tech-forward (no fluff)
- **CTAs:** Action-oriented, confident ("Shrink It" not "Get Started")
- **Microcopy:** Playful but precise ("Your short URL is ready" not "Success!")

**Example Lines:**
- "Shrink URLs. Own the code."
- "Paste long. Get short. Copy. Done."

### Wordmark & Logo
A bold, geometric mark combining:
- A **forward arrow** (→) merged with a **shortened link icon** (chain)
- Rendered in neon cyan with a subtle magenta shadow for depth
- Monospace/geometric style, no text—pure symbol

### Signature Brand Color
**Neon Cyan** (`oklch(0.65 0.25 200)`) — unmistakably Snipurl, used for borders, accents, and key interactions.

---

## Implementation Notes
- Use CSS variables for all colors to support theme switching (default: dark with neon accents)
- Animated background uses radial gradients + grid overlay + drifting orbs
- All interactive elements have neon glow effects on hover
- Typography relies on Space Mono for headings, Inter for body
- Animations are GPU-optimized (transform + opacity only)
- Respect `prefers-reduced-motion` for accessibility
