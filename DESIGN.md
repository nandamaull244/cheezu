# DESIGN.md: Cheezu Studio Online Direction

Reading this as: Web photo booth & studio app for Indonesian Gen-Z, couples, and event guests, in a warm Korean-cafe paper-tactile visual language.

**Dials:** `ENERGY 2 / RHYTHM 2 / MOTION 1`

## 1. Visual Identity & Core Palette (R-29)
- **Canvas (`--bg-canvas`)**: `#FAF6F0` (Warm Cream, primary paper ground)
- **Surface (`--bg-surface`)**: `#FFFDF9` (Butter White, elevated frame & card surface)
- **Primary Ink & Border (`--ink-primary`)**: `#4A3B32` (Warm Caramel Brown, headings, body, crisp `2px` ink borders)
- **Secondary Ink (`--ink-secondary`)**: `#8C7A6B` (Muted Cocoa, helper labels)
- **Primary Accent (`--accent-cheddar`)**: `#F59E0B` (Cheddar Yellow, primary CTA & active highlight)
- **Supporting Brand Accents**: `#84A98C` (Matcha Green, free/connected badges) & `#F28482` (Strawberry Pink, secondary edit/LDR moments)
- **Tactile Shadow (`--shadow-warm`)**: `#E6D8C5` (`0 6px 0 #E6D8C5` reserved for focal hero card, primary shutter/CTAs, and active preview; secondary cards stay flat on the ground plane per R-12).

## 2. Typography (R-06)
- **Display & Headings**: `Fraunces` (rounded editorial warmth matching Korean photo studio branding).
- **UI & Body**: `Plus Jakarta Sans` (clear legibility on Indonesian microcopy across desktop & mobile).

## 3. Structural Rhythm & Motion (R-05, R-11, R-19)
- **RHYTHM 2**: Hero split-screen -> Optional CMS Promo/Campaign strip -> Photo-filled Frame Showcase -> Asymmetric 2-column Workflow + Event Highlight -> Compact Footer. Avoid uniform multi-card stacks.
- **Radius Hierarchy**: Cards `16px-32px`, inputs `12px-16px`, primary action pills `9999px` only on buttons/status badges.
- **MOTION 1**: Emil Kowalski motion discipline (`--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`, `--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1)`). Tactile press `140ms`, drawers/modals `200-240ms` entering from `scale(0.96)` or `translateY(10px)` via `@starting-style`, hover lift gated to `@media (hover: hover) and (pointer: fine)`, no endless loops, and gentle opacity-only fallback for `prefers-reduced-motion: reduce`.
