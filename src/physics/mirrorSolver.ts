import type {
  ApertureCoverMode,
  DerivationGeometry,
  ImageZoneId,
  MirrorConfig,
  MirrorSolveResult,
  PlaneGoniometerInput,
  PlaneGoniometerResult,
  RaySegment,
  ScreenProjectionResult,
  TracedRay,
  Vec2,
} from './types';

export const AFOCAL_EPSILON_CM = 1e-6;
export const FLAT_LIMIT_RADIUS_CM = 1e6;
export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;

export function normalize(v: Vec2): Vec2 {
  const len = Math.hypot(v.x, v.y);
  if (len < 1e-12) return { x: 1, y: 0 };
  return { x: v.x / len, y: v.y / len };
}

export function dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

export function reflectVector(d: Vec2, normal: Vec2): Vec2 {
  const n = normalize(normal);
  const dn = dot(d, n);
  return normalize({
    x: d.x - 2 * dn * n.x,
    y: d.y - 2 * dn * n.y,
  });
}

export function mirrorSurfaceX(y: number, R: number): number {
  if (!Number.isFinite(R) || Math.abs(R) >= FLAT_LIMIT_RADIUS_CM) {
    return 0;
  }
  const absR = Math.abs(R);
  const clampedY = Math.max(-absR * 0.999, Math.min(absR * 0.999, y));
  const disc = Math.sqrt(Math.max(0, absR * absR - clampedY * clampedY));
  return R < 0 ? R + disc : R - disc;
}

export function isBlockedByApertureMask(
  y: number,
  cover: ApertureCoverMode
): boolean {
  if (cover === 'bottom-half') return y < -1e-6;
  if (cover === 'top-half') return y > 1e-6;
  return false;
}

/**
 * Computes exact intersection of ray p(t) = origin + t * dir (t > 0)
 * with spherical mirror arc centered at C = (R, 0) passing through pole P = (0, 0).
 */
export function intersectSphericalMirror(
  origin: Vec2,
  dir: Vec2,
  R: number,
  apertureRadius: number
): { point: Vec2; normal: Vec2; t: number } | null {
  const d = normalize(dir);
  if (!Number.isFinite(R) || Math.abs(R) >= FLAT_LIMIT_RADIUS_CM) {
    if (Math.abs(d.x) < 1e-9) return null;
    const t = -origin.x / d.x;
    if (t <= 1e-6) return null;
    const y = origin.y + t * d.y;
    if (Math.abs(y) > apertureRadius + 1e-6) return null;
    return {
      point: { x: 0, y },
      normal: { x: -1, y: 0 },
      t,
    };
  }

  // Circle: (x - R)^2 + y^2 = R^2
  const ocX = origin.x - R;
  const ocY = origin.y;
  const b = 2 * (ocX * d.x + ocY * d.y);
  const c = ocX * ocX + ocY * ocY - R * R;
  const disc = b * b - 4 * c;
  if (disc < 0) return null;

  const sqrtDisc = Math.sqrt(disc);
  const candidates = [(-b - sqrtDisc) / 2, (-b + sqrtDisc) / 2].filter(
    (t) => t > 1e-6
  );
  if (candidates.length === 0) return null;

  // Choose the intersection that lies on the pole-facing hemisphere of the mirror
  const validHits: Array<{ point: Vec2; normal: Vec2; t: number }> = [];
  for (const t of candidates) {
    const px = origin.x + t * d.x;
    const py = origin.y + t * d.y;
    // Pole-facing hemisphere: for concave (R < 0), px > R; for convex (R > 0), px < R
    const onPoleCap = R < 0 ? px > R : px < R;
    if (!onPoleCap) continue;
    // Check that this point corresponds to the actual surface arc
    const expectedX = mirrorSurfaceX(py, R);
    if (Math.abs(px - expectedX) > 1e-3) continue;

    // Outward reflective normal always points roughly toward -x (toward incident side)
    const rawNormal =
      R < 0
        ? { x: R - px, y: -py } // concave: points inward toward C = (R, 0)
        : { x: px - R, y: py }; // convex: points outward away from C = (R, 0)
    const normal = normalize(rawNormal);
    validHits.push({ point: { x: px, y: py }, normal, t });
  }

  if (validHits.length === 0) return null;
  validHits.sort((a, bHit) => a.t - bHit.t);
  return validHits[0];
}

/**
 * Pure New Cartesian spherical & plane mirror equation solver.
 */
export function solveConjugate(
  mirrorType: MirrorConfig['mirrorType'],
  signedFocalLengthCm: number,
  u: number,
  h: number
): {
  f: number;
  R: number;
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
} {
  // Enforce flat limit if mirrorType === 'plane' or |f| >= FLAT_LIMIT_RADIUS_CM / 2
  const isFlatLimit =
    mirrorType === 'plane' ||
    !Number.isFinite(signedFocalLengthCm) ||
    Math.abs(signedFocalLengthCm) >= FLAT_LIMIT_RADIUS_CM / 2;

  if (isFlatLimit) {
    const v = -u;
    const m = 1;
    const hPrime = h;
    return {
      f: Infinity,
      R: Infinity,
      v,
      m,
      hPrime,
      isAfocal: false,
      isReal: v < 0,
      isVirtual: v > 0,
      isInverted: false,
      isUpright: true,
      sizeRelation: 'same-size',
      zoneId: 'plane-virtual',
      zoneLabel: 'Plane Mirror (Virtual, Erect, Same Size)',
      grade10Summary: `Virtual, upright, same size (${h.toFixed(1)} cm), laterally inverted, ${Math.abs(v).toFixed(1)} cm behind the mirror.`,
      formulaResidual: 0,
    };
  }

  // Enforce New Cartesian sign on focal length
  const fMag = Math.abs(signedFocalLengthCm);
  const f = mirrorType === 'concave' ? -fMag : +fMag;
  const R = 2 * f;

  // Object right at pole (u = 0 degenerate case)
  if (Math.abs(u) < AFOCAL_EPSILON_CM) {
    return {
      f,
      R,
      v: 0,
      m: 1,
      hPrime: h,
      isAfocal: false,
      isReal: false,
      isVirtual: false,
      isInverted: false,
      isUpright: true,
      sizeRelation: 'same-size',
      zoneId: mirrorType === 'concave' ? 'concave-between-F-P' : 'convex-finite',
      zoneLabel: 'Object at Pole P',
      grade10Summary: 'Object sits at the mirror pole; image coincides at the pole.',
      formulaResidual: 0,
    };
  }

  // Focal singularity: u === f (concave at F)
  if (Math.abs(u - f) < AFOCAL_EPSILON_CM) {
    return {
      f,
      R,
      v: Infinity,
      m: Infinity,
      hPrime: Infinity,
      isAfocal: true,
      isReal: false,
      isVirtual: false,
      isInverted: false,
      isUpright: false,
      sizeRelation: 'infinite',
      zoneId: 'concave-at-F',
      zoneLabel: 'At Focus F (Afocal — Parallel Reflected Rays)',
      grade10Summary:
        'Object is at the principal focus F: reflected rays leave parallel and form an infinitely distant image (headlight / torch reflector).',
      formulaResidual: null,
    };
  }

  // 1/v = 1/f - 1/u = (u - f) / (u * f)  =>  v = (u * f) / (u - f)
  const v = (u * f) / (u - f);
  const m = -v / u;
  const hPrime = m * h;
  const isReal = v < 0;
  const isVirtual = v > 0;
  const isInverted = m < 0;
  const isUpright = m > 0;
  const absM = Math.abs(m);
  const sizeRelation: 'diminished' | 'same-size' | 'magnified' =
    Math.abs(absM - 1) < 1e-3
      ? 'same-size'
      : absM < 1
        ? 'diminished'
        : 'magnified';

  const formulaResidual = Math.abs(1 / v + 1 / u - 1 / f);

  let zoneId: ImageZoneId;
  let zoneLabel: string;
  let grade10Summary: string;

  if (mirrorType === 'convex') {
    zoneId = 'convex-finite';
    zoneLabel = 'Convex Mirror (Between P and F behind mirror)';
    grade10Summary = `Virtual, upright, and diminished (${Math.abs(hPrime).toFixed(1)} cm tall) ${Math.abs(v).toFixed(1)} cm behind the mirror — gives a wide field of view (rear-view mirror).`;
  } else {
    const absU = Math.abs(u);
    const absF = Math.abs(f);
    const absR = Math.abs(R);
    if (Math.abs(absU - absR) < 0.25) {
      zoneId = 'concave-at-C';
      zoneLabel = 'At Center of Curvature C (u = 2f)';
      grade10Summary = `Real, inverted, and same size (${Math.abs(hPrime).toFixed(1)} cm) right at C (${Math.abs(v).toFixed(1)} cm in front).`;
    } else if (absU > absR) {
      zoneId = 'concave-beyond-C';
      zoneLabel = 'Beyond Center of Curvature C (|u| > 2|f|)';
      grade10Summary = `Real, inverted, and diminished (${Math.abs(hPrime).toFixed(1)} cm) formed between F and C (${Math.abs(v).toFixed(1)} cm in front).`;
    } else if (absU > absF) {
      zoneId = 'concave-between-C-F';
      zoneLabel = 'Between C and F (|f| < |u| < 2|f|)';
      grade10Summary = `Real, inverted, and magnified (${Math.abs(hPrime).toFixed(1)} cm) formed beyond C (${Math.abs(v).toFixed(1)} cm in front).`;
    } else {
      zoneId = 'concave-between-F-P';
      zoneLabel = 'Between Focus F and Pole P (|u| < |f|)';
      grade10Summary = `Virtual, upright, and magnified (${Math.abs(hPrime).toFixed(1)} cm) ${Math.abs(v).toFixed(1)} cm behind the mirror (shaving / dentist mirror).`;
    }
  }

  return {
    f,
    R,
    v,
    m,
    hPrime,
    isAfocal: false,
    isReal,
    isVirtual,
    isInverted,
    isUpright,
    sizeRelation,
    zoneId,
    zoneLabel,
    grade10Summary,
    formulaResidual,
  };
}

/**
 * Evaluates whether the image can be projected onto a physical screen at screenX < 0
 * and computes the geometric circle-of-confusion blur diameter B = D_eff * |1 - x_s / v|.
 */
export function evaluateScreenProjection(
  screenX: number,
  v: number,
  hPrime: number,
  isReal: boolean,
  isAfocal: boolean,
  effectiveApertureDiameterCm: number,
  fluxFraction: number
): ScreenProjectionResult {
  if (isAfocal) {
    return {
      screenX,
      canProjectOnScreen: false,
      blurDiameterCm: Infinity,
      sharpness: 0,
      isSharpFocus: false,
      projectedHeightCm: null,
      defocusCm: null,
      intensityFraction: fluxFraction * 0.25,
      reason:
        'Object is at F: reflected rays are parallel (collimated) and do not converge to a sharp image at any finite screen position.',
    };
  }

  if (!isReal || !Number.isFinite(v) || v >= 0) {
    return {
      screenX,
      canProjectOnScreen: false,
      blurDiameterCm: Infinity,
      sharpness: 0,
      isSharpFocus: false,
      projectedHeightCm: null,
      defocusCm: null,
      intensityFraction: fluxFraction * 0.15,
      reason:
        'Virtual image forms behind the mirror where actual light rays never travel — reflected rays diverge in front of the mirror and cannot focus on a screen.',
    };
  }

  const defocusCm = screenX - v;
  const blurDiameterCm =
    effectiveApertureDiameterCm * Math.abs(1 - screenX / v);
  // Smooth, physically meaningful sharpness score peaking at 1.0 when blur = 0
  const sharpness = 1 / (1 + Math.pow(blurDiameterCm / 0.45, 1.6));
  const isSharpFocus = Math.abs(defocusCm) <= 0.45 || sharpness >= 0.94;

  const reason = isSharpFocus
    ? `Sharp real image captured on screen at x = ${screenX.toFixed(1)} cm (blur ${blurDiameterCm.toFixed(2)} cm).`
    : defocusCm < 0
      ? `Screen is ${Math.abs(defocusCm).toFixed(1)} cm too far left of the real image (v = ${v.toFixed(1)} cm); slide right toward mirror.`
      : `Screen is ${Math.abs(defocusCm).toFixed(1)} cm too close to the mirror (v = ${v.toFixed(1)} cm); slide left away from mirror.`;

  return {
    screenX,
    canProjectOnScreen: true,
    blurDiameterCm,
    sharpness,
    isSharpFocus,
    projectedHeightCm: hPrime,
    defocusCm,
    intensityFraction: fluxFraction,
    reason,
  };
}

/**
 * Helper to extend a ray from `origin` along unit vector `dir` to a target x bound or length.
 */
function extendToLength(origin: Vec2, dir: Vec2, length: number): Vec2 {
  const d = normalize(dir);
  return { x: origin.x + d.x * length, y: origin.y + d.y * length };
}

/**
 * Computes exact 2D plane mirror goniometer solution:
 * verifies law of reflection (i = r) and the 2-alpha mirror rotation theorem.
 */
export function solvePlaneGoniometer(
  input: PlaneGoniometerInput
): PlaneGoniometerResult {
  const i0 = input.baseIncidenceDeg;
  const alpha = input.mirrorTiltDeg;
  const halfLen = input.mirrorHalfLengthCm ?? 8;
  const rayLen = input.rayLengthCm ?? 28;

  const i0Rad = i0 * DEG_TO_RAD;
  const alphaRad = alpha * DEG_TO_RAD;

  // Front-facing mirror normal at alpha = 0 is (-1, 0); rotating CCW by alpha gives (-cos a, -sin a)
  const normalDir: Vec2 = { x: -Math.cos(alphaRad), y: -Math.sin(alphaRad) };
  const tangentDir: Vec2 = { x: -Math.sin(alphaRad), y: Math.cos(alphaRad) };

  const mirrorEndpoints: [Vec2, Vec2] = [
    { x: -tangentDir.x * halfLen, y: -tangentDir.y * halfLen },
    { x: tangentDir.x * halfLen, y: tangentDir.y * halfLen },
  ];

  // Incident laser travels from (-rayLen cos i0, +rayLen sin i0) toward pole P(0, 0)
  const incidentDir: Vec2 = { x: Math.cos(i0Rad), y: -Math.sin(i0Rad) };
  const laserOrigin: Vec2 = {
    x: -incidentDir.x * rayLen,
    y: -incidentDir.y * rayLen,
  };

  // Baseline reflected ray when alpha = 0
  const baselineReflectedDir: Vec2 = {
    x: -Math.cos(i0Rad),
    y: -Math.sin(i0Rad),
  };

  // Dot product with front normal: d_i . n = -cos(i0 + alpha)
  const dn = dot(incidentDir, normalDir);
  const signedIncidenceDeg = i0 + alpha;
  const isGrazingOrBackside = dn >= -1e-6 || Math.abs(signedIncidenceDeg) >= 89.9;
  const incidenceDeg = isGrazingOrBackside
    ? Math.min(90, Math.abs(signedIncidenceDeg))
    : Math.abs(signedIncidenceDeg);
  const reflectionDeg = incidenceDeg;
  const isNormalIncidence = !isGrazingOrBackside && incidenceDeg < 1e-4;

  const reflectedDir: Vec2 = isGrazingOrBackside
    ? incidentDir
    : reflectVector(incidentDir, normalDir);

  const reflectedRotationDeg = isGrazingOrBackside ? 0 : 2 * alpha;
  const normalAngleDeg = 180 + alpha;

  const segments: RaySegment[] = [
    {
      from: laserOrigin,
      to: { x: 0, y: 0 },
      kind: 'incident',
      style: 'solid',
    },
    {
      from: { x: 0, y: 0 },
      to: { x: normalDir.x * (rayLen * 0.78), y: normalDir.y * (rayLen * 0.78) },
      kind: 'normal',
      style: 'dashed',
    },
  ];

  // Baseline alpha=0 reflected reference line when mirror is rotated
  if (Math.abs(alpha) > 0.25 && !isGrazingOrBackside) {
    segments.push({
      from: { x: 0, y: 0 },
      to: {
        x: baselineReflectedDir.x * (rayLen * 0.85),
        y: baselineReflectedDir.y * (rayLen * 0.85),
      },
      kind: 'reference-reflected',
      style: 'dashed',
    });
  }

  if (!isGrazingOrBackside) {
    segments.push({
      from: { x: 0, y: 0 },
      to: { x: reflectedDir.x * rayLen, y: reflectedDir.y * rayLen },
      kind: 'reflected',
      style: 'solid',
    });
    // Virtual extension behind mirror
    segments.push({
      from: { x: 0, y: 0 },
      to: {
        x: -reflectedDir.x * (rayLen * 0.55),
        y: -reflectedDir.y * (rayLen * 0.55),
      },
      kind: 'virtual-extension',
      style: 'dashed',
    });
  }

  return {
    baseIncidenceDeg: i0,
    mirrorTiltDeg: alpha,
    incidenceDeg,
    reflectionDeg,
    signedIncidenceDeg,
    reflectedRotationDeg,
    isNormalIncidence,
    isGrazingOrBackside,
    normalAngleDeg,
    incidentDir,
    reflectedDir,
    baselineReflectedDir,
    normalDir,
    mirrorEndpoints,
    segments,
  };
}

/**
 * Reflects a 2D point across a plane mirror passing through (0,0) with unit normal n.
 */
function reflectPointAcrossPlane(p: Vec2, normal: Vec2): Vec2 {
  const n = normalize(normal);
  const proj = dot(p, n);
  return {
    x: p.x - 2 * proj * n.x,
    y: p.y - 2 * proj * n.y,
  };
}

/**
 * Traces rays for the Plane Mirror object-image view (supporting arbitrary pivot tilt alpha).
 */
function tracePlaneMirrorObjectRays(
  u: number,
  h: number,
  apertureRadius: number,
  tiltDeg: number,
  cover: ApertureCoverMode,
  rayExtent: number
): {
  rays: TracedRay[];
  imageTip: Vec2;
  imageBase: Vec2;
} {
  const alphaRad = tiltDeg * DEG_TO_RAD;
  const normal: Vec2 = { x: -Math.cos(alphaRad), y: -Math.sin(alphaRad) };
  const tangent: Vec2 = { x: -Math.sin(alphaRad), y: Math.cos(alphaRad) };

  const objTip: Vec2 = { x: u, y: h };
  const objBase: Vec2 = { x: u, y: 0 };
  const imageTip = reflectPointAcrossPlane(objTip, normal);
  const imageBase = reflectPointAcrossPlane(objBase, normal);

  // Choose three mirror target points along the mirror surface: top hit, pole, and normal drop
  const targets: Array<{
    id: TracedRay['id'];
    label: string;
    s: number; // signed distance along mirror tangent from pole
  }> = [
    {
      id: 'plane-top',
      label: 'Normal Ray (i = 0°)',
      s: dot(objTip, tangent), // foot of perpendicular from objTip onto mirror line!
    },
    {
      id: 'plane-pole',
      label: 'Pole Ray (i = r)',
      s: 0,
    },
    {
      id: 'plane-bottom',
      label: 'Lower Oblique Ray',
      s: -Math.min(apertureRadius * 0.45, Math.max(1.8, h * 0.5)),
    },
  ];

  const rays: TracedRay[] = targets.map((t) => {
    const hit: Vec2 = { x: tangent.x * t.s, y: tangent.y * t.s };
    const clipped = Math.abs(t.s) > apertureRadius + 1e-6;
    const blockedByMask = !clipped && isBlockedByApertureMask(hit.y, cover);

    const incVec = { x: hit.x - objTip.x, y: hit.y - objTip.y };
    const incDir = normalize(incVec);

    if (clipped) {
      return {
        id: t.id,
        label: t.label,
        hitPoint: null,
        clipped: true,
        blockedByMask: false,
        isNormalIncidence: false,
        incidenceAngleDeg: null,
        reflectionAngleDeg: null,
        segments: [
          {
            from: objTip,
            to: extendToLength(objTip, incDir, Math.hypot(incVec.x, incVec.y) + 12),
            kind: 'incident',
            style: 'solid',
          },
        ],
      };
    }

    if (blockedByMask) {
      return {
        id: t.id,
        label: t.label,
        hitPoint: hit,
        clipped: false,
        blockedByMask: true,
        isNormalIncidence: false,
        incidenceAngleDeg: null,
        reflectionAngleDeg: null,
        segments: [
          {
            from: objTip,
            to: hit,
            kind: 'incident',
            style: 'solid',
          },
        ],
      };
    }

    const cosI = Math.max(-1, Math.min(1, -dot(incDir, normal)));
    const incDeg = Math.acos(cosI) * RAD_TO_DEG;
    const refDir = reflectVector(incDir, normal);
    const isNormal = incDeg < 1e-3;

    const segments: RaySegment[] = [
      {
        from: objTip,
        to: hit,
        kind: 'incident',
        style: 'solid',
      },
      {
        from: hit,
        to: extendToLength(hit, refDir, rayExtent),
        kind: 'reflected',
        style: 'solid',
      },
      {
        from: hit,
        to: imageTip,
        kind: 'virtual-extension',
        style: 'dashed',
      },
    ];

    return {
      id: t.id,
      label: t.label,
      hitPoint: hit,
      clipped: false,
      blockedByMask: false,
      isNormalIncidence: isNormal,
      incidenceAngleDeg: incDeg,
      reflectionAngleDeg: incDeg,
      segments,
    };
  });

  return { rays, imageTip, imageBase };
}

/**
 * Traces the 4 canonical principal rays (P-ray, F-ray, C-ray, Pole-ray) for spherical mirrors.
 * Supports both Paraxial (textbook thin-vertex reflection matching the exact mirror formula)
 * and Exact Spherical (analytic circle intersection showing marginal spherical aberration).
 */
function traceSphericalRays(
  config: MirrorConfig,
  solved: ReturnType<typeof solveConjugate>,
  apertureRadius: number
): { rays: TracedRay[]; aberrationShiftCm: number | null } {
  const { objectXCm: u, objectHeightCm: h, rayTraceMode, apertureCover } = config;
  const { f, R, v, hPrime, isAfocal, isVirtual } = solved;
  const rayExtent = config.worldExtentX ?? 68;
  const objTip: Vec2 = { x: u, y: h };
  const mirrorType = config.mirrorType;

  if (rayTraceMode === 'exact-spherical') {
    const exactRays: TracedRay[] = [];
    const targetSpecs: Array<{
      id: TracedRay['id'];
      label: string;
      dir: Vec2;
      isC?: boolean;
    }> = [
      {
        id: 'P-ray',
        label: 'P-Ray (Parallel → Exact Arc)',
        dir: { x: 1, y: 0 },
      },
      {
        id: 'Pole-ray',
        label: 'Pole Ray (i = r at P)',
        dir: normalize({ x: -u, y: -h }),
      },
      {
        id: 'F-ray',
        label: 'F-Ray (Toward F)',
        dir:
          Math.abs(u - f) < AFOCAL_EPSILON_CM
            ? { x: 0, y: -1 }
            : normalize({ x: f - u, y: -h }),
      },
      {
        id: 'C-ray',
        label: 'C-Ray (Normal Incidence through C)',
        dir:
          Math.abs(u - R) < AFOCAL_EPSILON_CM
            ? { x: 0, y: -1 }
            : normalize({
                x: (R > u ? 1 : -1) * (R - u),
                y: (R > u ? 1 : -1) * -h,
              }),
        isC: true,
      },
    ];

    for (const spec of targetSpecs) {
      // If ray goes leftward or vertically (cannot reach mirror in front), mark clipped
      if (spec.dir.x <= 1e-6) {
        exactRays.push({
          id: spec.id,
          label: spec.label,
          hitPoint: null,
          clipped: true,
          blockedByMask: false,
          isNormalIncidence: Boolean(spec.isC),
          incidenceAngleDeg: null,
          reflectionAngleDeg: null,
          segments: [],
        });
        continue;
      }

      const hit = intersectSphericalMirror(objTip, spec.dir, R, apertureRadius);
      if (!hit || Math.abs(hit.point.y) > apertureRadius + 1e-6) {
        exactRays.push({
          id: spec.id,
          label: spec.label,
          hitPoint: null,
          clipped: true,
          blockedByMask: false,
          isNormalIncidence: Boolean(spec.isC),
          incidenceAngleDeg: null,
          reflectionAngleDeg: null,
          segments: [
            {
              from: objTip,
              to: extendToLength(objTip, spec.dir, Math.abs(u) + 12),
              kind: 'incident',
              style: 'solid',
            },
          ],
        });
        continue;
      }

      const blockedByMask = isBlockedByApertureMask(hit.point.y, apertureCover);
      if (blockedByMask) {
        exactRays.push({
          id: spec.id,
          label: spec.label,
          hitPoint: hit.point,
          clipped: false,
          blockedByMask: true,
          isNormalIncidence: false,
          incidenceAngleDeg: null,
          reflectionAngleDeg: null,
          segments: [
            { from: objTip, to: hit.point, kind: 'incident', style: 'solid' },
          ],
        });
        continue;
      }

      const cosI = Math.max(-1, Math.min(1, -dot(spec.dir, hit.normal)));
      const incDeg = Math.acos(cosI) * RAD_TO_DEG;
      const refDir = reflectVector(spec.dir, hit.normal);
      const segments: RaySegment[] = [
        { from: objTip, to: hit.point, kind: 'incident', style: 'solid' },
        {
          from: hit.point,
          to: extendToLength(hit.point, refDir, rayExtent),
          kind: 'reflected',
          style: 'solid',
        },
      ];

      if (isVirtual || mirrorType === 'convex') {
        segments.push({
          from: hit.point,
          to: extendToLength(hit.point, { x: -refDir.x, y: -refDir.y }, rayExtent * 0.6),
          kind: 'virtual-extension',
          style: 'dashed',
        });
      }

      exactRays.push({
        id: spec.id,
        label: spec.label,
        hitPoint: hit.point,
        clipped: false,
        blockedByMask: false,
        isNormalIncidence: incDeg < 1e-3,
        incidenceAngleDeg: incDeg,
        reflectionAngleDeg: incDeg,
        segments,
      });
    }

    // Also compute marginal parallel ray longitudinal spherical aberration at y = 0.85 * a
    const yMarg = Math.min(apertureRadius * 0.85, Math.abs(R) * 0.85);
    const margHit = intersectSphericalMirror(
      { x: u, y: yMarg },
      { x: 1, y: 0 },
      R,
      apertureRadius
    );
    let aberrationShiftCm: number | null = null;
    if (margHit && Math.abs(margHit.point.y) <= apertureRadius + 1e-6) {
      const refMarg = reflectVector({ x: 1, y: 0 }, margHit.normal);
      if (Math.abs(refMarg.y) > 1e-7) {
        const tAxis = -margHit.point.y / refMarg.y;
        const xAxisCross = margHit.point.x + tAxis * refMarg.x;
        aberrationShiftCm = xAxisCross - f;
      }
    }

    return { rays: exactRays, aberrationShiftCm };
  }

  // ---- PARAXIAL MODE (Textbook Exact Principal Rays on Tangent Plane x = 0) ----
  const rays: TracedRay[] = [];
  const imagePoint: Vec2 | null =
    !isAfocal && Number.isFinite(v) && Number.isFinite(hPrime)
      ? { x: v, y: hPrime }
      : null;

  const makeParaxialRay = (
    id: TracedRay['id'],
    label: string,
    yHit: number | null,
    refDir: Vec2 | null,
    isNormalIncidence: boolean,
    incidenceAngleDeg: number | null
  ): TracedRay => {
    if (yHit === null || !Number.isFinite(yHit) || refDir === null) {
      return {
        id,
        label,
        hitPoint: null,
        clipped: true,
        blockedByMask: false,
        isNormalIncidence,
        incidenceAngleDeg: null,
        reflectionAngleDeg: null,
        segments: [],
      };
    }

    const hitPoint: Vec2 = { x: 0, y: yHit };
    const clipped = Math.abs(yHit) > apertureRadius + 1e-6;
    const blockedByMask = !clipped && isBlockedByApertureMask(yHit, apertureCover);
    const incDir = normalize({ x: hitPoint.x - objTip.x, y: hitPoint.y - objTip.y });

    if (clipped) {
      return {
        id,
        label,
        hitPoint: null,
        clipped: true,
        blockedByMask: false,
        isNormalIncidence,
        incidenceAngleDeg: null,
        reflectionAngleDeg: null,
        segments: [
          {
            from: objTip,
            to: extendToLength(objTip, incDir, Math.hypot(hitPoint.x - objTip.x, hitPoint.y - objTip.y) + 8),
            kind: 'incident',
            style: 'solid',
          },
        ],
      };
    }

    if (blockedByMask) {
      return {
        id,
        label,
        hitPoint,
        clipped: false,
        blockedByMask: true,
        isNormalIncidence,
        incidenceAngleDeg: null,
        reflectionAngleDeg: null,
        segments: [{ from: objTip, to: hitPoint, kind: 'incident', style: 'solid' }],
      };
    }

    const unitRef = normalize(refDir);
    const segments: RaySegment[] = [
      { from: objTip, to: hitPoint, kind: 'incident', style: 'solid' },
      {
        from: hitPoint,
        to: extendToLength(hitPoint, unitRef, rayExtent),
        kind: 'reflected',
        style: 'solid',
      },
    ];

    // Add dashed backward virtual extension whenever image is virtual (behind mirror, x > 0)
    if (isVirtual && imagePoint) {
      const toImage = {
        x: imagePoint.x - hitPoint.x,
        y: imagePoint.y - hitPoint.y,
      };
      const extLen = Math.max(Math.hypot(toImage.x, toImage.y) + 8, 18);
      segments.push({
        from: hitPoint,
        to: extendToLength(hitPoint, { x: -unitRef.x, y: -unitRef.y }, extLen),
        kind: 'virtual-extension',
        style: 'dashed',
      });
    } else if (isAfocal) {
      // Optionally show short dashed backward extension to indicate parallel rays do not meet
      segments.push({
        from: hitPoint,
        to: extendToLength(hitPoint, { x: -unitRef.x, y: -unitRef.y }, 14),
        kind: 'virtual-extension',
        style: 'dashed',
      });
    }

    return {
      id,
      label,
      hitPoint,
      clipped: false,
      blockedByMask: false,
      isNormalIncidence,
      incidenceAngleDeg,
      reflectionAngleDeg: incidenceAngleDeg,
      segments,
    };
  };

  // 1. P-Ray: Parallel to principal axis (y = h), reflects through/from F(f, 0)
  {
    const yHit = h;
    // Concave (f < 0): reflects toward (f, 0) => dir = (f, -h) (x < 0)
    // Convex  (f > 0): reflects away from (f, 0) => dir = (-f, +h) (x < 0)
    const refDir =
      f < 0 ? normalize({ x: f, y: -h }) : normalize({ x: -f, y: h });
    const incDeg = Math.abs(Math.atan2(yHit, Math.abs(R)) * RAD_TO_DEG);
    rays.push(
      makeParaxialRay(
        'P-ray',
        'P-Ray (Parallel → Focus)',
        yHit,
        refDir,
        false,
        incDeg
      )
    );
  }

  // 2. Pole-Ray: Hits Pole P(0,0) at angle theta, reflects symmetrically at -theta
  {
    const refDir = normalize({ x: u, y: -h }); // since u < 0, refDir.x < 0
    const incDeg = Math.abs(Math.atan2(h, -u) * RAD_TO_DEG);
    rays.push(
      makeParaxialRay(
        'Pole-ray',
        'Pole Ray (Symmetric at P)',
        0,
        refDir,
        Math.abs(h) < 1e-6,
        incDeg
      )
    );
  }

  // 3. F-Ray: Passes through (or aimed at) Focus F(f, 0), reflects parallel to axis (-1, 0)
  {
    if (Math.abs(u - f) < AFOCAL_EPSILON_CM) {
      rays.push(
        makeParaxialRay(
          'F-ray',
          'F-Ray (Through Focus → Parallel)',
          null,
          null,
          false,
          null
        )
      );
    } else {
      const yHit = (-f * h) / (u - f);
      const refDir = { x: -1, y: 0 };
      const incDir = normalize({ x: -u, y: yHit - h });
      const incDeg = Math.abs(Math.atan2(Math.abs(incDir.y), Math.abs(incDir.x)) * RAD_TO_DEG);
      rays.push(
        makeParaxialRay(
          'F-ray',
          'F-Ray (Focus → Parallel)',
          yHit,
          refDir,
          false,
          incDeg
        )
      );
    }
  }

  // 4. C-Ray: Along Center of Curvature C(R, 0) -> Normal Incidence (i = r = 0°)
  {
    if (Math.abs(u - R) < AFOCAL_EPSILON_CM) {
      rays.push(
        makeParaxialRay(
          'C-ray',
          'C-Ray (Center of Curvature — Normal Incidence)',
          null,
          null,
          true,
          0
        )
      );
    } else {
      const yHit = (-R * h) / (u - R);
      // Retraces straight back into -x along line from (0, yHit) through (u, h)
      const refDir = normalize({ x: u, y: h - yHit }); // u < 0 => points left!
      rays.push(
        makeParaxialRay(
          'C-ray',
          'C-Ray (Normal Incidence i = r = 0°)',
          yHit,
          refDir,
          true,
          0
        )
      );
    }
  }

  return { rays, aberrationShiftCm: null };
}

/**
 * Master entry point: solves the complete optical state for 01 MIRROR.
 */
export function solveMirrorSystem(config: MirrorConfig): MirrorSolveResult {
  const solved = solveConjugate(
    config.mirrorType,
    config.focalLengthCm,
    config.objectXCm,
    config.objectHeightCm
  );

  const isFlat = !Number.isFinite(solved.R) || Math.abs(solved.R) >= FLAT_LIMIT_RADIUS_CM;
  const maxPhysRadius = isFlat ? 15 : Math.abs(solved.R) * 0.9;
  const apertureRadiusCm = Math.min(config.apertureDiameterCm / 2, maxPhysRadius);
  const fluxFraction = config.apertureCover === 'none' ? 1.0 : 0.5;
  const effectiveApertureDiameterCm = apertureRadiusCm * 2 * fluxFraction;

  const screen = evaluateScreenProjection(
    config.screenXCm,
    solved.v,
    solved.hPrime,
    solved.isReal,
    solved.isAfocal,
    effectiveApertureDiameterCm,
    fluxFraction
  );

  let rays: TracedRay[];
  let aberrationShiftCm: number | null = null;
  let planeImageTip: Vec2 | null = null;
  let planeImageBase: Vec2 | null = null;

  if (isFlat) {
    const traced = tracePlaneMirrorObjectRays(
      config.objectXCm,
      config.objectHeightCm,
      apertureRadiusCm,
      config.planeTiltDeg,
      config.apertureCover,
      config.worldExtentX ?? 68
    );
    rays = traced.rays;
    planeImageTip = traced.imageTip;
    planeImageBase = traced.imageBase;
  } else {
    const traced = traceSphericalRays(config, solved, apertureRadiusCm);
    rays = traced.rays;
    aberrationShiftCm = traced.aberrationShiftCm;
  }

  const derivationGeometry: DerivationGeometry | null =
    !isFlat && !solved.isAfocal && Number.isFinite(solved.v)
      ? {
          A: { x: config.objectXCm, y: config.objectHeightCm },
          B: { x: config.objectXCm, y: 0 },
          APrime: { x: solved.v, y: solved.hPrime },
          BPrime: { x: solved.v, y: 0 },
          P: { x: 0, y: 0 },
          F: { x: solved.f, y: 0 },
          M: { x: 0, y: config.objectHeightCm },
          C: { x: solved.R, y: 0 },
        }
      : null;

  return {
    mirrorType: config.mirrorType,
    f: solved.f,
    R: solved.R,
    u: config.objectXCm,
    h: config.objectHeightCm,
    v: solved.v,
    m: solved.m,
    hPrime: solved.hPrime,
    isAfocal: solved.isAfocal,
    isReal: solved.isReal,
    isVirtual: solved.isVirtual,
    isInverted: solved.isInverted,
    isUpright: solved.isUpright,
    sizeRelation: solved.sizeRelation,
    zoneId: solved.zoneId,
    zoneLabel: solved.zoneLabel,
    grade10Summary: solved.grade10Summary,
    formulaResidual: solved.formulaResidual,
    apertureRadiusCm,
    effectiveApertureDiameterCm,
    fluxFraction,
    rays,
    screen,
    derivationGeometry,
    aberrationShiftCm,
    planeImageTip,
    planeImageBase,
  };
}
