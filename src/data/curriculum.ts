import type { ApertureCoverMode, ImageZoneId, MirrorType, PlaneSubMode } from '../physics';

export interface StudioPreset {
  id: string;
  title: string;
  subtitle: string;
  tier: 'grade-10' | 'grade-12';
  mirrorType: MirrorType;
  planeSubMode?: PlaneSubMode;
  focalMagnitudeCm: number;
  objectXCm: number;
  objectHeightCm: number;
  screenXCm: number;
  planeTiltDeg?: number;
  baseIncidenceDeg?: number;
  apertureCover?: ApertureCoverMode;
  oracleExpectation: string;
}

export const STUDIO_PRESETS: StudioPreset[] = [
  {
    id: 'concave-beyond-c',
    title: 'Concave: Beyond C (u = −30 cm)',
    subtitle: 'Real, inverted, diminished image between F and C',
    tier: 'grade-10',
    mirrorType: 'concave',
    focalMagnitudeCm: 10,
    objectXCm: -30,
    objectHeightCm: 3.5,
    screenXCm: -15,
    oracleExpectation: 'f = −10 cm, u = −30 cm → v = −15 cm, m = −0.5',
  },
  {
    id: 'concave-at-c',
    title: 'Concave: At C (u = −20 cm)',
    subtitle: 'Real, inverted, same-size image at C',
    tier: 'grade-10',
    mirrorType: 'concave',
    focalMagnitudeCm: 10,
    objectXCm: -20,
    objectHeightCm: 3.5,
    screenXCm: -20,
    oracleExpectation: 'f = −10 cm, u = −20 cm → v = −20 cm, m = −1.0',
  },
  {
    id: 'concave-between-c-f',
    title: 'Concave: Between C & F (u = −15 cm)',
    subtitle: 'Real, inverted, magnified image beyond C',
    tier: 'grade-10',
    mirrorType: 'concave',
    focalMagnitudeCm: 10,
    objectXCm: -15,
    objectHeightCm: 3.0,
    screenXCm: -30,
    oracleExpectation: 'f = −10 cm, u = −15 cm → v = −30 cm, m = −2.0',
  },
  {
    id: 'concave-at-f',
    title: 'Concave: At Focus F (u = −10 cm)',
    subtitle: 'Afocal / collimated beam — headlamp reflector',
    tier: 'grade-12',
    mirrorType: 'concave',
    focalMagnitudeCm: 10,
    objectXCm: -10,
    objectHeightCm: 3.5,
    screenXCm: -25,
    oracleExpectation: 'f = −10 cm, u = −10 cm → Afocal (v → ∞, parallel rays)',
  },
  {
    id: 'concave-between-f-p',
    title: 'Concave: Inside F (u = −5 cm)',
    subtitle: 'Virtual, upright, magnified — dentist / shaving mirror',
    tier: 'grade-10',
    mirrorType: 'concave',
    focalMagnitudeCm: 10,
    objectXCm: -5,
    objectHeightCm: 3.0,
    screenXCm: -15,
    oracleExpectation: 'f = −10 cm, u = −5 cm → v = +10 cm, m = +2.0 (virtual)',
  },
  {
    id: 'convex-standard',
    title: 'Convex: Rear-View Mirror (u = −30 cm)',
    subtitle: 'Virtual, upright, diminished — cannot focus on screen',
    tier: 'grade-10',
    mirrorType: 'convex',
    focalMagnitudeCm: 10,
    objectXCm: -30,
    objectHeightCm: 4.0,
    screenXCm: -15,
    oracleExpectation: 'f = +10 cm, u = −30 cm → v = +7.5 cm, m = +0.25',
  },
  {
    id: 'plane-object',
    title: 'Plane Mirror: Object & Virtual Image',
    subtitle: 'Equal distance behind mirror, m = +1, lateral inversion',
    tier: 'grade-10',
    mirrorType: 'plane',
    planeSubMode: 'object-image',
    focalMagnitudeCm: 10,
    objectXCm: -12,
    objectHeightCm: 3.5,
    screenXCm: -15,
    planeTiltDeg: 0,
    oracleExpectation: 'u = −12 cm → v = +12 cm, m = +1.0',
  },
  {
    id: 'plane-2alpha',
    title: 'Plane Goniometer: 2α Rotation Law',
    subtitle: 'Rotate mirror by α = +15° → reflected ray rotates by 30°',
    tier: 'grade-12',
    mirrorType: 'plane',
    planeSubMode: 'goniometer',
    focalMagnitudeCm: 10,
    objectXCm: -12,
    objectHeightCm: 3.5,
    screenXCm: -15,
    baseIncidenceDeg: 30,
    planeTiltDeg: 15,
    oracleExpectation: 'i₀ = 30°, α = +15° → i = r = 45°, Δθ_ref = 2α = 30°',
  },
  {
    id: 'half-mirror-myth',
    title: 'Misconception Demo: Half-Covered Mirror',
    subtitle: 'Bottom half masked — full inverted image persists at 50% brightness',
    tier: 'grade-12',
    mirrorType: 'concave',
    focalMagnitudeCm: 10,
    objectXCm: -30,
    objectHeightCm: 3.5,
    screenXCm: -15,
    apertureCover: 'bottom-half',
    oracleExpectation: 'v = −15 cm, m = −0.5 unchanged; flux = 50%',
  },
];

export interface ZoneGuideEntry {
  zoneId: ImageZoneId;
  mirrorType: MirrorType;
  objectPosition: string;
  imagePosition: string;
  size: string;
  nature: string;
  application: string;
  presetId: string;
}

export const CONCAVE_CONVEX_ZONE_TABLE: ZoneGuideEntry[] = [
  {
    zoneId: 'concave-beyond-C',
    mirrorType: 'concave',
    objectPosition: 'Beyond C (|u| > 2|f|)',
    imagePosition: 'Between F and C',
    size: 'Diminished (|m| < 1)',
    nature: 'Real & Inverted',
    application: 'Reflecting telescope primary (near-distant object)',
    presetId: 'concave-beyond-c',
  },
  {
    zoneId: 'concave-at-C',
    mirrorType: 'concave',
    objectPosition: 'At C (u = 2f)',
    imagePosition: 'At C (v = 2f)',
    size: 'Same size (m = −1)',
    nature: 'Real & Inverted',
    application: 'Optical bench calibration & radius-of-curvature check',
    presetId: 'concave-at-c',
  },
  {
    zoneId: 'concave-between-C-F',
    mirrorType: 'concave',
    objectPosition: 'Between C and F',
    imagePosition: 'Beyond C',
    size: 'Magnified (|m| > 1)',
    nature: 'Real & Inverted',
    application: 'Floodlights & theatre slide reflectors',
    presetId: 'concave-between-c-f',
  },
  {
    zoneId: 'concave-at-F',
    mirrorType: 'concave',
    objectPosition: 'At Focus F (u = f)',
    imagePosition: 'At Infinity (Afocal)',
    size: 'Infinitely magnified',
    nature: 'Parallel beam',
    application: 'Car headlights, searchlights, torch reflectors',
    presetId: 'concave-at-f',
  },
  {
    zoneId: 'concave-between-F-P',
    mirrorType: 'concave',
    objectPosition: 'Between F and P (|u| < |f|)',
    imagePosition: 'Behind mirror (v > 0)',
    size: 'Magnified (m > +1)',
    nature: 'Virtual & Upright',
    application: 'Dentist mirror, shaving / makeup mirror',
    presetId: 'concave-between-f-p',
  },
  {
    zoneId: 'convex-finite',
    mirrorType: 'convex',
    objectPosition: 'Any finite distance in front',
    imagePosition: 'Between P and F behind mirror',
    size: 'Diminished (0 < m < +1)',
    nature: 'Virtual & Upright',
    application: 'Vehicle rear-view mirror & blind-corner safety mirror',
    presetId: 'convex-standard',
  },
];

export interface DerivationStepInfo {
  step: number;
  title: string;
  tier: 'grade-10' | 'grade-12';
  summary: string;
  equation: string;
  triangleHighlight: 'none' | 'pole-pair' | 'focus-pair' | 'combine';
}

export const DERIVATION_STEPS: DerivationStepInfo[] = [
  {
    step: 0,
    title: 'Setup: Real Object AB & Paraxial Rays',
    tier: 'grade-12',
    summary:
      'Place object AB at u < 0 before a concave mirror (f < 0). Draw the Pole ray (A → P → A′) and the Parallel ray (A → M → F → A′). For a small aperture, MP is virtually perpendicular to the principal axis with MP = AB = h.',
    equation: 'AB = h,  A′B′ = h′,  PB = u,  PB′ = v,  PF = f',
    triangleHighlight: 'none',
  },
  {
    step: 1,
    title: 'Pair 1: Similar Right Triangles △A′B′P ∼ △ABP',
    tier: 'grade-12',
    summary:
      'By the law of reflection at pole P, ∠APB = ∠A′PB′ and both triangles have 90° angles at B and B′. Applying New Cartesian signs (B′A′ = h′ < 0, BA = h > 0, PB′ = v < 0, PB = u < 0):',
    equation: 'A′B′ / AB = −PB′ / PB   ⇒   m = h′ / h = −v / u',
    triangleHighlight: 'pole-pair',
  },
  {
    step: 2,
    title: 'Pair 2: Similar Right Triangles △A′B′F ∼ △MPF',
    tier: 'grade-12',
    summary:
      'Vertically opposite angles at F are equal (∠A′FB′ = ∠MFP) and both triangles are right-angled. Since MP = AB, we relate image height to focal distance B′F = v − f:',
    equation: 'A′B′ / MP = −B′F / PF   ⇒   h′ / h = −(v − f) / f',
    triangleHighlight: 'focus-pair',
  },
  {
    step: 3,
    title: 'Equate & Divide by v → The Mirror Formula',
    tier: 'grade-12',
    summary:
      'Equating the two expressions for h′/h gives v/u = (v − f)/f = v/f − 1. Dividing every term by v yields the universal spherical mirror equation valid for all concave & convex cases under New Cartesian signs:',
    equation: '1 / v + 1 / u = 1 / f',
    triangleHighlight: 'combine',
  },
];

export interface MisconceptionQuestion {
  id: string;
  tier: 'grade-10' | 'grade-12';
  prompt: string;
  options: Array<{ id: string; text: string }>;
  correctId: string;
  explanation: string;
}

export const MISCONCEPTION_QUESTIONS: MisconceptionQuestion[] = [
  {
    id: 'half-mirror',
    tier: 'grade-12',
    prompt:
      'If you cover the bottom half of a concave mirror with black matte tape while a sharp real arrow image is focused on a screen, what happens to the image on the screen?',
    options: [
      { id: 'a', text: 'Only the top half of the arrow remains visible on the screen.' },
      { id: 'b', text: 'The complete arrow still forms at the same position, but at half the brightness.' },
      { id: 'c', text: 'The image shifts closer to the mirror because the focal length halves.' },
    ],
    correctId: 'b',
    explanation:
      'Every point on the object sends rays to EVERY part of the mirror. Covering half the aperture blocks half the rays (cutting intensity by 50%), while the unblocked half still converges rays from both tip and base to the exact same image (v, h′). Try toggling the "Bottom Half Mask" in Explore mode!',
  },
  {
    id: 'convex-screen',
    tier: 'grade-10',
    prompt:
      'Why can you NEVER focus the image formed by a convex mirror onto a movable white screen in front of the mirror?',
    options: [
      { id: 'a', text: 'Because the image is too small for the screen to resolve.' },
      { id: 'b', text: 'Because reflected rays diverge in front of the mirror and only their imaginary backward extensions meet behind it.' },
      { id: 'c', text: 'Because a convex mirror absorbs light rather than reflecting it.' },
    ],
    correctId: 'b',
    explanation:
      'A screen only displays an image where real reflected light rays physically intersect. A convex mirror always diverges reflected rays from a real object; the virtual image behind the mirror is formed solely by dashed geometric extensions.',
  },
  {
    id: 'two-alpha',
    tier: 'grade-12',
    prompt:
      'A laser hits a plane mirror at i = 30°. Keeping the laser fixed, you rotate the mirror by α = 12°. By how many degrees does the reflected beam rotate?',
    options: [
      { id: 'a', text: '12° (same as the mirror rotation)' },
      { id: 'b', text: '24° (twice the mirror rotation: 2α)' },
      { id: 'c', text: '6° (half the mirror rotation)' },
    ],
    correctId: 'b',
    explanation:
      'Rotating the mirror by α rotates its normal by α, which changes BOTH the angle of incidence i and the angle of reflection r by α in the same direction — so the reflected ray swings through 2α = 24°.',
  },
  {
    id: 'concave-always-real',
    tier: 'grade-10',
    prompt:
      'A student claims: "Concave mirrors always produce real, inverted images." Which experiment disproves this?',
    options: [
      { id: 'a', text: 'Moving the object beyond the center of curvature C.' },
      { id: 'b', text: 'Moving the object closer to the mirror than the principal focus F (|u| < |f|).' },
      { id: 'c', text: 'Placing the object exactly at C (u = 2f).' },
    ],
    correctId: 'b',
    explanation:
      'When an object lies between F and P (e.g., f = −10 cm, u = −5 cm), reflected rays diverge and produce a virtual, upright, magnified image behind the mirror (v = +10 cm, m = +2) — the exact principle of a dentist or shaving mirror.',
  },
];
