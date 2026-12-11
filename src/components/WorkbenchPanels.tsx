import React from 'react';
import {
  Compass,
  BookOpen,
  FlaskConical,
  GraduationCap,
  PlusCircle,
  RotateCcw,
  Target,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Eye,
  ShieldAlert,
} from 'lucide-react';
import type { MirrorSolveResult, PlaneGoniometerResult } from '../physics';
import { useStudioStore } from '../store/useStudioStore';
import {
  CONCAVE_CONVEX_ZONE_TABLE,
  DERIVATION_STEPS,
  MISCONCEPTION_QUESTIONS,
  STUDIO_PRESETS,
} from '../data/curriculum';
import { OpticalPlots } from './OpticalPlots';

interface Props {
  result: MirrorSolveResult;
  goniometer: PlaneGoniometerResult;
}

export const WorkbenchPanels: React.FC<Props> = ({ result, goniometer }) => {
  const s = useStudioStore();
  const isPlane = s.mirrorType === 'plane';
  const isGoniometer = isPlane && s.planeSubMode === 'goniometer';

  // Mission completion states computed from real physics milestones
  const mission1Done = s.missionProgress.planeAnglesLogged.length >= 2;
  const mission2Done = s.missionProgress.concaveZonesFocused.length >= 3;
  const mission3Done =
    s.missionProgress.convexScreenSwept &&
    s.missionProgress.quizAnswers['convex-screen'] === 'b';
  const mission4Done =
    s.missionProgress.derivationStepsViewed.length >= 4 &&
    s.missionProgress.halfMirrorTested &&
    s.missionProgress.quizAnswers['half-mirror'] === 'b';

  const completedCount = [mission1Done, mission2Done, mission3Done, mission4Done].filter(
    Boolean
  ).length;

  return (
    <aside className="workbench-card" aria-label="Laboratory Controls and Learning Modes">
      {/* Four Learning Mode Tabs */}
      <div className="workbench-tabs" role="tablist" aria-label="Learning modes">
        {(
          [
            { id: 'explore', label: 'Explore', Icon: Compass },
            { id: 'explain', label: 'Explain', Icon: BookOpen },
            { id: 'investigate', label: 'Investigate', Icon: FlaskConical },
            { id: 'teacher', label: 'Teacher', Icon: GraduationCap },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={s.learningMode === id}
            onClick={() => s.setLearningMode(id)}
          >
            <Icon size={14} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="workbench-body" role="tabpanel">
        {/* ================================================================ */}
        {/* MODE 1: EXPLORE                                                  */}
        {/* ================================================================ */}
        {s.learningMode === 'explore' && (
          <>
            <div className="section-block">
              <div className="section-heading">
                <span>1. Select Mirror Apparatus</span>
                <span className={`tier-badge ${s.gradeTier === 'grade-10' ? 'g10' : 'g12'}`}>
                  {s.gradeTier === 'grade-10' ? 'Grade 10' : 'Grade 12'}
                </span>
              </div>
              <div className="segmented" role="group" aria-label="Mirror type" style={{ width: '100%' }}>
                {(['concave', 'convex', 'plane'] as const).map((mType) => (
                  <button
                    key={mType}
                    type="button"
                    style={{ flex: 1, justifyContent: 'center' }}
                    aria-pressed={s.mirrorType === mType}
                    onClick={() => s.setMirrorType(mType)}
                  >
                    {mType === 'concave'
                      ? 'Concave'
                      : mType === 'convex'
                        ? 'Convex'
                        : 'Plane'}
                  </button>
                ))}
              </div>

              {isPlane && (
                <div
                  className="segmented"
                  role="group"
                  aria-label="Plane mirror apparatus mode"
                  style={{ width: '100%' }}
                >
                  <button
                    type="button"
                    style={{ flex: 1, justifyContent: 'center' }}
                    aria-pressed={s.planeSubMode === 'goniometer'}
                    onClick={() => s.setPlaneSubMode('goniometer')}
                  >
                    Laser Goniometer (i = r, 2α)
                  </button>
                  <button
                    type="button"
                    style={{ flex: 1, justifyContent: 'center' }}
                    aria-pressed={s.planeSubMode === 'object-image'}
                    onClick={() => s.setPlaneSubMode('object-image')}
                  >
                    Object–Image (u → v)
                  </button>
                </div>
              )}
            </div>

            {/* Sliders for Plane Goniometer vs. Object-Mirror Bench */}
            {isGoniometer ? (
              <div className="section-block">
                <h3 className="section-heading">2. Plane Mirror Pivot &amp; Laser</h3>

                <div className="control-row">
                  <div className="control-header">
                    <label htmlFor="slider-alpha">Mirror Pivot Angle (α)</label>
                    <span className="control-readout">
                      {s.planeTiltDeg >= 0 ? '+' : ''}
                      {s.planeTiltDeg.toFixed(1)}°
                    </span>
                  </div>
                  <input
                    id="slider-alpha"
                    type="range"
                    min={-35}
                    max={35}
                    step={0.5}
                    value={s.planeTiltDeg}
                    onChange={(e) => s.setPlaneTiltDeg(parseFloat(e.target.value))}
                  />
                </div>

                <div className="control-row">
                  <div className="control-header">
                    <label htmlFor="slider-i0">Laser Beam Angle (i₀)</label>
                    <span className="control-readout">{s.baseIncidenceDeg.toFixed(1)}°</span>
                  </div>
                  <input
                    id="slider-i0"
                    type="range"
                    min={0}
                    max={60}
                    step={0.5}
                    value={s.baseIncidenceDeg}
                    onChange={(e) => s.setBaseIncidenceDeg(parseFloat(e.target.value))}
                  />
                </div>

                <div className="callout sakura">
                  <strong>Live Verification:</strong>{' '}
                  {goniometer.isGrazingOrBackside ? (
                    <span>Laser misses front face — rotate α back toward 0°.</span>
                  ) : (
                    <span>
                      Incidence <span className="mono">i = {goniometer.incidenceDeg.toFixed(1)}°</span>{' '}
                      equals reflection{' '}
                      <span className="mono">r = {goniometer.reflectionDeg.toFixed(1)}°</span>.
                      Reflected ray shifted by{' '}
                      <span className="mono">
                        2α = {goniometer.reflectedRotationDeg >= 0 ? '+' : ''}
                        {goniometer.reflectedRotationDeg.toFixed(1)}°
                      </span>
                      .
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="section-block">
                <h3 className="section-heading">2. Bench Position &amp; Optics</h3>

                <div className="control-row">
                  <div className="control-header">
                    <label htmlFor="slider-u">
                      {s.gradeTier === 'grade-10'
                        ? 'Object Distance from Mirror'
                        : 'Object Position u (cm)'}
                    </label>
                    <span className="control-readout">
                      {s.gradeTier === 'grade-10'
                        ? `${Math.abs(s.objectXCm).toFixed(1)} cm`
                        : `${s.objectXCm.toFixed(1)} cm`}
                    </span>
                  </div>
                  <input
                    id="slider-u"
                    type="range"
                    min={-55}
                    max={-2}
                    step={0.5}
                    value={s.objectXCm}
                    onChange={(e) => s.setObjectXCm(parseFloat(e.target.value))}
                  />
                </div>

                {!isPlane && (
                  <div className="control-row">
                    <div className="control-header">
                      <label htmlFor="slider-f">
                        {s.gradeTier === 'grade-10'
                          ? 'Focal Length |f|'
                          : `Signed Focal Length f (R = ${result.R.toFixed(0)} cm)`}
                      </label>
                      <span className="control-readout">
                        {s.gradeTier === 'grade-10'
                          ? `${s.focalMagnitudeCm.toFixed(1)} cm`
                          : `${result.f > 0 ? '+' : ''}${result.f.toFixed(1)} cm`}
                      </span>
                    </div>
                    <input
                      id="slider-f"
                      type="range"
                      min={5}
                      max={25}
                      step={0.5}
                      value={s.focalMagnitudeCm}
                      onChange={(e) => s.setFocalMagnitudeCm(parseFloat(e.target.value))}
                    />
                  </div>
                )}

                {!isPlane && s.showScreen && (
                  <div className="control-row">
                    <div className="control-header">
                      <label htmlFor="slider-screen">
                        Focusing Screen Position {s.gradeTier === 'grade-12' ? 'xₛ' : ''}
                      </label>
                      <span className="control-readout">
                        {s.gradeTier === 'grade-10'
                          ? `${Math.abs(s.screenXCm).toFixed(1)} cm`
                          : `${s.screenXCm.toFixed(1)} cm`}
                      </span>
                    </div>
                    <input
                      id="slider-screen"
                      type="range"
                      min={-55}
                      max={-1}
                      step={0.5}
                      value={s.screenXCm}
                      onChange={(e) => s.setScreenXCm(parseFloat(e.target.value))}
                    />
                  </div>
                )}

                <div className="control-row">
                  <div className="control-header">
                    <label htmlFor="slider-h">Object Height h</label>
                    <span className="control-readout">{s.objectHeightCm.toFixed(1)} cm</span>
                  </div>
                  <input
                    id="slider-h"
                    type="range"
                    min={1}
                    max={6}
                    step={0.1}
                    value={s.objectHeightCm}
                    onChange={(e) => s.setObjectHeightCm(parseFloat(e.target.value))}
                  />
                </div>

                {isPlane && (
                  <div className="control-row">
                    <div className="control-header">
                      <label htmlFor="slider-plane-tilt">Mirror Tilt α</label>
                      <span className="control-readout">
                        {s.planeTiltDeg >= 0 ? '+' : ''}
                        {s.planeTiltDeg.toFixed(1)}°
                      </span>
                    </div>
                    <input
                      id="slider-plane-tilt"
                      type="range"
                      min={-30}
                      max={30}
                      step={0.5}
                      value={s.planeTiltDeg}
                      onChange={(e) => s.setPlaneTiltDeg(parseFloat(e.target.value))}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Ray Controls & Misconception Aperture Mask */}
            {!isGoniometer && (
              <div className="section-block">
                <h3 className="section-heading">3. Principal Rays &amp; Aperture Lab</h3>

                {!isPlane && (
                  <div className="chip-grid" role="group" aria-label="Toggle principal rays">
                    {(
                      [
                        { key: 'pRay', label: 'P-Ray (∥ → F)' },
                        { key: 'fRay', label: 'F-Ray (F → ∥)' },
                        { key: 'cRay', label: 'C-Ray (Normal)' },
                        { key: 'poleRay', label: 'Pole Ray' },
                      ] as const
                    ).map(({ key, label }) => (
                      <button
                        key={key}
                        type="button"
                        className="chip"
                        aria-pressed={s.visibleRays[key]}
                        onClick={() => s.toggleRayVisibility(key)}
                      >
                        <Eye size={12} aria-hidden="true" />
                        {label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="chip-grid">
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={s.showVirtualExtensions}
                    onClick={() => s.setShowVirtualExtensions(!s.showVirtualExtensions)}
                  >
                    Dashed Virtual Extensions
                  </button>
                  {!isPlane && (
                    <button
                      type="button"
                      className="chip"
                      aria-pressed={s.showScreen}
                      onClick={() => s.setShowScreen(!s.showScreen)}
                    >
                      Focusing Screen
                    </button>
                  )}
                </div>

                {/* Half-Mirror Aperture Cover & Exact Spherical Toggle */}
                {!isPlane && (
                  <>
                    <div className="control-row" style={{ marginTop: 4 }}>
                      <div className="control-header">
                        <label htmlFor="slider-ap">Mirror Aperture Diameter D</label>
                        <span className="control-readout">{s.apertureDiameterCm.toFixed(1)} cm</span>
                      </div>
                      <input
                        id="slider-ap"
                        type="range"
                        min={6}
                        max={20}
                        step={0.5}
                        value={s.apertureDiameterCm}
                        onChange={(e) => s.setApertureDiameterCm(parseFloat(e.target.value))}
                      />
                    </div>

                    <div>
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: 'var(--ink-secondary)',
                          marginBottom: 5,
                        }}
                      >
                        Opaque Aperture Mask (Test Half-Mirror Misconception)
                      </div>
                      <div className="segmented" style={{ width: '100%' }}>
                        {(
                          [
                            { id: 'none', label: 'Open (100%)' },
                            { id: 'bottom-half', label: 'Mask Bottom' },
                            { id: 'top-half', label: 'Mask Top' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            style={{ flex: 1, justifyContent: 'center' }}
                            aria-pressed={s.apertureCover === opt.id}
                            onClick={() => s.setApertureCover(opt.id)}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {s.gradeTier === 'grade-12' && (
                      <div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: 5,
                          }}
                        >
                          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-secondary)' }}>
                            Ray Model
                          </span>
                          <span className="tier-badge g12">Enrichment</span>
                        </div>
                        <div className="segmented" style={{ width: '100%' }}>
                          <button
                            type="button"
                            style={{ flex: 1, justifyContent: 'center' }}
                            aria-pressed={s.rayTraceMode === 'paraxial'}
                            onClick={() => s.setRayTraceMode('paraxial')}
                          >
                            Paraxial (Textbook)
                          </button>
                          <button
                            type="button"
                            style={{ flex: 1, justifyContent: 'center' }}
                            aria-pressed={s.rayTraceMode === 'exact-spherical'}
                            onClick={() => s.setRayTraceMode('exact-spherical')}
                          >
                            Exact Spherical Arc
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Quick Action Footer */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1 }}
                onClick={() => s.logCurrentObservation()}
              >
                <PlusCircle size={15} aria-hidden="true" /> Log Observation
              </button>
              <button type="button" className="btn" onClick={s.resetStudio}>
                <RotateCcw size={15} aria-hidden="true" /> Reset
              </button>
            </div>
          </>
        )}

        {/* ================================================================ */}
        {/* MODE 2: EXPLAIN (DUAL-TIER GRADE 10 vs GRADE 12 + DERIVATION)    */}
        {/* ================================================================ */}
        {s.learningMode === 'explain' && (
          <>
            {/* Grade 10 Intuitive Summary */}
            <div className="section-block">
              <div className="section-heading">
                <span>Current Image Intuition</span>
                <span className="tier-badge g10">Grade 10 Foundation</span>
              </div>
              <div className="callout emerald">
                <strong>{result.zoneLabel}</strong>
                <p style={{ margin: '5px 0 0' }}>{result.grade10Summary}</p>
              </div>
            </div>

            {/* Grade 12 Exact New Cartesian Equations */}
            <div className="section-block">
              <div className="section-heading">
                <span>New Cartesian Equations</span>
                <span className="tier-badge g12">Grade 12 Board</span>
              </div>
              <div className="equation-box">
                1/v + 1/u = 1/f &nbsp;|&nbsp; m = −v/u = h′/h &nbsp;|&nbsp; f = R/2
              </div>
              <div className="callout">
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5 }}>
                  <li>
                    Origin at <strong>Pole P(0, 0)</strong>; incident light travels left → right (+x).
                  </li>
                  <li>
                    In front of mirror (−x) is <strong>negative</strong> (real objects{' '}
                    <span className="mono">u &lt; 0</span>, real images{' '}
                    <span className="mono">v &lt; 0</span>, concave <span className="mono">f &lt; 0</span>).
                  </li>
                  <li>
                    Behind mirror (+x) is <strong>positive</strong> (virtual images{' '}
                    <span className="mono">v &gt; 0</span>, convex <span className="mono">f &gt; 0</span>).
                  </li>
                </ul>
              </div>
            </div>

            {/* Interactive Similar-Triangles Mirror Formula Derivation */}
            <div className="section-block">
              <div className="section-heading">
                <span>Derive Mirror Formula (Similar Triangles)</span>
                <span className="tier-badge g12">Grade 12 Proof</span>
              </div>
              <div className="callout sakura">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <strong style={{ fontSize: 13 }}>
                    Step {s.derivationStep + 1} / {DERIVATION_STEPS.length}:{' '}
                    {DERIVATION_STEPS[s.derivationStep].title}
                  </strong>
                </div>
                <p style={{ margin: '0 0 8px', fontSize: 12.5 }}>
                  {DERIVATION_STEPS[s.derivationStep].summary}
                </p>
                <div className="equation-box" style={{ fontSize: 12.5 }}>
                  {DERIVATION_STEPS[s.derivationStep].equation}
                </div>
                <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={s.derivationStep === 0}
                    onClick={() => s.setDerivationStep(s.derivationStep - 1)}
                  >
                    <ChevronLeft size={14} /> Prev
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => {
                      if (!s.showDerivationOverlay) {
                        s.setViewDimension('2d');
                        s.setDerivationStep(s.derivationStep);
                      } else if (s.derivationStep < 3) {
                        s.setViewDimension('2d');
                        s.setDerivationStep(s.derivationStep + 1);
                      } else {
                        s.setShowDerivationOverlay(false);
                      }
                    }}
                  >
                    {!s.showDerivationOverlay
                      ? 'Highlight Triangles on 2D Diagram'
                      : s.derivationStep < 3
                        ? 'Next Step'
                        : 'Hide Overlay'}
                    {s.showDerivationOverlay && s.derivationStep < 3 && (
                      <ChevronRight size={14} />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Clickable 6-Zone Image Table */}
            <div className="section-block">
              <div className="section-heading">
                <span>All Object Zones (Click to Jump)</span>
                <span className="tier-badge g10">Grade 10 &amp; 12</span>
              </div>
              <div className="data-table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Object Zone</th>
                      <th>Image &amp; Nature</th>
                      <th>Everyday Use</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CONCAVE_CONVEX_ZONE_TABLE.map((row) => (
                      <tr
                        key={row.zoneId}
                        className="clickable-row"
                        style={
                          result.zoneId === row.zoneId
                            ? { background: 'var(--sakura-soft)' }
                            : undefined
                        }
                        onClick={() => s.applyPreset(row.presetId)}
                      >
                        <td>
                          <strong>{row.objectPosition}</strong>
                        </td>
                        <td>
                          {row.imagePosition} — {row.nature} ({row.size})
                        </td>
                        <td>{row.application}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Grade 12 Interactive Plots inside Explain */}
            <div className="section-block">
              <OpticalPlots result={result} observations={s.observations} />
            </div>
          </>
        )}

        {/* ================================================================ */}
        {/* MODE 3: INVESTIGATE (GUIDED MISSIONS + MISCONCEPTION CHECKS)     */}
        {/* ================================================================ */}
        {s.learningMode === 'investigate' && (
          <>
            <div className="callout sakura">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>Inquiry Lab Progress</strong>
                <span className="mono" style={{ fontWeight: 800, color: 'var(--sakura-accent)' }}>
                  {completedCount} / 4 Missions
                </span>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--ink-secondary)' }}>
                Complete each physical investigation directly on the apparatus — progress verifies
                against live optical solver measurements.
              </p>
            </div>

            {/* Mission 1: i = r & 2*alpha */}
            <div className={`mission-card ${mission1Done ? 'completed' : ''}`}>
              <div className="mission-header">
                <h4 className="mission-title">
                  Mission 1: Verify i = r &amp; 2α Plane Mirror Rotation
                </h4>
                <span className={`status-pill ${mission1Done ? 'done' : 'todo'}`}>
                  {mission1Done ? 'Done' : `${s.missionProgress.planeAnglesLogged.length}/2 logged`}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                Switch to <strong>Plane → Laser Goniometer</strong>, pivot the mirror to at least{' '}
                <strong>2 distinct non-zero angles α</strong>, confirm reflected beam rotates by{' '}
                <span className="mono">2α</span>, and log each observation.
              </p>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    s.setMirrorType('plane');
                    s.setPlaneSubMode('goniometer');
                  }}
                >
                  Open Goniometer
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => s.logCurrentObservation('Mission 1: 2α rotation check')}
                >
                  Log Angle
                </button>
              </div>
            </div>

            {/* Mission 2: Focus 3 Concave Conjugates */}
            <div className={`mission-card ${mission2Done ? 'completed' : ''}`}>
              <div className="mission-header">
                <h4 className="mission-title">
                  Mission 2: Focus 3 Real Concave Conjugates on Screen
                </h4>
                <span className={`status-pill ${mission2Done ? 'done' : 'todo'}`}>
                  {mission2Done
                    ? 'Done'
                    : `${s.missionProgress.concaveZonesFocused.length}/3 zones`}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                In <strong>Concave</strong> mode, slide the object and focusing screen until{' '}
                <strong>SHARP FOCUS</strong> locks in all 3 real zones (Beyond C, At C, Between C
                &amp; F), logging each conjugate:
              </p>
              <div className="chip-grid">
                {[
                  { id: 'concave-beyond-C', label: 'Beyond C' },
                  { id: 'concave-at-C', label: 'At C' },
                  { id: 'concave-between-C-F', label: 'Between C & F' },
                ].map((z) => {
                  const done = s.missionProgress.concaveZonesFocused.includes(z.id);
                  return (
                    <span
                      key={z.id}
                      className={`status-pill ${done ? 'done' : 'todo'}`}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      {done && <CheckCircle2 size={11} />}
                      {z.label}
                    </span>
                  );
                })}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    s.setMirrorType('concave');
                    s.setShowScreen(true);
                  }}
                >
                  Go to Concave Bench
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => s.logCurrentObservation('Mission 2: Concave screen conjugate')}
                >
                  Log Focused Screen
                </button>
              </div>
            </div>

            {/* Mission 3: Prove Convex Virtual Image Cannot Project */}
            <div className={`mission-card ${mission3Done ? 'completed' : ''}`}>
              <div className="mission-header">
                <h4 className="mission-title">
                  Mission 3: Prove Convex Virtual Image Cannot Project
                </h4>
                <span className={`status-pill ${mission3Done ? 'done' : 'todo'}`}>
                  {mission3Done ? 'Done' : s.missionProgress.convexScreenSwept ? 'Answer Q2' : 'Sweep Screen'}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                Switch to <strong>Convex</strong> mirror, sweep the focusing screen across at least
                15 cm of the rail to verify no sharp image forms anywhere in front, then answer
                Misconception Check #2 below.
              </p>
              <button
                type="button"
                className="btn btn-sm"
                style={{ alignSelf: 'flex-start' }}
                onClick={() => {
                  s.setMirrorType('convex');
                  s.setShowScreen(true);
                }}
              >
                Open Convex Bench
              </button>
            </div>

            {/* Mission 4: Similar Triangles + Half-Mirror Mask */}
            <div className={`mission-card ${mission4Done ? 'completed' : ''}`}>
              <div className="mission-header">
                <h4 className="mission-title">
                  Mission 4 (Grade 12): Similar-Triangles Proof &amp; Half-Mirror Test
                </h4>
                <span className={`status-pill ${mission4Done ? 'done' : 'todo'}`}>
                  {mission4Done ? 'Done' : 'In Progress'}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                Step through all 4 stages of the Similar-Triangles derivation in{' '}
                <strong>Explain</strong>, mask half the concave mirror in <strong>Explore</strong>{' '}
                to observe brightness vs. completeness, and answer Check #1 below.
              </p>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    s.setLearningMode('explain');
                    s.setViewDimension('2d');
                    s.setDerivationStep(1);
                  }}
                >
                  Open Derivation
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    s.setMirrorType('concave');
                    s.setApertureCover('bottom-half');
                  }}
                >
                  Test Half-Mirror Mask
                </button>
              </div>
            </div>

            {/* Misconception Checks */}
            <div className="section-block">
              <div className="section-heading">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <ShieldAlert size={14} color="var(--sakura-accent)" /> Misconception Checks
                </span>
              </div>
              {MISCONCEPTION_QUESTIONS.map((q, idx) => {
                const chosen = s.missionProgress.quizAnswers[q.id];
                const isCorrect = chosen === q.correctId;
                return (
                  <div key={q.id} className="mission-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <strong style={{ fontSize: 12.5 }}>
                        Q{idx + 1}. {q.prompt}
                      </strong>
                      <span className={`tier-badge ${q.tier === 'grade-10' ? 'g10' : 'g12'}`}>
                        {q.tier === 'grade-10' ? 'G10' : 'G12'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {q.options.map((opt) => {
                        let cls = 'quiz-option';
                        if (chosen === opt.id) {
                          cls +=
                            opt.id === q.correctId ? ' selected-correct' : ' selected-wrong';
                        }
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            className={cls}
                            onClick={() => s.answerMisconception(q.id, opt.id)}
                          >
                            {opt.text}
                          </button>
                        );
                      })}
                    </div>
                    {chosen && (
                      <div className={`callout ${isCorrect ? 'emerald' : 'amber'}`} style={{ fontSize: 12 }}>
                        <strong>{isCorrect ? 'Correct! ' : 'Re-check on the bench: '}</strong>
                        {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ================================================================ */}
        {/* MODE 4: TEACHER (ORACLE PRESETS, LIVE PLOTS, LAB CONTROLS)       */}
        {/* ================================================================ */}
        {s.learningMode === 'teacher' && (
          <>
            <div className="section-block">
              <div className="section-heading">
                <span>Classroom &amp; Oracle Presets</span>
                <span className="tier-badge g12">CBSE X &amp; XII</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {STUDIO_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="quiz-option"
                    onClick={() => s.applyPreset(p.id)}
                    style={{ display: 'flex', flexDirection: 'column', gap: 2 }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                      <strong style={{ fontSize: 12.5 }}>{p.title}</strong>
                      <span className={`tier-badge ${p.tier === 'grade-10' ? 'g10' : 'g12'}`}>
                        {p.tier === 'grade-10' ? 'G10' : 'G12'}
                      </span>
                    </div>
                    <span style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                      {p.subtitle}
                    </span>
                    <span className="mono" style={{ fontSize: 11, color: 'var(--sakura-accent)' }}>
                      {p.oracleExpectation}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="section-block">
              <h3 className="section-heading">Teacher Demonstration Tools</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-emerald btn-sm"
                  onClick={s.snapScreenToRealFocus}
                  disabled={!result.isReal}
                >
                  <Target size={14} /> Auto-Snap Screen to Real Focus
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => s.logCurrentObservation('Teacher demo checkpoint')}
                >
                  <PlusCircle size={14} /> Log Checkpoint
                </button>
              </div>
            </div>

            <div className="section-block">
              <OpticalPlots result={result} observations={s.observations} />
            </div>

            <div className="callout">
              <strong>NCERT Curriculum Mapping:</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12 }}>
                <li>
                  <strong>Class X Ch. 9:</strong> Spherical mirrors, principal ray diagrams, mirror
                  formula &amp; magnification, everyday applications.
                </li>
                <li>
                  <strong>Class XII Ch. 9:</strong> New Cartesian sign convention, mirror formula
                  derivation by similar triangles, <span className="mono">1/v vs 1/u</span> graph,
                  focal length practical, spherical aberration.
                </li>
              </ul>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
