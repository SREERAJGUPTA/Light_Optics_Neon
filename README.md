# 01 MIRROR — Reflection & Mirror Studio

**Suite:** Sakura Atelier • The Light Atelier (Grades 10–12 Ray Optics & Optical Instruments)  
**Module:** Standalone `01 MIRROR` Vertical Slice (Zero Runtime CDNs • Offline-Ready Static Production Build)

---

## What's Inside

An interactive ray-optics laboratory designed for **CBSE Class X** (*Light — Reflection and Refraction*) and **CBSE Class XII** (*Ray Optics and Optical Instruments* / NCERT Lab Manual):

- **Pure TypeScript Optical Solver (`src/physics/`)** — New Cartesian sign convention ($1/v + 1/u = 1/f$, $m = -v/u$, $f = R/2$), plane mirror reflection ($i = r$) and $2\alpha$ rotation theorem, finite-aperture clipping, half-mirror occlusion flux modeling, geometric screen blur circle $B = D_{\text{eff}} |1 - x_s/v|$, and optional exact spherical arc tracing with longitudinal spherical aberration.
- **2D Precision Scientific View (`OpticalStage2D.tsx`)** — 1:1 Euclidean SVG optical bench with direct drag manipulation of the illuminated arrow object, movable frosted-glass focusing screen, rotatable plane-mirror laser goniometer, interactive similar-triangles derivation overlay ($\triangle A'B'P \sim \triangle ABP$ & $\triangle A'B'F \sim \triangle MPF$), and full keyboard accessibility (`Arrow` / `Shift+Arrow`).
- **3D Sakura Atelier Bench (`OpticalStage3D.tsx`)** — Tactile Three.js / React Three Fiber optical bench (maple tabletop, twin brass rails, reflective spherical/pivoting mirrors, glowing object arrow, frosted focusing screen with live blur/intensity projection, solid actual rays & dashed virtual extensions) synced to the exact same state across 2D ↔ 3D switches.
- **Four Learning Modes & Dual-Tier Progression:**
  - **Grade 10 Foundation** vs. **Grade 12 Board & Depth** toggle.
  - **Explore:** Hands-on apparatus controls, ray toggles, aperture mask (half-mirror myth buster), and live Frosted Screen preview.
  - **Explain:** Dual-tier concept cards, clickable 6-zone image formation table, interactive 4-step similar-triangles mirror formula proof, and live `1/v vs 1/u` & `v vs u` graphs.
  - **Investigate:** 4 physics-verified inquiry missions (`i = r` & `2α` rotation, 3 concave real conjugates, convex non-projection proof, similar-triangles + half-mirror test) plus 4 conceptual misconception checks.
  - **Teacher:** 9 CBSE/NCERT oracle presets, live graphs, screen focus helper, and observation log manager with **CSV export** (`01_mirror_observations.csv`).

---

## Independent Verification Oracles (`npm test`)

All numerical checks in `src/physics/__tests__/mirrorSolver.test.ts` run independently of the UI/3D renderer:

- **Concave ($f = -10\text{ cm}$):**
  - $u = -30 \to v = -15,\; m = -0.5$ (real, inverted, diminished; sharp focus on screen at $x_s = -15\text{ cm}$)
  - $u = -20 \to v = -20,\; m = -1$ (real, inverted, same size)
  - $u = -5 \to v = +10,\; m = +2$ (virtual, upright, magnified; `canProjectOnScreen = false`)
  - $u = -10 \to$ afocal / collimated (`isAfocal = true`, parallel reflected rays, zero `NaN`)
- **Convex ($f = +10\text{ cm}$):**
  - $u = -30 \to v = +7.5,\; m = +0.25$ (virtual, upright, diminished; `canProjectOnScreen = false`)
- **Plane Mirror:**
  - $u = -12 \to v = +12,\; m = +1$
  - Law of reflection $i = r$ and $2\alpha$ rotation law verified across tilt angles $\alpha$
- **Boundary & Degenerate Checks:** normal incidence ($i = r = 0^\circ$), flat curvature limit $|R| \to \infty$, finite aperture clipping, half-mirror occlusion flux vs. invariant conjugate, solid actual vs. dashed virtual ray classification, and exact spherical longitudinal aberration.

See [`MODEL_CARD.md`](./MODEL_CARD.md) for the complete coordinate system, domain limits, and mathematical specification.

---

## Local Development & Offline Static Build

```bash
# Install dependencies
npm install

# Run independent numerical verification oracle tests (Vitest)
npm test

# Type-check TypeScript
npm run typecheck

# Start local development server
npm run dev

# Build self-contained static production bundle into ./dist (zero runtime CDNs)
npm run build

# Preview production static bundle locally
npm run preview
```

All assets, Three.js geometries, materials, and typography are self-contained inside `dist/` with relative paths (`base: './'`) and zero runtime CDN requests.
