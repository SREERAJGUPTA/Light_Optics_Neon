import { lazy, Suspense, useMemo } from 'react';
import { Box, Layers, Sparkles } from 'lucide-react';
import { solveMirrorSystem, solvePlaneGoniometer } from './physics';
import { useStudioStore } from './store/useStudioStore';
import { OpticalStage2D } from './components/OpticalStage2D';
import { WorkbenchPanels } from './components/WorkbenchPanels';
import { ScreenPreviewInset } from './components/ScreenPreviewInset';
import { ObservationTableBar } from './components/ObservationTableBar';

const OpticalStage3D = lazy(() =>
  import('./components/OpticalStage3D').then((m) => ({ default: m.OpticalStage3D }))
);

export default function App() {
  const s = useStudioStore();

  const signedF =
    s.mirrorType === 'concave'
      ? -s.focalMagnitudeCm
      : s.mirrorType === 'convex'
        ? +s.focalMagnitudeCm
        : Infinity;

  const result = useMemo(
    () =>
      solveMirrorSystem({
        mirrorType: s.mirrorType,
        focalLengthCm: signedF,
        objectXCm: s.objectXCm,
        objectHeightCm: s.objectHeightCm,
        apertureDiameterCm: s.apertureDiameterCm,
        screenXCm: s.screenXCm,
        planeTiltDeg: s.planeTiltDeg,
        rayTraceMode: s.rayTraceMode,
        apertureCover: s.apertureCover,
      }),
    [
      s.mirrorType,
      signedF,
      s.objectXCm,
      s.objectHeightCm,
      s.apertureDiameterCm,
      s.screenXCm,
      s.planeTiltDeg,
      s.rayTraceMode,
      s.apertureCover,
    ]
  );

  const goniometer = useMemo(
    () =>
      solvePlaneGoniometer({
        baseIncidenceDeg: s.baseIncidenceDeg,
        mirrorTiltDeg: s.planeTiltDeg,
      }),
    [s.baseIncidenceDeg, s.planeTiltDeg]
  );

  const isGoniometer = s.mirrorType === 'plane' && s.planeSubMode === 'goniometer';

  return (
    <div className="studio-shell">
      {/* Screen-reader live region for accessible state announcements */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {s.liveAnnouncement}
      </div>

      {/* Top Sakura Atelier Header */}
      <header className="studio-header">
        <div className="brand-group">
          <div className="brand-seal" aria-hidden="true">
            01
          </div>
          <div className="brand-titles">
            <div className="brand-kicker">Sakura Atelier • The Light Atelier</div>
            <h1>01 MIRROR — Reflection &amp; Mirror Studio</h1>
          </div>
        </div>

        <div className="header-controls">
          {/* Grade 10 Foundation vs Grade 12 Board Toggle */}
          <div className="segmented" role="group" aria-label="Curriculum grade level">
            <button
              type="button"
              aria-pressed={s.gradeTier === 'grade-10'}
              onClick={() => s.setGradeTier('grade-10')}
            >
              <Sparkles size={13} aria-hidden="true" />
              Grade 10 Foundation
            </button>
            <button
              type="button"
              aria-pressed={s.gradeTier === 'grade-12'}
              onClick={() => s.setGradeTier('grade-12')}
            >
              Grade 12 Board &amp; Depth
            </button>
          </div>

          {/* 2D Precision / 3D Tactile Bench Switcher (preserves exact state!) */}
          <div className="segmented" role="group" aria-label="Viewport dimension">
            <button
              type="button"
              aria-pressed={s.viewDimension === '2d'}
              onClick={() => s.setViewDimension('2d')}
            >
              <Layers size={14} aria-hidden="true" />
              2D Precision
            </button>
            <button
              type="button"
              aria-pressed={s.viewDimension === '3d'}
              onClick={() => s.setViewDimension('3d')}
            >
              <Box size={14} aria-hidden="true" />
              3D Atelier Bench
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="studio-main">
        {/* Left Column: Optical Bench Viewport + Live Telemetry + Observation Log */}
        <div className="viewport-column">
          <section className="stage-card" aria-label="Optical Bench Viewport">
            <div className="stage-toolbar">
              <div className="stage-toolbar-group">
                <strong style={{ fontSize: 13.5, fontFamily: 'var(--font-serif)' }}>
                  {isGoniometer
                    ? 'Plane Mirror Goniometer — Law of Reflection & 2α Rotation'
                    : result.zoneLabel}
                </strong>
              </div>
              <div className="stage-toolbar-group">
                {s.apertureCover !== 'none' && (
                  <span className="tier-badge g12">Aperture 50% Masked</span>
                )}
                {s.rayTraceMode === 'exact-spherical' && s.mirrorType !== 'plane' && (
                  <span className="tier-badge g12">Exact Spherical Arc</span>
                )}
                <span className="status-pill todo">
                  {s.viewDimension === '2d' ? '2D Interactive SVG' : '3D Tactile Bench'}
                </span>
              </div>
            </div>

            <div
              className={`stage-canvas-wrap ${s.viewDimension === '3d' ? 'stage-3d' : ''}`}
            >
              {s.viewDimension === '2d' ? (
                <OpticalStage2D result={result} goniometer={goniometer} />
              ) : (
                <Suspense
                  fallback={
                    <div
                      style={{
                        height: '100%',
                        display: 'grid',
                        placeItems: 'center',
                        color: 'var(--ink-secondary)',
                        fontWeight: 600,
                      }}
                    >
                      Preparing 3D Sakura Atelier Optical Bench…
                    </div>
                  }
                >
                  <OpticalStage3D result={result} goniometer={goniometer} />
                </Suspense>
              )}
            </div>

            <div className="stage-hint-bar">
              <div className="legend-row" aria-label="Ray legend">
                <span className="legend-item">
                  <span className="legend-swatch" style={{ background: 'var(--ray-incident)' }} />
                  Incident (solid)
                </span>
                <span className="legend-item">
                  <span className="legend-swatch" style={{ background: 'var(--ray-reflected)' }} />
                  Reflected (solid)
                </span>
                <span className="legend-item">
                  <span className="legend-swatch dashed" />
                  Virtual Extension (dashed)
                </span>
              </div>
              <span>
                {s.viewDimension === '2d'
                  ? isGoniometer
                    ? 'Drag α handle to pivot mirror • Drag laser • Arrow keys nudge'
                    : 'Drag arrow or focusing screen directly • Arrow / Shift+Arrow keys nudge'
                  : 'Drag to orbit • Scroll to zoom • Exact state synced with 2D'}
              </span>
            </div>
          </section>

          {/* Live Telemetry Readouts (Grade 10 Friendly vs Grade 12 Cartesian) */}
          {isGoniometer ? (
            <section className="telemetry-grid" aria-label="Plane Mirror Goniometer Telemetry">
              <div className="metric-card">
                <div className="metric-label">Incidence Angle (i)</div>
                <div className="metric-value">{goniometer.incidenceDeg.toFixed(1)}°</div>
                <div className="metric-sub">Measured from rotated normal</div>
              </div>
              <div className="metric-card">
                <div className="metric-label">Reflection Angle (r)</div>
                <div className="metric-value">{goniometer.reflectionDeg.toFixed(1)}°</div>
                <div className="metric-sub">
                  {goniometer.isGrazingOrBackside ? 'Grazing / Backside' : 'Exact: i = r'}
                </div>
              </div>
              <div className="metric-card">
                <div className="metric-label">Mirror Pivot (α)</div>
                <div className="metric-value">
                  {goniometer.mirrorTiltDeg >= 0 ? '+' : ''}
                  {goniometer.mirrorTiltDeg.toFixed(1)}°
                </div>
                <div className="metric-sub">Normal rotates by α</div>
              </div>
              <div className="metric-card focused">
                <div className="metric-label">Reflected Shift (2α)</div>
                <div className="metric-value">
                  {goniometer.reflectedRotationDeg >= 0 ? '+' : ''}
                  {goniometer.reflectedRotationDeg.toFixed(1)}°
                </div>
                <div className="metric-sub">Double the mirror rotation</div>
              </div>
            </section>
          ) : (
            <section className="telemetry-grid" aria-label="Optical Conjugate Telemetry">
              <div className="metric-card">
                <div className="metric-label">
                  {s.gradeTier === 'grade-10' ? 'Object Distance' : 'Object u (Cartesian)'}
                </div>
                <div className="metric-value">
                  {s.gradeTier === 'grade-10'
                    ? `${Math.abs(result.u).toFixed(1)} cm`
                    : `${result.u.toFixed(1)} cm`}
                </div>
                <div className="metric-sub">Height h = +{result.h.toFixed(1)} cm</div>
              </div>

              <div className="metric-card">
                <div className="metric-label">
                  {s.gradeTier === 'grade-10' ? 'Image Distance' : 'Image v (Cartesian)'}
                </div>
                <div className="metric-value">
                  {result.isAfocal
                    ? '∞'
                    : s.gradeTier === 'grade-10'
                      ? `${Math.abs(result.v).toFixed(1)} cm`
                      : `${result.v >= 0 ? '+' : ''}${result.v.toFixed(1)} cm`}
                </div>
                <div className="metric-sub">
                  {result.isAfocal
                    ? 'Parallel rays (at infinity)'
                    : result.isReal
                      ? 'In front of mirror (Real)'
                      : 'Behind mirror (Virtual)'}
                </div>
              </div>

              <div className="metric-card">
                <div className="metric-label">
                  {s.gradeTier === 'grade-10' ? 'Magnification' : 'Magnification m = −v/u'}
                </div>
                <div className="metric-value">
                  {result.isAfocal
                    ? '∞'
                    : `${result.m >= 0 ? '+' : ''}${result.m.toFixed(2)}×`}
                </div>
                <div className="metric-sub">
                  {result.isAfocal
                    ? 'Afocal'
                    : `${result.isInverted ? 'Inverted' : 'Upright'}, ${result.sizeRelation}`}
                </div>
              </div>

              <div
                className={`metric-card ${
                  result.screen.isSharpFocus
                    ? 'focused'
                    : !result.screen.canProjectOnScreen && s.mirrorType !== 'plane'
                      ? 'virtual-warn'
                      : ''
                }`}
              >
                <div className="metric-label">
                  {s.mirrorType === 'plane' ? 'Focal Length f' : 'Focusing Screen'}
                </div>
                <div className="metric-value">
                  {s.mirrorType === 'plane'
                    ? '∞'
                    : result.screen.canProjectOnScreen
                      ? `${Math.round(result.screen.sharpness * 100)}%`
                      : 'No Image'}
                </div>
                <div className="metric-sub">
                  {s.mirrorType === 'plane'
                    ? 'Flat mirror (R → ∞)'
                    : result.screen.isSharpFocus
                      ? `Locked at ${result.screen.screenX.toFixed(1)} cm`
                      : result.screen.canProjectOnScreen
                        ? `Blur ${result.screen.blurDiameterCm.toFixed(2)} cm`
                        : 'Virtual / Afocal'}
                </div>
              </div>
            </section>
          )}

          {/* Frosted Focusing Screen Live View */}
          {!isGoniometer && <ScreenPreviewInset result={result} showScreen={s.showScreen} />}

          {/* Observation Table & CSV Export */}
          <ObservationTableBar />
        </div>

        {/* Right Column: Contextual Explore / Explain / Investigate / Teacher Workbench */}
        <WorkbenchPanels result={result} goniometer={goniometer} />
      </main>
    </div>
  );
}
