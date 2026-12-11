export type MirrorType = 'concave' | 'convex' | 'plane';

export type PlaneSubMode = 'object-image' | 'goniometer';

export type RayTraceMode = 'paraxial' | 'exact-spherical';

export type ApertureCoverMode = 'none' | 'bottom-half' | 'top-half';

export type GradeTier = 'grade-10' | 'grade-12';

export type LearningMode = 'explore' | 'explain' | 'investigate' | 'teacher';

export type ViewDimension = '2d' | '3d';

export interface Vec2 {
  x: number;
  y: number;
}

export type RaySegmentKind =
  | 'incident'
  | 'reflected'
  | 'virtual-extension'
  | 'normal'
  | 'reference-reflected';

export interface RaySegment {
  from: Vec2;
  to: Vec2;
  kind: RaySegmentKind;
  style: 'solid' | 'dashed';
}

export type TracedRayId =
  | 'P-ray'
  | 'F-ray'
  | 'C-ray'
  | 'Pole-ray'
  | 'marginal-upper'
  | 'marginal-lower'
  | 'plane-top'
  | 'plane-pole'
  | 'plane-bottom';

export interface TracedRay {
  id: TracedRayId;
  label: string;
  hitPoint: Vec2 | null;
  clipped: boolean;
  blockedByMask: boolean;
  isNormalIncidence: boolean;
  incidenceAngleDeg: number | null;
  reflectionAngleDeg: number | null;
  segments: RaySegment[];
}

export type ImageZoneId =
  | 'concave-beyond-C'
  | 'concave-at-C'
  | 'concave-between-C-F'
  | 'concave-at-F'
  | 'concave-between-F-P'
  | 'convex-finite'
  | 'plane-virtual';

export interface ScreenProjectionResult {
  screenX: number;
  canProjectOnScreen: boolean;
  blurDiameterCm: number;
  sharpness: number;
  isSharpFocus: boolean;
  projectedHeightCm: number | null;
  defocusCm: number | null;
  intensityFraction: number;
  reason: string;
}

export interface DerivationGeometry {
  A: Vec2; // Object tip (u, h)
  B: Vec2; // Object foot (u, 0)
  APrime: Vec2; // Image tip (v, h')
  BPrime: Vec2; // Image foot (v, 0)
  P: Vec2; // Pole (0, 0)
  F: Vec2; // Focus (f, 0)
  M: Vec2; // Foot of P-ray on mirror tangent (0, h)
  C: Vec2; // Center of curvature (R, 0)
}

export interface MirrorConfig {
  mirrorType: MirrorType;
  /** Signed focal length in cm. Concave < 0, Convex > 0, Plane = Infinity */
  focalLengthCm: number;
  /** Signed object coordinate u in cm (real object in front of mirror: u < 0) */
  objectXCm: number;
  /** Object height h in cm (> 0) */
  objectHeightCm: number;
  /** Physical mirror aperture diameter D in cm */
  apertureDiameterCm: number;
  /** Movable focusing screen position x_s in cm (< 0, in front of mirror) */
  screenXCm: number;
  /** Plane mirror pivot tilt angle alpha in degrees */
  planeTiltDeg: number;
  /** Paraxial textbook rays vs exact spherical surface reflection */
  rayTraceMode: RayTraceMode;
  /** Optional opaque half-mirror cover to test brightness vs completeness */
  apertureCover: ApertureCoverMode;
  /** Optional world extent in cm for ray rendering */
  worldExtentX?: number;
}

export interface MirrorSolveResult {
  mirrorType: MirrorType;
  f: number;
  R: number;
  u: number;
  h: number;
  v: number;
  m: number;
  hPrime: number;
  isAfocal: boolean;
  isReal: boolean;
  isVirtual: boolean;
  isInverted: boolean;
  isUpright: boolean;
  sizeRelation: 'diminished' | 'same-size' | 'magnified' | 'infinite';
  zoneId: ImageZoneId;
  zoneLabel: string;
  grade10Summary: string;
  formulaResidual: number | null;
  apertureRadiusCm: number;
  effectiveApertureDiameterCm: number;
  fluxFraction: number;
  rays: TracedRay[];
  screen: ScreenProjectionResult;
  derivationGeometry: DerivationGeometry | null;
  /** Longitudinal spherical aberration (cm) for marginal ray at 0.85 * a in exact mode */
  aberrationShiftCm: number | null;
  /** For tilted plane mirror: exact reflected tip & base coordinates */
  planeImageTip: Vec2 | null;
  planeImageBase: Vec2 | null;
}

export interface PlaneGoniometerInput {
  /** Base incident angle i0 in degrees measured from the horizontal (-x) axis (0..65) */
  baseIncidenceDeg: number;
  /** Mirror rotation angle alpha in degrees (-35..+35, CCW positive) */
  mirrorTiltDeg: number;
  /** Half-length of mirror in cm */
  mirrorHalfLengthCm?: number;
  /** Length of drawn laser rays in cm */
  rayLengthCm?: number;
}

export interface PlaneGoniometerResult {
  baseIncidenceDeg: number;
  mirrorTiltDeg: number;
  incidenceDeg: number;
  reflectionDeg: number;
  signedIncidenceDeg: number;
  reflectedRotationDeg: number;
  isNormalIncidence: boolean;
  isGrazingOrBackside: boolean;
  normalAngleDeg: number;
  incidentDir: Vec2;
  reflectedDir: Vec2;
  baselineReflectedDir: Vec2;
  normalDir: Vec2;
  mirrorEndpoints: [Vec2, Vec2];
  segments: RaySegment[];
}

export interface ObservationRecord {
  id: string;
  timestamp: string;
  mirrorType: MirrorType;
  modeTag: string;
  fCm: number | null;
  uCm: number | null;
  vCm: number | null;
  m: number | null;
  screenXCm: number | null;
  sharpnessPct: number | null;
  mirrorTiltDeg: number | null;
  incidenceDeg: number | null;
  reflectionDeg: number | null;
  reflectedRotationDeg: number | null;
  imageNature: string;
  notes: string;
}
