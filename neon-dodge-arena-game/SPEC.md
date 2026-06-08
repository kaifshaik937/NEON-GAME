# Neon Dodge Arena - Game Specification

## Concept & Vision

A hypnotic survival arena where players control a glowing orb, weaving through procedurally generated bullet patterns. The game captures the tension between danger and flow state — near-misses trigger satisfying visual feedback and build the slow-motion meter, creating a risk-reward loop where aggressive dodging is rewarded. The attract mode draws players in with its mesmerizing neon ballet before they take control.

## Design Language

### Aesthetic Direction
Synthwave arcade aesthetic — deep space black background with intense neon trails, bloom effects, and CRT-style scan lines. Think Geometry Wars meets Hyper Light Drifter.

### Color Palette
- **Background**: `#0a0a0f` (deep void)
- **Player Core**: `#00ffff` (cyan)
- **Player Glow**: `#00ccff` (lighter cyan)
- **Bullet Primary**: `#ff0066` (hot pink)
- **Bullet Secondary**: `#ff6600` (orange)
- **Slow-mo Active**: `#ffff00` (electric yellow)
- **Combo Text**: `#00ff66` (neon green)
- **UI Accent**: `#9933ff` (purple)
- **Danger Zone**: `#ff0033` (red)

### Typography
- **Primary**: 'Orbitron' (Google Font) - futuristic, geometric
- **Fallback**: 'Courier New', monospace

### Motion Philosophy
- Player orb has smooth momentum-based movement with slight drift
- Bullets leave fading trail effects (ghosting)
- Slow-motion triggers screen-wide desaturation shift with yellow tint
- Near-miss triggers screen shake + ring pulse effect
- Combo numbers pop and fade with scale animation
- Attract mode has fluid, hypnotic movement patterns

## Layout & Structure

### Screen Composition
- **Play Area**: Full viewport arena with subtle grid lines
- **HUD Top-Left**: Score + High Score
- **HUD Top-Right**: Slow-mo meter (horizontal bar with glow)
- **HUD Bottom-Center**: Combo counter + multiplier
- **Center Overlay**: "PRESS SPACE TO START" / Game Over state

### Visual Layers (back to front)
1. Grid background with subtle parallax
2. Bullet trails (fading)
3. Bullets (glowing cores)
4. Player trail
5. Player orb
6. Near-miss effect rings
7. HUD elements
8. Screen effects (shake, flash, scanlines)

## Features & Interactions

### Player Orb
- Controlled via mouse position (orb follows cursor smoothly)
- WASD optional for keyboard players
- 20px radius glowing orb with pulsing core
- Collision detection uses 15px radius (forgiving hitbox)
- Trail effect: last 10 positions rendered with fading opacity

### Procedural Bullet Patterns
Patterns rotate through phases, each with unique behavior:

1. **Radial Burst**: 16-32 bullets spawn from center, expanding outward
2. **Spiral Arms**: Rotating spiral pattern, 3-5 arms
3. **Wall Sweep**: Horizontal/vertical lines scrolling across
4. **Targeted Stream**: Bullets aimed at player's current position
5. **Orbiters**: Small bullets circling the arena edge
6. **Flower Pattern**: Expanding petals from center points

**Difficulty Scaling**: 
- Patterns become denser over time
- Speed increases every 30 seconds
- Multiple patterns can overlap at higher difficulties

### Slow-Motion Meter
- Meter fills when bullets pass within 50px of player (near-miss)
- Each near-miss adds 5% charge
- At 100%, press SPACE to activate slow-mo
- Slow-mo lasts 5 seconds, drains meter over time
- While active: bullets move at 25% speed, player moves at 100%
- Visual: screen tints yellow, bullets leave longer trails

### Near-Miss Combo System
- Consecutive near-misses within 1 second build combo
- Combo multiplier: 1x → 2x → 3x → 5x → 10x
- Score per near-miss: 100 × multiplier
- Missing a near-miss (bullet passes >80px) resets combo
- Getting hit resets combo to 0

### Attract Mode
- Auto-plays when game loads or after game over (3 second delay)
- Player orb follows a smooth, pre-recorded Lissajous curve pattern
- "ATTRACT MODE" text pulses in corner
- Simulated near-misses trigger combo displays
- Any input (mouse move, keypress, click) transitions to player control
- Transition: smooth blend from auto-path to player input

### Game States
1. **Attract**: Automated demo, waiting for input
2. **Playing**: Active gameplay
3. **Slow-Mo**: Time dilation active
4. **Game Over**: Death animation, score display, restart prompt

## Component Inventory

### Player Orb
- States: Normal (cyan glow), Slow-Mo (yellow tint), Invulnerable (white flash on spawn)
- 20px radius, pulsing animation (scale 1.0 → 1.1 over 500ms)
- Trail: 10 ghost images, opacity 1.0 → 0.1

### Bullets
- Circular, 8px radius core with 16px glow
- Color based on pattern type
- Trail: 5 ghost images
- States: Active, Destroyed (fade out over 100ms)

### Slow-Mo Meter
- 200px × 16px horizontal bar
- Empty: dark purple `#1a0020`
- Filled: gradient yellow to cyan
- Full: pulsing glow effect
- Active: draining animation with spark effect

### Combo Display
- Large number with "×" multiplier suffix
- Pop animation on increment (scale 1.0 → 1.3 → 1.0)
- Color shifts through green → yellow → pink → cyan as multiplier increases
- Fade out 2 seconds after last combo gain

### Near-Miss Ring
- Expanding circle from bullet position
- Cyan color, 0 → 100px radius over 500ms
- Opacity 0.8 → 0

## Technical Approach

### Framework
- React with TypeScript
- Vite for build
- Tailwind CSS for styling
- RequestAnimationFrame game loop
- Canvas API for rendering (performance)

### Architecture
- `useGameLoop` hook for 60fps update/render cycle
- `useInput` hook for mouse/keyboard tracking
- Game state managed via useReducer
- Bullets stored in typed array for performance
- Pattern generators as pure functions returning bullet spawn data

### Key Implementation Details
- Canvas scaled for device pixel ratio (crisp rendering)
- Collision detection every frame with spatial optimization
- Trail effects using circular buffer of positions
- Attract mode path defined as parametric curve sampled at 60fps