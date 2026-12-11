# Model Card — `01 MIRROR`: Reflection & Mirror Studio

**Suite:** Sakura Atelier • The Light Atelier (Grades 10–12 Ray Optics & Optical Instruments)  
**Module ID:** `01 MIRROR`  
**Curriculum Alignment:** CBSE Class X (*Light — Reflection and Refraction*) & CBSE Class XII (*Ray Optics and Optical Instruments* / NCERT Lab Manual)

---

## 1. Coordinate System & Units

| Parameter | Convention |
| --- | --- |
| **Origin** | Mirror pole (vertex) $P = (0, 0)$ |
| **Principal Axis** | Horizontal $x$-axis; incident light propagates left-to-right ($+x$) |
| **Transverse Axis** | Vertical $y$-axis; upward is $+y$, downward is $-y$ |
| **Length Unit** | Centimetres (`cm`) |
| **Angle Unit** | Degrees (`°`) in UI and CSV exports; radians internally in trigonometric routines |

### New Cartesian Sign Convention (NCERT / CBSE)
- All distances are measured from the pole $P(0, 0)$.
- Distances measured **along** the direction of incident light ($+x$, behind the mirror) are **positive ($+$)**.
- Distances measured **opposite** to the direction of incident light ($-x$, in front of the mirror) are **negative ($-$)**.
- Real objects placed in front of the mirror therefore satisfy $u < 0$.
- Heights above the principal axis ($+y$) are **positive ($+$)**; heights below ($-y$) are **negative ($-$)**.
- **Concave mirror:** Center of curvature $C$ and focus $F$ lie in front of the mirror $\implies R < 0,\; f = R/2 < 0$.
- **Convex mirror:** $C$ and $F$ lie behind the mirror $\implies R > 0,\; f = R/2 > 0$.
- **Plane mirror:** Flat limit $|R| \to \infty,\; |f| \to \infty$.

---

## 2. Governing Equations

### Spherical Mirrors (Paraxial Gaussian Regime)
$$\frac{1}{v} + \frac{1}{u} = \frac{1}{f}, \qquad f = \frac{R}{2}, \qquad m = -\frac{v}{u} = \frac{h'}{h}$$

- **Image Nature:**
  - $v < 0$: **Real** image in front of mirror (actual reflected rays converge; can be focused on a screen).
  - $v > 0$: **Virtual** image behind mirror (reflected rays diverge; dashed backward extensions meet at $(v, h')$; cannot be projected onto a screen).
  - $|u - f| < \varepsilon_{\text{afocal}}$ ($\varepsilon_{\text{afocal}} = 10^{-6}\text{ cm}$): **Afocal / Collimated** regime (reflected rays emerge parallel; image forms at infinity).

### Plane Mirror & $2\alpha$ Rotation Theorem
- **Reflection Law:** $\theta_i = \theta_r$ measured from the local surface normal $\hat{n}$, with incident ray, reflected ray, and normal coplanar.
- **Rotation Theorem:** Keeping the incident beam fixed and rotating the plane mirror by angle $\alpha$ rotates the surface normal by $\alpha$ and the reflected beam by $2\alpha$:
  $$\Delta \theta_{\text{reflected}} = 2\alpha$$
- **Object–Image Relation (vertical plane mirror $\alpha = 0^\circ$):**
  $$v = -u, \qquad m = +1, \qquad h' = h$$
  For a tilted plane mirror passing through $P(0, 0)$ with unit normal $\hat{n}$, the virtual image point $\mathbf{q}'$ is the exact Euclidean reflection of object point $\mathbf{q}$ across the mirror plane:
  $$\mathbf{q}' = \mathbf{q} - 2(\mathbf{q} \cdot \hat{n})\hat{n}$$

### Focusing Screen & Geometric Blur Circle
- A movable frosted screen at $x_s < 0$ intercepts rays in front of the mirror.
- For a **real** image ($v < 0$, non-afocal), the paraxial geometric blur diameter on the screen is:
  $$B = D_{\text{eff}} \cdot \left|1 - \frac{x_s}{v}\right|$$
  where $D_{\text{eff}}$ is the unobstructed aperture diameter.
- For a **virtual** image ($v > 0$) or **afocal** beam, `canProjectOnScreen = false` and no sharp image can form on the screen at any position $x_s < 0$.

---

## 3. Physical Domain Limits & Defaults

| Control | Domain | Default |
| --- | --- | --- |
| Object position $u$ | $[-60, -2]\text{ cm}$ | $-30\text{ cm}$ |
| Object height $h$ | $[1.0, 6.0]\text{ cm}$ | $3.5\text{ cm}$ |
| Focal length magnitude $|f|$ (spherical) | $[5.0, 25.0]\text{ cm}$ | $10.0\text{ cm}$ ($R = \pm 20\text{ cm}$) |
| Mirror aperture diameter $D$ | $[6.0, 20.0]\text{ cm}$ | $14.0\text{ cm}$ (clamped to $\le 1.8 |R|$) |
| Focusing screen position $x_s$ | $[-60, -1]\text{ cm}$ | $-15\text{ cm}$ |
| Plane mirror pivot angle $\alpha$ | $[-35^\circ, +35^\circ]$ | $0^\circ$ |
| Plane laser incident angle $i_0$ | $[0^\circ, 65^\circ]$ | $30^\circ$ |
| Aperture mask (`coverMode`) | `none` \| `bottom-half` \| `top-half` | `none` |

---

## 4. Assumptions, Exact vs. Paraxial Tracing & Degenerate Regimes

1. **Paraxial Conjugate + Exact Aperture Clipping:** The primary conjugate $(v, h', m)$ follows the exact NCERT paraxial mirror equation. Each ray checks intersection with the mirror's finite aperture $[-D/2, +D/2]$ and optional half-mirror mask; out-of-aperture or occluded rays are flagged `clipped: true` / `blockedByMask: true` and are never reflected off empty space.
2. **Optional Exact Spherical Ray Trace (Grade 12 Enrichment):** Learners can switch ray tracing from `paraxial` (thin vertex plane / textbook principal rays) to `exact-spherical` (analytic ray–circle intersection on $(x - R)^2 + y^2 = R^2$ with exact vector reflection $\mathbf{d}_r = \mathbf{d}_i - 2(\mathbf{d}_i \cdot \hat{n})\hat{n}$) to observe marginal-ray spherical aberration at wide apertures.
3. **Ray Classification:** Every ray segment is tagged as `actual` (solid line, in front of reflective surface) or `virtual-extension` (dashed line, geometric backward extension behind the mirror).
4. **Boundary & Degenerate Safeguards:**
   - Focal singularity ($u = f$): explicitly detected; returns `isAfocal: true`, `v: Infinity`, finite parallel reflected ray directions, zero `NaN` values.
   - Normal incidence ($i = 0^\circ$ or principal $C$-ray): reflects anti-parallel along incident path ($\theta_r = \theta_i = 0^\circ$).
   - Flat limit ($|R| \ge 10^6\text{ cm}$): seamlessly reduces to plane mirror behavior ($v = -u,\; m = +1$).
   - Half-mirror cover: cuts transmitted ray flux (`fluxFraction = 0.5`) while leaving image position $v$ and height $h'$ unchanged, directly addressing a core CBSE misconception.

---

## 5. Independent Verification Oracles

All numerical checks in `src/physics/__tests__/mirrorSolver.test.ts` must pass independently of the UI/3D renderer before packaging:

1. **Concave ($f = -10\text{ cm}$):**
   - $u = -30 \implies v = -15\text{ cm},\; m = -0.5$ (real, inverted, diminished)
   - $u = -20 \implies v = -20\text{ cm},\; m = -1.0$ (real, inverted, same size)
   - $u = -5 \implies v = +10\text{ cm},\; m = +2.0$ (virtual, upright, magnified)
   - $u = -10 \implies$ afocal (`isAfocal: true`, parallel reflected rays, no `NaN`)
2. **Convex ($f = +10\text{ cm}$):**
   - $u = -30 \implies v = +7.5\text{ cm},\; m = +0.25$ (virtual, upright, diminished, `canProjectOnScreen: false`)
3. **Plane Mirror:**
   - $u = -12 \implies v = +12\text{ cm},\; m = +1.0$ (virtual, upright, same size)
   - Law of reflection $i = r$ and $2\alpha$ rotation law verified across arbitrary incident & mirror tilt angles.
4. **Boundary & Degenerate Checks:** focal singularity, normal incidence ($i = 0^\circ$), flat limit $|R| \to \infty$, finite aperture clipping, half-mirror occlusion flux vs. invariant conjugate, and real vs. virtual ray classification.
