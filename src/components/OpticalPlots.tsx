import React, { useState } from 'react';
import {
  sampleReciprocalCurve,
  sampleVvsUCurve,
  type MirrorSolveResult,
  type ObservationRecord,
} from '../physics';

interface Props {
  result: MirrorSolveResult;
  observations: ObservationRecord[];
}

export const OpticalPlots: React.FC<Props> = ({ result, observations }) => {
  const [plotKind, setPlotKind] = useState<'reciprocal' | 'vu'>('reciprocal');

  const W = 340;
  const H = 210;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const isPlane = result.mirrorType === 'plane';
  const fMag = Number.isFinite(result.f) ? Math.abs(result.f) : 10;

  if (plotKind === 'reciprocal') {
    const { points, intercept } = sampleReciprocalCurve(result.mirrorType, fMag);
    const xMin = -0.35;
    const xMax = 0.05;
    const yMin = -0.3;
    const yMax = 0.3;
    const mapX = (x: number) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
    const mapY = (y: number) => padT + ((yMax - y) / (yMax - yMin)) * plotH;

    const currentInvU = result.u !== 0 ? 1 / result.u : null;
    const currentInvV = !result.isAfocal && Number.isFinite(result.v) && result.v !== 0 ? 1 / result.v : 0;

    const loggedDots = observations
      .filter((o) => o.mirrorType === result.mirrorType && o.uCm && o.vCm)
      .map((o) => ({ x: 1 / o.uCm!, y: 1 / o.vCm!, id: o.id }))
      .filter((p) => p.x >= xMin && p.x <= xMax && p.y >= yMin && p.y <= yMax);

    return (
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 8,
            gap: 8,
          }}
        >
          <span className="tier-badge g12">Grade 12 Plot</span>
          <div className="segmented" role="group" aria-label="Graph type">
            <button
              type="button"
              aria-pressed={true}
              onClick={() => setPlotKind('reciprocal')}
            >
              1/v vs 1/u
            </button>
            <button
              type="button"
              aria-pressed={false}
              onClick={() => setPlotKind('vu')}
            >
              v vs u
            </button>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          width="100%"
          role="img"
          aria-label="Graph of reciprocal image distance 1/v versus reciprocal object distance 1/u"
          style={{
            background: 'var(--bg-canvas)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 8,
          }}
        >
          {/* Axes */}
          <line x1={padL} y1={mapY(0)} x2={W - padR} y2={mapY(0)} stroke="#8b94a5" strokeWidth="1" />
          <line x1={mapX(0)} y1={padT} x2={mapX(0)} y2={H - padB} stroke="#8b94a5" strokeWidth="1" />

          {/* Linear curve 1/v = 1/f - 1/u */}
          <polyline
            fill="none"
            stroke="var(--ray-reflected)"
            strokeWidth="2.2"
            points={points.map((p) => `${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)}`).join(' ')}
          />

          {/* Intercept markers */}
          {!isPlane && Math.abs(intercept) <= 0.29 && (
            <>
              <circle cx={mapX(0)} cy={mapY(intercept)} r="3.5" fill="var(--brass)" />
              <text
                x={mapX(0) - 4}
                y={mapY(intercept) - 6}
                textAnchor="end"
                fontSize="9.5"
                fill="var(--brass)"
                fontFamily="var(--font-mono)"
              >
                1/f={intercept.toFixed(2)}
              </text>
            </>
          )}

          {/* Logged observation points */}
          {loggedDots.map((d) => (
            <circle
              key={d.id}
              cx={mapX(d.x)}
              cy={mapY(d.y)}
              r="3.5"
              fill="var(--emerald)"
              stroke="#fff"
              strokeWidth="1"
            />
          ))}

          {/* Current live point */}
          {currentInvU !== null &&
            currentInvU >= xMin &&
            currentInvU <= xMax &&
            currentInvV >= yMin &&
            currentInvV <= yMax && (
              <circle
                cx={mapX(currentInvU)}
                cy={mapY(currentInvV)}
                r="5.5"
                fill="var(--sakura-accent)"
                stroke="#fff"
                strokeWidth="2"
              />
            )}

          {/* Axis labels */}
          <text x={W / 2} y={H - 8} textAnchor="middle" fontSize="10.5" fill="var(--ink-secondary)">
            1/u (cm⁻¹)
          </text>
          <text
            x={13}
            y={H / 2}
            textAnchor="middle"
            fontSize="10.5"
            fill="var(--ink-secondary)"
            transform={`rotate(-90 13 ${H / 2})`}
          >
            1/v (cm⁻¹)
          </text>
        </svg>
        <p style={{ margin: '5px 0 0', fontSize: 11.5, color: 'var(--ink-muted)' }}>
          Slope = −1; intercepts on both axes equal{' '}
          <span className="mono">1/f = {isPlane ? '0' : intercept.toFixed(3)} cm⁻¹</span>.
        </p>
      </div>
    );
  }

  // v vs u hyperbola
  const branches = sampleVvsUCurve(result.mirrorType, fMag, -60, -2, 160);
  const xMin = -60;
  const xMax = 0;
  const yMin = -60;
  const yMax = 40;
  const mapX = (x: number) => padL + ((x - xMin) / (xMax - xMin)) * plotW;
  const mapY = (y: number) => padT + ((yMax - y) / (yMax - yMin)) * plotH;

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 8,
          gap: 8,
        }}
      >
        <span className="tier-badge g12">Grade 12 Plot</span>
        <div className="segmented" role="group" aria-label="Graph type">
          <button
            type="button"
            aria-pressed={false}
            onClick={() => setPlotKind('reciprocal')}
          >
            1/v vs 1/u
          </button>
          <button
            type="button"
            aria-pressed={true}
            onClick={() => setPlotKind('vu')}
          >
            v vs u
          </button>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label="Graph of image distance v versus object distance u"
        style={{
          background: 'var(--bg-canvas)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 8,
        }}
      >
        {/* Zero line v = 0 */}
        <line x1={padL} y1={mapY(0)} x2={W - padR} y2={mapY(0)} stroke="#8b94a5" strokeWidth="1" />
        {/* Asymptotes for concave */}
        {result.mirrorType === 'concave' && (
          <>
            <line
              x1={mapX(result.f)}
              y1={padT}
              x2={mapX(result.f)}
              y2={H - padB}
              stroke="var(--sakura-border)"
              strokeDasharray="4 3"
            />
            <line
              x1={padL}
              y1={mapY(result.f)}
              x2={W - padR}
              y2={mapY(result.f)}
              stroke="var(--sakura-border)"
              strokeDasharray="4 3"
            />
            <text x={mapX(result.f) + 3} y={padT + 11} fontSize="9.5" fill="var(--sakura-accent)">
              u = f
            </text>
          </>
        )}

        {branches.map((branch, idx) => (
          <polyline
            key={idx}
            fill="none"
            stroke="var(--ray-reflected)"
            strokeWidth="2.2"
            points={branch
              .filter((p) => p.y >= yMin && p.y <= yMax)
              .map((p) => `${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)}`)
              .join(' ')}
          />
        ))}

        {/* Current point */}
        {!result.isAfocal &&
          Number.isFinite(result.v) &&
          result.v >= yMin &&
          result.v <= yMax && (
            <circle
              cx={mapX(result.u)}
              cy={mapY(result.v)}
              r="5.5"
              fill="var(--sakura-accent)"
              stroke="#fff"
              strokeWidth="2"
            />
          )}

        <text x={W / 2} y={H - 8} textAnchor="middle" fontSize="10.5" fill="var(--ink-secondary)">
          u (cm) [in front &lt; 0]
        </text>
        <text
          x={13}
          y={H / 2}
          textAnchor="middle"
          fontSize="10.5"
          fill="var(--ink-secondary)"
          transform={`rotate(-90 13 ${H / 2})`}
        >
          v (cm)
        </text>
      </svg>
      <p style={{ margin: '5px 0 0', fontSize: 11.5, color: 'var(--ink-muted)' }}>
        {result.mirrorType === 'concave'
          ? 'Rectangular hyperbola with asymptotes at u = f and v = f; virtual branch lies above v = 0.'
          : result.mirrorType === 'convex'
            ? 'Convex mirror image always stays strictly between v = 0 and v = +f behind the mirror.'
            : 'Plane mirror obeys the straight line v = −u.'}
      </p>
    </div>
  );
};
