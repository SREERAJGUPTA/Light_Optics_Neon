import type { MirrorType, ObservationRecord } from './types';
import { solveConjugate } from './mirrorSolver';

export interface GraphPoint {
  x: number;
  y: number;
}

/**
 * Samples the v vs u hyperbola curve (left and right branches separated across the u = f asymptote).
 */
export function sampleVvsUCurve(
  mirrorType: MirrorType,
  focalLengthCm: number,
  uMin = -60,
  uMax = -2,
  steps = 120
): GraphPoint[][] {
  if (mirrorType === 'plane') {
    return [
      [
        { x: uMin, y: -uMin },
        { x: uMax, y: -uMax },
      ],
    ];
  }

  const branches: GraphPoint[][] = [[]];
  for (let i = 0; i <= steps; i++) {
    const u = uMin + ((uMax - uMin) * i) / steps;
    const res = solveConjugate(mirrorType, focalLengthCm, u, 1);
    if (res.isAfocal || !Number.isFinite(res.v) || Math.abs(res.v) > 80) {
      if (branches[branches.length - 1].length > 0) {
        branches.push([]);
      }
      continue;
    }
    branches[branches.length - 1].push({ x: u, y: res.v });
  }
  return branches.filter((b) => b.length >= 2);
}

/**
 * Samples the linear 1/v vs 1/u plot (NCERT Board standard graph).
 * Intercepts at (1/f, 0) and (0, 1/f), slope = -1.
 */
export function sampleReciprocalCurve(
  mirrorType: MirrorType,
  focalLengthCm: number
): { points: GraphPoint[]; intercept: number } {
  if (mirrorType === 'plane') {
    return {
      intercept: 0,
      points: [
        { x: -0.3, y: 0.3 },
        { x: 0, y: 0 },
      ],
    };
  }
  const f = mirrorType === 'concave' ? -Math.abs(focalLengthCm) : Math.abs(focalLengthCm);
  const invF = 1 / f;
  // u in [-60, -3] => 1/u in [-0.333, -0.0167]
  const invUMin = -0.32;
  const invUMax = -0.015;
  return {
    intercept: invF,
    points: [
      { x: invUMin, y: invF - invUMin },
      { x: invUMax, y: invF - invUMax },
    ],
  };
}

/**
 * Exports learner observation records as an RFC-4180 CSV string.
 */
export function observationsToCsv(records: ObservationRecord[]): string {
  const headers = [
    'ID',
    'Timestamp',
    'Mirror Type',
    'Mode',
    'f (cm)',
    'u (cm)',
    'v (cm)',
    'Magnification m',
    'Screen x_s (cm)',
    'Sharpness (%)',
    'Mirror Tilt alpha (deg)',
    'Incidence i (deg)',
    'Reflection r (deg)',
    'Reflected Shift 2*alpha (deg)',
    'Image Nature',
    'Notes',
  ];

  const escapeCell = (val: string | number | null): string => {
    if (val === null || val === undefined) return '';
    const str = typeof val === 'number' ? (Number.isFinite(val) ? val.toFixed(3) : 'Infinity') : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = records.map((r) =>
    [
      r.id,
      r.timestamp,
      r.mirrorType,
      r.modeTag,
      r.fCm,
      r.uCm,
      r.vCm,
      r.m,
      r.screenXCm,
      r.sharpnessPct,
      r.mirrorTiltDeg,
      r.incidenceDeg,
      r.reflectionDeg,
      r.reflectedRotationDeg,
      r.imageNature,
      r.notes,
    ]
      .map(escapeCell)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\r\n');
}
