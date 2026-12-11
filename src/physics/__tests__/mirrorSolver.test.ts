import { describe, expect, it } from 'vitest';
import {
  solveConjugate,
  solveMirrorSystem,
  solvePlaneGoniometer,
  observationsToCsv,
  sampleReciprocalCurve,
  sampleVvsUCurve,
  type MirrorConfig,
} from '../index';

function baseConfig(overrides: Partial<MirrorConfig> = {}): MirrorConfig {
  return {
    mirrorType: 'concave',
    focalLengthCm: -10,
    objectXCm: -30,
    objectHeightCm: 3.5,
    apertureDiameterCm: 14,
    screenXCm: -15,
    planeTiltDeg: 0,
    rayTraceMode: 'paraxial',
    apertureCover: 'none',
    ...overrides,
  };
}

describe('01 MIRROR — Mandatory Independent Verification Oracles', () => {
  describe('Concave mirror (f = -10 cm)', () => {
    it('u = -30 cm -> v = -15 cm, m = -0.5 (real, inverted, diminished)', () => {
      const res = solveMirrorSystem(
        baseConfig({ mirrorType: 'concave', focalLengthCm: -10, objectXCm: -30, screenXCm: -15 })
      );
      expect(res.f).toBe(-10);
      expect(res.R).toBe(-20);
      expect(res.v).toBeCloseTo(-15, 8);
      expect(res.m).toBeCloseTo(-0.5, 8);
      expect(res.isAfocal).toBe(false);
      expect(res.isReal).toBe(true);
      expect(res.isVirtual).toBe(false);
      expect(res.isInverted).toBe(true);
      expect(res.sizeRelation).toBe('diminished');
      expect(res.formulaResidual).toBeLessThan(1e-12);
      expect(res.screen.canProjectOnScreen).toBe(true);
      expect(res.screen.blurDiameterCm).toBeCloseTo(0, 8);
      expect(res.screen.isSharpFocus).toBe(true);
    });

    it('u = -20 cm (at C) -> v = -20 cm, m = -1 (real, inverted, same size)', () => {
      const res = solveMirrorSystem(
        baseConfig({ mirrorType: 'concave', focalLengthCm: -10, objectXCm: -20, screenXCm: -20 })
      );
      expect(res.v).toBeCloseTo(-20, 8);
      expect(res.m).toBeCloseTo(-1, 8);
      expect(res.isReal).toBe(true);
      expect(res.isInverted).toBe(true);
      expect(res.sizeRelation).toBe('same-size');
      expect(res.zoneId).toBe('concave-at-C');
      expect(res.screen.isSharpFocus).toBe(true);
    });

    it('u = -5 cm (between F and P) -> v = +10 cm, m = +2 (virtual, upright, magnified)', () => {
      const res = solveMirrorSystem(
        baseConfig({ mirrorType: 'concave', focalLengthCm: -10, objectXCm: -5, screenXCm: -10 })
      );
      expect(res.v).toBeCloseTo(+10, 8);
      expect(res.m).toBeCloseTo(+2, 8);
      expect(res.isVirtual).toBe(true);
      expect(res.isReal).toBe(false);
      expect(res.isUpright).toBe(true);
      expect(res.sizeRelation).toBe('magnified');
      expect(res.zoneId).toBe('concave-between-F-P');
      expect(res.screen.canProjectOnScreen).toBe(false);
      expect(res.screen.sharpness).toBe(0);
    });

    it('u = -10 cm (at F) -> afocal / collimated with zero NaN values', () => {
      const res = solveMirrorSystem(
        baseConfig({ mirrorType: 'concave', focalLengthCm: -10, objectXCm: -10, screenXCm: -20 })
      );
      expect(res.isAfocal).toBe(true);
      expect(res.v).toBe(Infinity);
      expect(res.m).toBe(Infinity);
      expect(res.zoneId).toBe('concave-at-F');
      expect(res.screen.canProjectOnScreen).toBe(false);

      // Reflected rays for P-ray and Pole-ray must be finite and parallel
      const pRay = res.rays.find((r) => r.id === 'P-ray');
      const poleRay = res.rays.find((r) => r.id === 'Pole-ray');
      expect(pRay?.clipped).toBe(false);
      expect(poleRay?.clipped).toBe(false);

      const pRef = pRay?.segments.find((s) => s.kind === 'reflected');
      const poleRef = poleRay?.segments.find((s) => s.kind === 'reflected');
      expect(pRef).toBeDefined();
      expect(poleRef).toBeDefined();

      const pDir = { x: pRef!.to.x - pRef!.from.x, y: pRef!.to.y - pRef!.from.y };
      const poleDir = { x: poleRef!.to.x - poleRef!.from.x, y: poleRef!.to.y - poleRef!.from.y };
      // Cross product of parallel vectors is 0
      const cross =
        (pDir.x * poleDir.y - pDir.y * poleDir.x) /
        (Math.hypot(pDir.x, pDir.y) * Math.hypot(poleDir.x, poleDir.y));
      expect(Math.abs(cross)).toBeLessThan(1e-9);

      // Zero NaN coordinates across all ray segments
      for (const ray of res.rays) {
        for (const seg of ray.segments) {
          expect(Number.isNaN(seg.from.x)).toBe(false);
          expect(Number.isNaN(seg.from.y)).toBe(false);
          expect(Number.isNaN(seg.to.x)).toBe(false);
          expect(Number.isNaN(seg.to.y)).toBe(false);
        }
      }
    });
  });

  describe('Convex mirror (f = +10 cm)', () => {
    it('u = -30 cm -> v = +7.5 cm, m = +0.25 (virtual, upright, diminished, non-projectable)', () => {
      const res = solveMirrorSystem(
        baseConfig({ mirrorType: 'convex', focalLengthCm: +10, objectXCm: -30, screenXCm: -12 })
      );
      expect(res.f).toBe(+10);
      expect(res.R).toBe(+20);
      expect(res.v).toBeCloseTo(+7.5, 8);
      expect(res.m).toBeCloseTo(+0.25, 8);
      expect(res.isVirtual).toBe(true);
      expect(res.isReal).toBe(false);
      expect(res.isUpright).toBe(true);
      expect(res.sizeRelation).toBe('diminished');
      expect(res.formulaResidual).toBeLessThan(1e-12);
      expect(res.screen.canProjectOnScreen).toBe(false);
      expect(res.screen.sharpness).toBe(0);
    });
  });

  describe('Plane mirror (u = -12 cm, i = r, and 2*alpha rotation law)', () => {
    it('u = -12 cm -> v = +12 cm, m = +1 (virtual, upright, same size)', () => {
      const res = solveMirrorSystem(
        baseConfig({ mirrorType: 'plane', focalLengthCm: Infinity, objectXCm: -12, planeTiltDeg: 0 })
      );
      expect(res.v).toBeCloseTo(+12, 8);
      expect(res.m).toBeCloseTo(+1, 8);
      expect(res.isVirtual).toBe(true);
      expect(res.isUpright).toBe(true);
      expect(res.sizeRelation).toBe('same-size');
      expect(res.planeImageTip?.x).toBeCloseTo(+12, 8);
      expect(res.planeImageTip?.y).toBeCloseTo(3.5, 8);
      expect(res.screen.canProjectOnScreen).toBe(false);
    });

    it('verifies i = r and exact 2*alpha reflected-ray rotation across tilt angles', () => {
      const angles = [-25, -10, 0, 12.5, 22];
      for (const alpha of angles) {
        const g = solvePlaneGoniometer({ baseIncidenceDeg: 30, mirrorTiltDeg: alpha });
        expect(g.isGrazingOrBackside).toBe(false);
        expect(g.incidenceDeg).toBeCloseTo(Math.abs(30 + alpha), 8);
        expect(g.reflectionDeg).toBeCloseTo(g.incidenceDeg, 8);
        expect(g.reflectedRotationDeg).toBeCloseTo(2 * alpha, 8);

        // Verify angle between baselineReflectedDir and reflectedDir equals |2*alpha|
        const dotVal = Math.max(
          -1,
          Math.min(
            1,
            g.baselineReflectedDir.x * g.reflectedDir.x +
              g.baselineReflectedDir.y * g.reflectedDir.y
          )
        );
        const measuredShiftDeg = (Math.acos(dotVal) * 180) / Math.PI;
        expect(measuredShiftDeg).toBeCloseTo(Math.abs(2 * alpha), 6);
      }
    });
  });

  describe('Boundary, Degenerate & Physical Honesty Checks', () => {
    it('handles normal incidence (i = 0 deg -> r = 0 deg, exact retroreflection)', () => {
      const g = solvePlaneGoniometer({ baseIncidenceDeg: 0, mirrorTiltDeg: 0 });
      expect(g.isNormalIncidence).toBe(true);
      expect(g.incidenceDeg).toBeCloseTo(0, 8);
      expect(g.reflectionDeg).toBeCloseTo(0, 8);
      expect(g.reflectedDir.x).toBeCloseTo(-g.incidentDir.x, 8);
      expect(g.reflectedDir.y).toBeCloseTo(-g.incidentDir.y, 8);

      // Spherical mirror C-ray is normal incidence
      const res = solveMirrorSystem(
        baseConfig({ mirrorType: 'concave', focalLengthCm: -10, objectXCm: -30 })
      );
      const cRay = res.rays.find((r) => r.id === 'C-ray');
      expect(cRay?.isNormalIncidence).toBe(true);
      expect(cRay?.incidenceAngleDeg).toBe(0);
    });

    it('handles flat-curvature limit |R| -> Infinity cleanly as plane mirror', () => {
      const res = solveConjugate('concave', -1e7, -12, 3);
      expect(res.v).toBeCloseTo(+12, 8);
      expect(res.m).toBeCloseTo(+1, 8);
      expect(res.isVirtual).toBe(true);
    });

    it('enforces finite aperture clipping when ray misses mirror rim', () => {
      const res = solveMirrorSystem(
        baseConfig({
          mirrorType: 'concave',
          focalLengthCm: -10,
          objectXCm: -30,
          objectHeightCm: 5.5,
          apertureDiameterCm: 8, // apertureRadius = 4 cm < h = 5.5 cm
        })
      );
      const pRay = res.rays.find((r) => r.id === 'P-ray');
      expect(pRay?.clipped).toBe(true);
      // Clipped ray must not emit a reflected segment
      expect(pRay?.segments.some((s) => s.kind === 'reflected')).toBe(false);
    });

    it('half-mirror opaque cover halves flux without cutting off image position or height', () => {
      const open = solveMirrorSystem(
        baseConfig({ mirrorType: 'concave', focalLengthCm: -10, objectXCm: -30, apertureCover: 'none' })
      );
      const half = solveMirrorSystem(
        baseConfig({
          mirrorType: 'concave',
          focalLengthCm: -10,
          objectXCm: -30,
          apertureCover: 'bottom-half',
        })
      );
      expect(half.v).toBeCloseTo(open.v, 8);
      expect(half.hPrime).toBeCloseTo(open.hPrime, 8);
      expect(half.fluxFraction).toBeCloseTo(0.5, 8);
      expect(half.screen.intensityFraction).toBeCloseTo(0.5, 8);
      // F-ray hits at y = h' = -1.75 cm (lower half), so bottom-half mask blocks it
      const fRay = half.rays.find((r) => r.id === 'F-ray');
      expect(fRay?.blockedByMask).toBe(true);
    });

    it('classifies actual rays as solid and virtual extensions as dashed', () => {
      const convex = solveMirrorSystem(
        baseConfig({ mirrorType: 'convex', focalLengthCm: +10, objectXCm: -30 })
      );
      for (const ray of convex.rays.filter((r) => !r.clipped && !r.blockedByMask)) {
        const incident = ray.segments.find((s) => s.kind === 'incident');
        const reflected = ray.segments.find((s) => s.kind === 'reflected');
        const ext = ray.segments.find((s) => s.kind === 'virtual-extension');
        expect(incident?.style).toBe('solid');
        expect(reflected?.style).toBe('solid');
        expect(ext?.style).toBe('dashed');
      }
    });

    it('computes exact spherical longitudinal aberration in exact-spherical mode', () => {
      const exact = solveMirrorSystem(
        baseConfig({
          mirrorType: 'concave',
          focalLengthCm: -10,
          objectXCm: -30,
          apertureDiameterCm: 16,
          rayTraceMode: 'exact-spherical',
        })
      );
      expect(exact.aberrationShiftCm).not.toBeNull();
      // For a concave mirror (f = -10 cm), marginal parallel rays cross closer to the mirror (x > f)
      expect(exact.aberrationShiftCm!).toBeGreaterThan(0.1);
    });

    it('samples v-vs-u and 1/v-vs-1/u plots and formats CSV cleanly', () => {
      const branches = sampleVvsUCurve('concave', -10);
      expect(branches.length).toBeGreaterThanOrEqual(2); // separated across u = -10 asymptote
      const recip = sampleReciprocalCurve('concave', -10);
      expect(recip.intercept).toBeCloseTo(-0.1, 8);

      const csv = observationsToCsv([
        {
          id: 'obs-1',
          timestamp: '2026-12-11T12:00:00Z',
          mirrorType: 'concave',
          modeTag: 'Explore',
          fCm: -10,
          uCm: -30,
          vCm: -15,
          m: -0.5,
          screenXCm: -15,
          sharpnessPct: 100,
          mirrorTiltDeg: null,
          incidenceDeg: null,
          reflectionDeg: null,
          reflectedRotationDeg: null,
          imageNature: 'Real, Inverted, Diminished',
          notes: 'Beyond C, exact focus',
        },
      ]);
      expect(csv).toContain('Mirror Type');
      expect(csv).toContain('"Beyond C, exact focus"');
    });
  });
});
