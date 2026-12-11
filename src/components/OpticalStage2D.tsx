import React, { useCallback, useRef, useState } from 'react';
import {
  DEG_TO_RAD,
  mirrorSurfaceX,
  RAD_TO_DEG,
  type MirrorSolveResult,
  type PlaneGoniometerResult,
  type Vec2,
} from '../physics';
import { useStudioStore } from '../store/useStudioStore';
import { DERIVATION_STEPS } from '../data/curriculum';

interface Props {
  result: MirrorSolveResult;
  goniometer: PlaneGoniometerResult;
}

const W = 920;
const H = 520;

type DragTarget = 'none' | 'object-x' | 'object-tip' | 'screen-x' | 'plane-tilt' | 'laser-angle';

function buildArrowheadPoints(from: Vec2, to: Vec2, frac = 0.55, size = 7): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < 22) return '';
  const ux = dx / len;
  const uy = dy / len;
  const mx = from.x + dx * frac;
  const my = from.y + dy * frac;
  const px = -uy;
  const py = ux;
  const tipX = mx + ux * (size * 0.6);
  const tipY = my + uy * (size * 0.6);
  const b1X = mx - ux * (size * 0.55) + px * (size * 0.48);
  const b1Y = my - uy * (size * 0.55) + py * (size * 0.48);
  const b2X = mx - ux * (size * 0.55) - px * (size * 0.48);
  const b2Y = my - uy * (size * 0.55) - py * (size * 0.48);
  return `${tipX.toFixed(1)},${tipY.toFixed(1)} ${b1X.toFixed(1)},${b1Y.toFixed(1)} ${b2X.toFixed(1)},${b2Y.toFixed(1)}`;
}

function describeArc(
  cx: number,
  cy: number,
  radius: number,
  startAngleDeg: number,
  endAngleDeg: number
): string {
  // SVG y goes down, math y goes up => negate angle
  const a1 = -startAngleDeg * DEG_TO_RAD;
  const a2 = -endAngleDeg * DEG_TO_RAD;
  const x1 = cx + radius * Math.cos(a1);
  const y1 = cy + radius * Math.sin(a1);
  const x2 = cx + radius * Math.cos(a2);
  const y2 = cy + radius * Math.sin(a2);
  const delta = endAngleDeg - startAngleDeg;
  const largeArc = Math.abs(delta) > 180 ? 1 : 0;
  const sweep = delta > 0 ? 0 : 1; // CCW positive in math -> sweep 0 in SVG
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${radius} ${radius} 0 ${largeArc} ${sweep} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export const OpticalStage2D: React.FC<Props> = ({ result, goniometer }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragTarget, setDragTarget] = useState<DragTarget>('none');

  const {
    mirrorType,
    planeSubMode,
    gradeTier,
    showScreen,
    visibleRays,
    showVirtualExtensions,
    showDerivationOverlay,
    derivationStep,
    apertureCover,
    setObjectXCm,
    setObjectHeightCm,
    setScreenXCm,
    setPlaneTiltDeg,
    setBaseIncidenceDeg,
  } = useStudioStore();

  const isGoniometer = mirrorType === 'plane' && planeSubMode === 'goniometer';

  // Coordinate mapping (strictly 1:1 Euclidean aspect ratio)
  const ox = isGoniometer ? 510 : 610;
  const oy = 260;
  const scale = isGoniometer ? 11.5 : 10;

  const toSvg = useCallback(
    (p: Vec2): Vec2 => ({
      x: ox + p.x * scale,
      y: oy - p.y * scale,
    }),
    [ox, oy, scale]
  );

  const clientToWorld = useCallback(
    (clientX: number, clientY: number): Vec2 | null => {
      const svg = svgRef.current;
      if (!svg) return null;
      const rect = svg.getBoundingClientRect();
      const sx = ((clientX - rect.left) / rect.width) * W;
      const sy = ((clientY - rect.top) / rect.height) * H;
      return {
        x: (sx - ox) / scale,
        y: (oy - sy) / scale,
      };
    },
    [ox, oy, scale]
  );

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragTarget === 'none') return;
    const world = clientToWorld(e.clientX, e.clientY);
    if (!world) return;

    if (dragTarget === 'object-x') {
      setObjectXCm(world.x);
    } else if (dragTarget === 'object-tip') {
      setObjectXCm(world.x);
      setObjectHeightCm(world.y);
    } else if (dragTarget === 'screen-x') {
      setScreenXCm(world.x);
    } else if (dragTarget === 'plane-tilt') {
      // Mirror top arm tangent is (-sin alpha, cos alpha) => angle from +y axis CCW is alpha
      const rawAngle = Math.atan2(-world.x, world.y) * RAD_TO_DEG;
      setPlaneTiltDeg(rawAngle);
    } else if (dragTarget === 'laser-angle') {
      // Laser sits on left side (-x, +y), angle above -x axis is i0
      if (world.x < -1) {
        const i0 = Math.atan2(world.y, -world.x) * RAD_TO_DEG;
        setBaseIncidenceDeg(i0);
      }
    }
  };

  const endDrag = () => setDragTarget('none');

  const handleKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (isGoniometer) {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPlaneTiltDeg(goniometer.mirrorTiltDeg + 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPlaneTiltDeg(goniometer.mirrorTiltDeg - 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setBaseIncidenceDeg(goniometer.baseIncidenceDeg + 1);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setBaseIncidenceDeg(goniometer.baseIncidenceDeg - 1);
      }
      return;
    }

    const step = 0.5;
    if (e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      setScreenXCm(result.screen.screenX + (e.key === 'ArrowLeft' ? -step : step));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setObjectXCm(result.u - step);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setObjectXCm(result.u + step);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setObjectHeightCm(result.h + 0.2);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setObjectHeightCm(result.h - 0.2);
    }
  };

  // =========================================================================
  // RENDER A: PLANE MIRROR LASER GONIOMETER (i = r & 2*alpha Rotation Law)
  // =========================================================================
  if (isGoniometer) {
    const pCenter = toSvg({ x: 0, y: 0 });
    const [mStart, mEnd] = goniometer.mirrorEndpoints;
    const ms = toSvg(mStart);
    const me = toSvg(mEnd);
    const protractorR = 195;

    // Laser emitter visual position
    const laserWorld: Vec2 = {
      x: -goniometer.incidentDir.x * 21,
      y: -goniometer.incidentDir.y * 21,
    };
    const laserSvg = toSvg(laserWorld);

    // Mirror drag handle at upper tip of mirror
    const handleWorld: Vec2 = {
      x: mEnd.x * 1.15,
      y: mEnd.y * 1.15,
    };
    const handleSvg = toSvg(handleWorld);

    // Angles for arc wedges (in standard math degrees: 180° is -x)
    const incBackAngle = 180 - goniometer.baseIncidenceDeg;
    const normalAngle = 180 + goniometer.mirrorTiltDeg;
    const refAngle = 180 + goniometer.baseIncidenceDeg + 2 * goniometer.mirrorTiltDeg;
    const baseRefAngle = 180 + goniometer.baseIncidenceDeg;

    return (
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        height="100%"
        tabIndex={0}
        role="application"
        aria-label="Interactive 2D Plane Mirror Laser Goniometer. Use Left and Right arrows to rotate the mirror, Up and Down arrows to change laser incidence angle."
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        onKeyDown={handleKeyDown}
        style={{ display: 'block', cursor: dragTarget !== 'none' ? 'grabbing' : 'default' }}
      >
        <defs>
          <pattern id="washi-grid" width="23" height="23" patternUnits="userSpaceOnUse">
            <path d="M 23 0 L 0 0 0 23" fill="none" stroke="#ece4d6" strokeWidth="1" />
          </pattern>
        </defs>

        <rect width={W} height={H} fill="url(#washi-grid)" />

        {/* Engraved Brass Protractor Ring */}
        <circle
          cx={pCenter.x}
          cy={pCenter.y}
          r={protractorR}
          fill="rgba(246, 237, 217, 0.34)"
          stroke="#c9b489"
          strokeWidth="1.8"
        />
        <circle
          cx={pCenter.x}
          cy={pCenter.y}
          r={protractorR - 14}
          fill="none"
          stroke="#dfd1b2"
          strokeWidth="1"
          strokeDasharray="3 4"
        />

        {/* Protractor degree ticks (every 5 deg, labels every 15 deg on left half) */}
        {Array.from({ length: 72 }, (_, idx) => idx * 5).map((deg) => {
          const rad = -deg * DEG_TO_RAD;
          const isMajor = deg % 15 === 0;
          const r1 = protractorR;
          const r2 = isMajor ? protractorR - 12 : protractorR - 6;
          const x1 = pCenter.x + r1 * Math.cos(rad);
          const y1 = pCenter.y + r1 * Math.sin(rad);
          const x2 = pCenter.x + r2 * Math.cos(rad);
          const y2 = pCenter.y + r2 * Math.sin(rad);
          const labelDeg = Math.abs(deg - 180);
          return (
            <g key={deg}>
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={isMajor ? '#8a641f' : '#c6b799'}
                strokeWidth={isMajor ? 1.5 : 1}
              />
              {isMajor && deg >= 90 && deg <= 270 && (
                <text
                  x={pCenter.x + (protractorR + 15) * Math.cos(rad)}
                  y={pCenter.y + (protractorR + 15) * Math.sin(rad) + 3.5}
                  textAnchor="middle"
                  fontSize="10"
                  fontFamily="var(--font-mono)"
                  fill="#7a5e2d"
                >
                  {labelDeg}°
                </text>
              )}
            </g>
          );
        })}

        {/* Fixed Reference Axis (alpha = 0 normal & vertical baseline) */}
        <line
          x1={pCenter.x - 245}
          y1={pCenter.y}
          x2={pCenter.x + 180}
          y2={pCenter.y}
          stroke="#c2b7a6"
          strokeWidth="1.2"
          strokeDasharray="6 4"
        />
        <line
          x1={pCenter.x}
          y1={pCenter.y - 125}
          x2={pCenter.x}
          y2={pCenter.y + 125}
          stroke="#d7ccbc"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />

        {/* Angle Arcs: i, r, and 2*alpha shift */}
        {!goniometer.isGrazingOrBackside && (
          <g>
            {/* Angle of incidence arc */}
            {goniometer.incidenceDeg > 1 && (
              <path
                d={describeArc(pCenter.x, pCenter.y, 72, incBackAngle, normalAngle)}
                fill="none"
                stroke="var(--ray-incident)"
                strokeWidth="2.5"
              />
            )}
            {/* Angle of reflection arc */}
            {goniometer.reflectionDeg > 1 && (
              <path
                d={describeArc(pCenter.x, pCenter.y, 82, normalAngle, refAngle)}
                fill="none"
                stroke="var(--ray-reflected)"
                strokeWidth="2.5"
              />
            )}
            {/* 2*alpha rotation wedge */}
            {Math.abs(goniometer.mirrorTiltDeg) > 1 && (
              <>
                <path
                  d={`M ${pCenter.x} ${pCenter.y} L ${(pCenter.x + 125 * Math.cos(-baseRefAngle * DEG_TO_RAD)).toFixed(1)} ${(pCenter.y + 125 * Math.sin(-baseRefAngle * DEG_TO_RAD)).toFixed(1)} A 125 125 0 0 ${goniometer.mirrorTiltDeg > 0 ? 0 : 1} ${(pCenter.x + 125 * Math.cos(-refAngle * DEG_TO_RAD)).toFixed(1)} ${(pCenter.y + 125 * Math.sin(-refAngle * DEG_TO_RAD)).toFixed(1)} Z`}
                  fill="rgba(181, 56, 90, 0.14)"
                />
                <path
                  d={describeArc(pCenter.x, pCenter.y, 125, baseRefAngle, refAngle)}
                  fill="none"
                  stroke="var(--sakura-accent)"
                  strokeWidth="2.5"
                />
                <text
                  x={
                    pCenter.x +
                    146 *
                      Math.cos(-((baseRefAngle + refAngle) / 2) * DEG_TO_RAD)
                  }
                  y={
                    pCenter.y +
                    146 *
                      Math.sin(-((baseRefAngle + refAngle) / 2) * DEG_TO_RAD)
                  }
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                  fill="var(--sakura-accent)"
                >
                  2α = {goniometer.reflectedRotationDeg >= 0 ? '+' : ''}
                  {goniometer.reflectedRotationDeg.toFixed(1)}°
                </text>
              </>
            )}
          </g>
        )}

        {/* Ray Segments */}
        {goniometer.segments.map((seg, i) => {
          const p1 = toSvg(seg.from);
          const p2 = toSvg(seg.to);
          if (seg.kind === 'virtual-extension' && !showVirtualExtensions) return null;

          const color =
            seg.kind === 'incident'
              ? 'var(--ray-incident)'
              : seg.kind === 'reflected'
                ? 'var(--ray-reflected)'
                : seg.kind === 'reference-reflected'
                  ? '#8da5bd'
                  : seg.kind === 'normal'
                    ? 'var(--brass)'
                    : 'var(--ray-virtual)';

          const width =
            seg.kind === 'incident' || seg.kind === 'reflected' ? 3 : 1.8;

          const arrowPts =
            seg.kind === 'incident' || seg.kind === 'reflected'
              ? buildArrowheadPoints(p1, p2, 0.55, 9)
              : '';

          return (
            <g key={i}>
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={color}
                strokeWidth={width}
                strokeDasharray={seg.style === 'dashed' ? '6 5' : undefined}
                strokeLinecap="round"
              />
              {arrowPts && <polygon points={arrowPts} fill={color} />}
            </g>
          );
        })}

        {/* Normal Label */}
        <text
          x={pCenter.x + goniometer.normalDir.x * 172}
          y={pCenter.y - goniometer.normalDir.y * 172 - 8}
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill="var(--brass)"
        >
          Normal (N)
        </text>

        {/* Plane Mirror Bar with Silvered Backing & Reflective Front */}
        <g>
          {/* Silvered backing offset behind mirror */}
          <line
            x1={ms.x - goniometer.normalDir.x * 5}
            y1={ms.y + goniometer.normalDir.y * 5}
            x2={me.x - goniometer.normalDir.x * 5}
            y2={me.y + goniometer.normalDir.y * 5}
            stroke="#7d8699"
            strokeWidth="6"
            strokeLinecap="round"
          />
          {/* Polished front glass */}
          <line
            x1={ms.x}
            y1={ms.y}
            x2={me.x}
            y2={me.y}
            stroke="#1b6ca8"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          {/* Pivot center pin */}
          <circle
            cx={pCenter.x}
            cy={pCenter.y}
            r="6"
            fill="var(--brass-mid)"
            stroke="#fff"
            strokeWidth="2"
          />
        </g>

        {/* Draggable Mirror Rotation Handle */}
        <g
          style={{ cursor: 'grab' }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setDragTarget('plane-tilt');
          }}
        >
          <circle
            cx={handleSvg.x}
            cy={handleSvg.y}
            r="14"
            fill="var(--sakura-soft)"
            stroke="var(--sakura-accent)"
            strokeWidth="2.5"
          />
          <text
            x={handleSvg.x}
            y={handleSvg.y + 4}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="var(--sakura-accent)"
          >
            α
          </text>
          <text
            x={handleSvg.x + 18}
            y={handleSvg.y + 4}
            fontSize="11"
            fontWeight="700"
            fill="var(--sakura-accent)"
          >
            Drag to Pivot ({goniometer.mirrorTiltDeg >= 0 ? '+' : ''}
            {goniometer.mirrorTiltDeg.toFixed(1)}°)
          </text>
        </g>

        {/* Draggable Laser Emitter Housing */}
        <g
          style={{ cursor: 'grab' }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setDragTarget('laser-angle');
          }}
        >
          <circle
            cx={laserSvg.x}
            cy={laserSvg.y}
            r="16"
            fill="var(--ink-primary)"
            stroke="var(--ray-incident)"
            strokeWidth="3"
          />
          <circle cx={laserSvg.x} cy={laserSvg.y} r="5" fill="#ff7062" />
          <text
            x={laserSvg.x}
            y={laserSvg.y - 22}
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="700"
            fill="var(--ink-primary)"
          >
            Laser (i₀ = {goniometer.baseIncidenceDeg.toFixed(0)}°)
          </text>
        </g>

        {/* Floating Live Law-of-Reflection Card (positioned in clear top-right virtual space) */}
        <g transform="translate(646, 16)">
          <rect
            width="256"
            height="104"
            rx="10"
            fill="rgba(255,255,255,0.95)"
            stroke="var(--border-strong)"
          />
          <text x="14" y="23" fontSize="11" fontWeight="700" fill="var(--sakura-accent)">
            LAW OF REFLECTION &amp; 2α THEOREM
          </text>
          {goniometer.isGrazingOrBackside ? (
            <text x="14" y="48" fontSize="12" fontWeight="700" fill="var(--amber-warn)">
              Grazing / Backside Incidence — Rotate back
            </text>
          ) : (
            <>
              <text
                x="14"
                y="46"
                fontSize="13"
                fontWeight="700"
                fontFamily="var(--font-mono)"
                fill="var(--ink-primary)"
              >
                i = {goniometer.incidenceDeg.toFixed(1)}°   |   r ={' '}
                {goniometer.reflectionDeg.toFixed(1)}°
              </text>
              <text
                x="14"
                y="68"
                fontSize="12.5"
                fontWeight="700"
                fontFamily="var(--font-mono)"
                fill="var(--sakura-accent)"
              >
                Mirror α = {goniometer.mirrorTiltDeg >= 0 ? '+' : ''}
                {goniometer.mirrorTiltDeg.toFixed(1)}° → Δθ ={' '}
                {goniometer.reflectedRotationDeg >= 0 ? '+' : ''}
                {goniometer.reflectedRotationDeg.toFixed(1)}°
              </text>
              <text x="14" y="89" fontSize="11" fill="var(--ink-secondary)">
                {goniometer.isNormalIncidence
                  ? 'Normal incidence (i = r = 0°): beam retroreflects!'
                  : 'Verified: i = r and reflected ray rotates by 2α.'}
              </text>
            </>
          )}
        </g>
      </svg>
    );
  }

  // =========================================================================
  // RENDER B: SPHERICAL (CONCAVE / CONVEX) & PLANE OBJECT–IMAGE OPTICAL BENCH
  // =========================================================================
  const a = result.apertureRadiusCm;
  const isFlat = mirrorType === 'plane' || !Number.isFinite(result.R);

  // Build smooth SVG path for mirror arc
  const buildMirrorPath = (
    yMin: number,
    yMax: number,
    xOffsetPx = 0
  ): string => {
    const steps = 36;
    const pts: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const y = yMin + ((yMax - yMin) * i) / steps;
      let worldPt: Vec2;
      if (isFlat) {
        const rad = useStudioStore.getState().planeTiltDeg * DEG_TO_RAD;
        worldPt = { x: -Math.sin(rad) * y, y: Math.cos(rad) * y };
      } else {
        worldPt = { x: mirrorSurfaceX(y, result.R), y };
      }
      const sp = toSvg(worldPt);
      pts.push(`${(sp.x + xOffsetPx).toFixed(1)},${sp.y.toFixed(1)}`);
    }
    return `M ${pts.join(' L ')}`;
  };

  const mirrorFrontPath = buildMirrorPath(-a, +a, 0);
  const mirrorBackPath = buildMirrorPath(-a, +a, 5);

  const maskPath =
    apertureCover === 'bottom-half'
      ? buildMirrorPath(-a, 0, -2)
      : apertureCover === 'top-half'
        ? buildMirrorPath(0, +a, -2)
        : null;

  // Filter rays by user toggle checkboxes
  const filteredRays = result.rays.filter((r) => {
    if (r.id === 'P-ray') return visibleRays.pRay;
    if (r.id === 'F-ray') return visibleRays.fRay;
    if (r.id === 'C-ray') return visibleRays.cRay;
    if (r.id === 'Pole-ray') return visibleRays.poleRay;
    return true;
  });

  const objBase = toSvg({ x: result.u, y: 0 });
  const objTip = toSvg({ x: result.u, y: result.h });
  const screenTop = toSvg({ x: result.screen.screenX, y: 9.5 });
  const screenBot = toSvg({ x: result.screen.screenX, y: -9.5 });

  // Image arrow endpoints
  let imgBase: Vec2 | null = null;
  let imgTip: Vec2 | null = null;
  if (mirrorType === 'plane' && result.planeImageBase && result.planeImageTip) {
    imgBase = toSvg(result.planeImageBase);
    imgTip = toSvg(result.planeImageTip);
  } else if (!result.isAfocal && Number.isFinite(result.v) && Number.isFinite(result.hPrime)) {
    imgBase = toSvg({ x: result.v, y: 0 });
    imgTip = toSvg({ x: result.v, y: result.hPrime });
  }

  const activeDerivation = DERIVATION_STEPS[derivationStep];
  const dg = result.derivationGeometry;

  // Ruler ticks along optical rail (-55 to +30 cm every 5 cm)
  const ticks: number[] = [];
  for (let x = -55; x <= 25; x += 5) ticks.push(x);

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      height="100%"
      tabIndex={0}
      role="application"
      aria-label="Interactive 2D Optical Bench Diagram. Use Left and Right arrows to slide the object, Shift plus Left or Right to slide the focusing screen, Up and Down to resize object height."
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerLeave={endDrag}
      onKeyDown={handleKeyDown}
      style={{ display: 'block', cursor: dragTarget !== 'none' ? 'grabbing' : 'default' }}
    >
      <defs>
        <pattern id="atelier-grid" width="25" height="25" patternUnits="userSpaceOnUse">
          <path d="M 25 0 L 0 0 0 25" fill="none" stroke="#efe8dc" strokeWidth="1" />
        </pattern>
      </defs>

      {/* Washi Drafting Grid */}
      <rect width={W} height={H} fill="url(#atelier-grid)" />

      {/* Virtual Space Shading (behind mirror x > 0) */}
      <rect
        x={ox}
        y={0}
        width={W - ox}
        height={H}
        fill="rgba(107, 76, 154, 0.045)"
      />
      <text
        x={ox + 12}
        y={24}
        fontSize="10.5"
        fontWeight="700"
        letterSpacing="0.06em"
        fill="var(--ray-virtual)"
      >
        VIRTUAL SPACE (+x, BEHIND MIRROR)
      </text>
      <text
        x={18}
        y={24}
        fontSize="10.5"
        fontWeight="700"
        letterSpacing="0.06em"
        fill="var(--ink-muted)"
      >
        REAL SPACE (−x, IN FRONT OF MIRROR)
      </text>

      {/* Engraved Brass Optical Rail & Ruler along Bottom */}
      <rect x={20} y={H - 42} width={W - 40} height={24} rx="5" fill="#f3ead9" stroke="#cbb892" />
      {ticks.map((cm) => {
        const sx = ox + cm * scale;
        const isMajor = cm % 10 === 0;
        return (
          <g key={cm}>
            <line
              x1={sx}
              y1={H - 42}
              x2={sx}
              y2={H - (isMajor ? 31 : 36)}
              stroke="#8a641f"
              strokeWidth={isMajor ? 1.4 : 0.9}
            />
            {isMajor && (
              <text
                x={sx}
                y={H - 22}
                textAnchor="middle"
                fontSize="9.5"
                fontFamily="var(--font-mono)"
                fill="#6e5019"
              >
                {gradeTier === 'grade-12' && cm > 0 ? `+${cm}` : cm}
              </text>
            )}
          </g>
        );
      })}

      {/* Principal Axis */}
      <line
        x1={16}
        y1={oy}
        x2={W - 16}
        y2={oy}
        stroke="#8b94a5"
        strokeWidth="1.4"
        strokeDasharray="7 5"
      />

      {/* Similar-Triangles Derivation Overlay (Stage 2 Interactive Proof) */}
      {showDerivationOverlay && dg && (
        <g>
          {(activeDerivation.triangleHighlight === 'pole-pair' ||
            activeDerivation.triangleHighlight === 'combine') && (
            <>
              <polygon
                points={`${toSvg(dg.A).x},${toSvg(dg.A).y} ${toSvg(dg.B).x},${toSvg(dg.B).y} ${toSvg(dg.P).x},${toSvg(dg.P).y}`}
                fill="rgba(181, 56, 90, 0.16)"
                stroke="var(--sakura-accent)"
                strokeWidth="1.8"
              />
              <polygon
                points={`${toSvg(dg.APrime).x},${toSvg(dg.APrime).y} ${toSvg(dg.BPrime).x},${toSvg(dg.BPrime).y} ${toSvg(dg.P).x},${toSvg(dg.P).y}`}
                fill="rgba(21, 101, 160, 0.18)"
                stroke="var(--ray-reflected)"
                strokeWidth="1.8"
              />
            </>
          )}
          {(activeDerivation.triangleHighlight === 'focus-pair' ||
            activeDerivation.triangleHighlight === 'combine') && (
            <>
              <polygon
                points={`${toSvg(dg.M).x},${toSvg(dg.M).y} ${toSvg(dg.P).x},${toSvg(dg.P).y} ${toSvg(dg.F).x},${toSvg(dg.F).y}`}
                fill="rgba(182, 141, 64, 0.22)"
                stroke="var(--brass)"
                strokeWidth="1.8"
              />
              <polygon
                points={`${toSvg(dg.APrime).x},${toSvg(dg.APrime).y} ${toSvg(dg.BPrime).x},${toSvg(dg.BPrime).y} ${toSvg(dg.F).x},${toSvg(dg.F).y}`}
                fill="rgba(27, 115, 80, 0.2)"
                stroke="var(--emerald)"
                strokeWidth="1.8"
              />
            </>
          )}
          {/* Vertex Labels A, B, A', B', M */}
          {[
            { pt: dg.A, lbl: 'A', dy: -10 },
            { pt: dg.B, lbl: 'B', dy: 16 },
            { pt: dg.APrime, lbl: 'A′', dy: dg.APrime.y < 0 ? 16 : -10 },
            { pt: dg.BPrime, lbl: 'B′', dy: dg.APrime.y < 0 ? -8 : 16 },
            { pt: dg.M, lbl: 'M', dy: -8 },
          ].map((v) => {
            const sp = toSvg(v.pt);
            return (
              <text
                key={v.lbl}
                x={sp.x + 6}
                y={sp.y + v.dy}
                fontSize="12"
                fontWeight="800"
                fontFamily="var(--font-serif)"
                fill="var(--ink-primary)"
              >
                {v.lbl}
              </text>
            );
          })}
        </g>
      )}

      {/* Traced Optical Rays (Solid Actual + Dashed Virtual Extensions) */}
      {filteredRays.map((ray) => (
        <g key={ray.id}>
          {ray.segments.map((seg, idx) => {
            if (seg.kind === 'virtual-extension' && !showVirtualExtensions) return null;
            const p1 = toSvg(seg.from);
            const p2 = toSvg(seg.to);

            const color =
              seg.kind === 'incident'
                ? ray.clipped || ray.blockedByMask
                  ? '#c97b72'
                  : 'var(--ray-incident)'
                : seg.kind === 'reflected'
                  ? 'var(--ray-reflected)'
                  : 'var(--ray-virtual)';

            const arrowPts =
              seg.kind === 'incident' || seg.kind === 'reflected'
                ? buildArrowheadPoints(p1, p2, 0.52, 7.5)
                : '';

            return (
              <g key={idx}>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={color}
                  strokeWidth={seg.style === 'dashed' ? 1.8 : 2.3}
                  strokeDasharray={seg.style === 'dashed' ? '6 5' : undefined}
                  opacity={ray.clipped ? 0.55 : 0.94}
                />
                {arrowPts && !ray.clipped && !ray.blockedByMask && (
                  <polygon points={arrowPts} fill={color} />
                )}
              </g>
            );
          })}
          {/* Hit point dot (exact-spherical or plane mode so it sits strictly on the glass surface) */}
          {ray.hitPoint &&
            !ray.clipped &&
            !ray.blockedByMask &&
            (isFlat || useStudioStore.getState().rayTraceMode === 'exact-spherical') && (
              <circle
                cx={toSvg(ray.hitPoint).x}
                cy={toSvg(ray.hitPoint).y}
                r="3"
                fill="var(--brass)"
              />
            )}
        </g>
      ))}

      {/* Mirror Reflective Surface & Silvered Hatch Backing */}
      <g>
        <path
          d={mirrorBackPath}
          fill="none"
          stroke="#9aa3b2"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d={mirrorFrontPath}
          fill="none"
          stroke="#1565a0"
          strokeWidth="4"
          strokeLinecap="round"
        />
        {/* Opaque Aperture Cover Mask */}
        {maskPath && (
          <path
            d={maskPath}
            fill="none"
            stroke="#1c2230"
            strokeWidth="9"
            strokeLinecap="round"
          />
        )}
      </g>

      {/* Cardinal Points: Pole P, Focus F, Center of Curvature C */}
      <g>
        <circle cx={ox} cy={oy} r="4" fill="var(--ink-primary)" />
        <text x={ox + 8} y={oy + 16} fontSize="11.5" fontWeight="700" fill="var(--ink-primary)">
          P
        </text>
        {!isFlat && Number.isFinite(result.f) && (
          <>
            <circle cx={toSvg({ x: result.f, y: 0 }).x} cy={oy} r="4.5" fill="var(--sakura-accent)" />
            <text
              x={toSvg({ x: result.f, y: 0 }).x}
              y={oy + 19}
              textAnchor="middle"
              fontSize="12"
              fontWeight="800"
              fill="var(--sakura-accent)"
            >
              F
            </text>
            <circle cx={toSvg({ x: result.R, y: 0 }).x} cy={oy} r="4.5" fill="var(--brass)" />
            <text
              x={toSvg({ x: result.R, y: 0 }).x}
              y={oy + 19}
              textAnchor="middle"
              fontSize="12"
              fontWeight="800"
              fill="var(--brass)"
            >
              C
            </text>
          </>
        )}
      </g>

      {/* Movable Frosted-Glass Focusing Screen (Draggable on Rail) */}
      {showScreen && mirrorType !== 'plane' && (
        <g
          style={{ cursor: 'ew-resize' }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setDragTarget('screen-x');
          }}
        >
          {/* Hitbox */}
          <rect
            x={screenTop.x - 14}
            y={screenTop.y - 10}
            width={28}
            height={screenBot.y - screenTop.y + 40}
            fill="transparent"
          />
          {/* Glow halo when sharp focus locked */}
          {result.screen.isSharpFocus && (
            <line
              x1={screenTop.x}
              y1={screenTop.y}
              x2={screenBot.x}
              y2={screenBot.y}
              stroke="var(--emerald)"
              strokeWidth="12"
              opacity="0.22"
              strokeLinecap="round"
            />
          )}
          {/* Screen glass bar */}
          <line
            x1={screenTop.x}
            y1={screenTop.y}
            x2={screenBot.x}
            y2={screenBot.y}
            stroke={result.screen.isSharpFocus ? 'var(--emerald)' : '#9a7228'}
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Brass carriage foot */}
          <rect
            x={screenBot.x - 11}
            y={H - 46}
            width={22}
            height={14}
            rx="3"
            fill={result.screen.isSharpFocus ? 'var(--emerald)' : 'var(--brass-mid)'}
            stroke="#fff"
            strokeWidth="1.5"
          />
          <text
            x={screenTop.x}
            y={screenTop.y - 10}
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill={result.screen.isSharpFocus ? 'var(--emerald)' : 'var(--brass)'}
          >
            Screen ({result.screen.screenX.toFixed(1)} cm)
          </text>
        </g>
      )}

      {/* Formed Image Arrow (Real = Solid Emerald/Rose, Virtual = Dashed Violet) */}
      {imgBase && imgTip && (
        <g>
          <line
            x1={imgBase.x}
            y1={imgBase.y}
            x2={imgTip.x}
            y2={imgTip.y}
            stroke={result.isReal ? 'var(--emerald)' : 'var(--ray-virtual)'}
            strokeWidth="3.5"
            strokeDasharray={result.isVirtual ? '6 4' : undefined}
            strokeLinecap="round"
          />
          <polygon
            points={buildArrowheadPoints(imgBase, imgTip, 0.98, 10) || `${imgTip.x},${imgTip.y} ${imgTip.x - 5},${imgTip.y + (imgTip.y > imgBase.y ? -9 : 9)} ${imgTip.x + 5},${imgTip.y + (imgTip.y > imgBase.y ? -9 : 9)}`}
            fill={result.isReal ? 'var(--emerald)' : 'var(--ray-virtual)'}
          />
          <text
            x={
              imgTip.x +
              (showScreen &&
              mirrorType !== 'plane' &&
              result.isReal &&
              Math.abs(result.screen.screenX - result.v) < 3
                ? 10
                : 0)
            }
            y={imgTip.y + (imgTip.y > imgBase.y ? 18 : -12)}
            textAnchor={
              showScreen &&
              mirrorType !== 'plane' &&
              result.isReal &&
              Math.abs(result.screen.screenX - result.v) < 3
                ? 'start'
                : 'middle'
            }
            fontSize="11.5"
            fontWeight="800"
            fill={result.isReal ? 'var(--emerald)' : 'var(--ray-virtual)'}
            paintOrder="stroke"
            stroke="#fdfbf7"
            strokeWidth="4"
            strokeLinejoin="round"
          >
            {result.isReal ? 'Real Image' : 'Virtual Image'}
            {gradeTier === 'grade-12' && Number.isFinite(result.v)
              ? ` (v=${result.v >= 0 ? '+' : ''}${result.v.toFixed(1)})`
              : ''}
          </text>
        </g>
      )}

      {/* Afocal / Collimated Banner when u = f */}
      {result.isAfocal && (
        <g transform="translate(24, 44)">
          <rect
            width="305"
            height="46"
            rx="9"
            fill="var(--amber-soft)"
            stroke="#e0b975"
          />
          <text x="12" y="20" fontSize="11.5" fontWeight="800" fill="var(--amber-warn)">
            AFOCAL SINGULARITY (u = f)
          </text>
          <text x="12" y="36" fontSize="11" fill="var(--ink-secondary)">
            Reflected rays emerge parallel → Image at infinity (v → ∞).
          </text>
        </g>
      )}

      {/* Draggable Illuminated Arrow Object */}
      <g>
        {/* Stem drag target for horizontal u */}
        <g
          style={{ cursor: 'ew-resize' }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setDragTarget('object-x');
          }}
        >
          <rect
            x={objBase.x - 14}
            y={objTip.y}
            width={28}
            height={objBase.y - objTip.y + 24}
            fill="transparent"
          />
          <line
            x1={objBase.x}
            y1={objBase.y}
            x2={objTip.x}
            y2={objTip.y}
            stroke="var(--sakura-accent)"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <rect
            x={objBase.x - 11}
            y={H - 46}
            width={22}
            height={14}
            rx="3"
            fill="var(--sakura-accent)"
            stroke="#fff"
            strokeWidth="1.5"
          />
        </g>
        {/* Tip drag handle (moves u & height h) */}
        <g
          style={{ cursor: 'move' }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setDragTarget('object-tip');
          }}
        >
          <polygon
            points={`${objTip.x},${objTip.y - 8} ${objTip.x - 7},${objTip.y + 6} ${objTip.x + 7},${objTip.y + 6}`}
            fill="var(--sakura-accent)"
          />
          <circle
            cx={objTip.x}
            cy={objTip.y - 2}
            r="11"
            fill="rgba(181, 56, 90, 0.14)"
            stroke="var(--sakura-accent)"
            strokeWidth="1.5"
          />
          <text
            x={objTip.x}
            y={objTip.y - 18}
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="800"
            fill="var(--sakura-accent)"
          >
            Object {gradeTier === 'grade-12' ? `(u=${result.u.toFixed(1)})` : `(${Math.abs(result.u).toFixed(1)} cm)`}
          </text>
        </g>
      </g>

      {/* Aberration Notice in Exact Spherical Mode */}
      {result.aberrationShiftCm !== null && (
        <g transform="translate(24, 44)">
          <rect
            width="320"
            height="42"
            rx="8"
            fill="rgba(255,255,255,0.92)"
            stroke="var(--sakura-border)"
          />
          <text x="12" y="18" fontSize="11" fontWeight="700" fill="var(--sakura-accent)">
            EXACT SPHERICAL RAY TRACE (GRADE 12 ENRICHMENT)
          </text>
          <text x="12" y="34" fontSize="11" fontFamily="var(--font-mono)" fill="var(--ink-primary)">
            Marginal-ray spherical aberration Δx = {result.aberrationShiftCm >= 0 ? '+' : ''}
            {result.aberrationShiftCm.toFixed(2)} cm
          </text>
        </g>
      )}
    </svg>
  );
};
