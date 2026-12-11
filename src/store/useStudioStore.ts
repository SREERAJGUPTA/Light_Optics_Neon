import { create } from 'zustand';
import {
  solveMirrorSystem,
  solvePlaneGoniometer,
  type ApertureCoverMode,
  type GradeTier,
  type LearningMode,
  type MirrorType,
  type ObservationRecord,
  type PlaneSubMode,
  type RayTraceMode,
  type ViewDimension,
} from '../physics';
import { STUDIO_PRESETS } from '../data/curriculum';

export type CameraPreset = 'iso' | 'top' | 'screen' | 'mirror';

export interface RayVisibility {
  pRay: boolean;
  fRay: boolean;
  cRay: boolean;
  poleRay: boolean;
}

export interface MissionProgress {
  planeAnglesLogged: number[];
  concaveZonesFocused: string[];
  convexScreenMinX: number | null;
  convexScreenMaxX: number | null;
  convexScreenSwept: boolean;
  halfMirrorTested: boolean;
  derivationStepsViewed: number[];
  quizAnswers: Record<string, string>;
}

export interface StudioState {
  // Navigation & Pedagogy
  viewDimension: ViewDimension;
  learningMode: LearningMode;
  gradeTier: GradeTier;

  // Optical Apparatus Parameters (shared identically by 2D & 3D)
  mirrorType: MirrorType;
  planeSubMode: PlaneSubMode;
  focalMagnitudeCm: number;
  objectXCm: number;
  objectHeightCm: number;
  apertureDiameterCm: number;
  screenXCm: number;
  showScreen: boolean;
  planeTiltDeg: number;
  baseIncidenceDeg: number;
  rayTraceMode: RayTraceMode;
  apertureCover: ApertureCoverMode;

  // Visualization overlays
  visibleRays: RayVisibility;
  showVirtualExtensions: boolean;
  showDerivationOverlay: boolean;
  derivationStep: number;
  cameraPreset: CameraPreset;

  // Observations & Inquiry Progress
  observations: ObservationRecord[];
  missionProgress: MissionProgress;
  liveAnnouncement: string;

  // Actions
  setViewDimension: (dim: ViewDimension) => void;
  setLearningMode: (mode: LearningMode) => void;
  setGradeTier: (tier: GradeTier) => void;
  setMirrorType: (type: MirrorType) => void;
  setPlaneSubMode: (sub: PlaneSubMode) => void;
  setFocalMagnitudeCm: (val: number) => void;
  setObjectXCm: (val: number) => void;
  setObjectHeightCm: (val: number) => void;
  setApertureDiameterCm: (val: number) => void;
  setScreenXCm: (val: number) => void;
  setShowScreen: (show: boolean) => void;
  setPlaneTiltDeg: (deg: number) => void;
  setBaseIncidenceDeg: (deg: number) => void;
  setRayTraceMode: (mode: RayTraceMode) => void;
  setApertureCover: (cover: ApertureCoverMode) => void;
  toggleRayVisibility: (key: keyof RayVisibility) => void;
  setShowVirtualExtensions: (show: boolean) => void;
  setShowDerivationOverlay: (show: boolean) => void;
  setDerivationStep: (step: number) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  applyPreset: (presetId: string) => void;
  snapScreenToRealFocus: () => void;
  logCurrentObservation: (customNote?: string) => void;
  deleteObservation: (id: string) => void;
  clearObservations: () => void;
  answerMisconception: (questionId: string, optionId: string) => void;
  resetStudio: () => void;
}

const INITIAL_MISSION_PROGRESS: MissionProgress = {
  planeAnglesLogged: [],
  concaveZonesFocused: [],
  convexScreenMinX: null,
  convexScreenMaxX: null,
  convexScreenSwept: false,
  halfMirrorTested: false,
  derivationStepsViewed: [0],
  quizAnswers: {},
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export const useStudioStore = create<StudioState>((set, get) => ({
  viewDimension: '2d',
  learningMode: 'explore',
  gradeTier: 'grade-10',

  mirrorType: 'concave',
  planeSubMode: 'goniometer',
  focalMagnitudeCm: 10,
  objectXCm: -30,
  objectHeightCm: 3.5,
  apertureDiameterCm: 14,
  screenXCm: -15,
  showScreen: true,
  planeTiltDeg: 0,
  baseIncidenceDeg: 30,
  rayTraceMode: 'paraxial',
  apertureCover: 'none',

  visibleRays: {
    pRay: true,
    fRay: true,
    cRay: true,
    poleRay: true,
  },
  showVirtualExtensions: true,
  showDerivationOverlay: false,
  derivationStep: 0,
  cameraPreset: 'iso',

  observations: [],
  missionProgress: INITIAL_MISSION_PROGRESS,
  liveAnnouncement:
    'Concave mirror active, focal length −10 cm, object at −30 cm, sharp real image focused on screen at −15 cm.',

  setViewDimension: (dim) =>
    set({
      viewDimension: dim,
      liveAnnouncement:
        dim === '3d'
          ? 'Switched to 3D Sakura Atelier Optical Bench. All apparatus positions preserved.'
          : 'Switched to 2D Precision Scientific Diagram. All apparatus positions preserved.',
    }),

  setLearningMode: (mode) =>
    set((s) => ({
      learningMode: mode,
      showDerivationOverlay: mode === 'explain' ? s.showDerivationOverlay : false,
      liveAnnouncement: `Switched to ${mode} mode.`,
    })),

  setGradeTier: (tier) =>
    set({
      gradeTier: tier,
      liveAnnouncement:
        tier === 'grade-10'
          ? 'Grade 10 Foundation view enabled.'
          : 'Grade 12 Board & Enrichment view enabled with New Cartesian equations and plots.',
    }),

  setMirrorType: (mirrorType) =>
    set((s) => {
      const next: Partial<StudioState> = {
        mirrorType,
        showDerivationOverlay: mirrorType === 'concave' ? s.showDerivationOverlay : false,
      };
      if (mirrorType === 'plane') {
        next.objectXCm = -12;
        next.liveAnnouncement =
          'Plane mirror selected. Pivot the mirror to test i = r and 2α rotation, or inspect the virtual image.';
      } else if (mirrorType === 'convex') {
        next.objectXCm = s.objectXCm > -5 ? -25 : s.objectXCm;
        next.liveAnnouncement =
          'Convex mirror selected (f > 0). Reflected rays diverge; image is always virtual, upright, and diminished.';
      } else {
        next.liveAnnouncement =
          'Concave mirror selected (f < 0). Slide object and screen to focus real conjugates or inspect virtual magnification inside F.';
      }
      return next;
    }),

  setPlaneSubMode: (planeSubMode) =>
    set({
      planeSubMode,
      liveAnnouncement:
        planeSubMode === 'goniometer'
          ? 'Plane mirror laser goniometer active for i = r and 2α rotation.'
          : 'Plane mirror object–image view active.',
    }),

  setFocalMagnitudeCm: (val) =>
    set({ focalMagnitudeCm: clamp(Math.round(val * 2) / 2, 5, 25) }),

  setObjectXCm: (val) =>
    set({ objectXCm: clamp(Math.round(val * 2) / 2, -55, -2) }),

  setObjectHeightCm: (val) =>
    set({ objectHeightCm: clamp(Math.round(val * 10) / 10, 1.0, 6.0) }),

  setApertureDiameterCm: (val) =>
    set({ apertureDiameterCm: clamp(Math.round(val * 2) / 2, 6, 20) }),

  setScreenXCm: (val) =>
    set((s) => {
      const clamped = clamp(Math.round(val * 2) / 2, -55, -1);
      const mp = { ...s.missionProgress };
      if (s.mirrorType === 'convex') {
        mp.convexScreenMinX =
          mp.convexScreenMinX === null ? clamped : Math.min(mp.convexScreenMinX, clamped);
        mp.convexScreenMaxX =
          mp.convexScreenMaxX === null ? clamped : Math.max(mp.convexScreenMaxX, clamped);
        if (mp.convexScreenMaxX - mp.convexScreenMinX >= 15) {
          mp.convexScreenSwept = true;
        }
      }
      return { screenXCm: clamped, missionProgress: mp };
    }),

  setShowScreen: (showScreen) => set({ showScreen }),

  setPlaneTiltDeg: (deg) =>
    set({ planeTiltDeg: clamp(Math.round(deg * 2) / 2, -35, 35) }),

  setBaseIncidenceDeg: (deg) =>
    set({ baseIncidenceDeg: clamp(Math.round(deg * 2) / 2, 0, 60) }),

  setRayTraceMode: (rayTraceMode) =>
    set({
      rayTraceMode,
      liveAnnouncement:
        rayTraceMode === 'paraxial'
          ? 'Paraxial textbook principal-ray model active.'
          : 'Exact spherical arc reflection active — observe marginal-ray spherical aberration.',
    }),

  setApertureCover: (apertureCover) =>
    set((s) => ({
      apertureCover,
      missionProgress: {
        ...s.missionProgress,
        halfMirrorTested:
          s.missionProgress.halfMirrorTested ||
          (apertureCover !== 'none' && s.mirrorType === 'concave'),
      },
      liveAnnouncement:
        apertureCover === 'none'
          ? 'Mirror aperture fully uncovered (100% ray flux).'
          : `Mirror ${apertureCover === 'bottom-half' ? 'bottom' : 'top'} half masked — full image persists at 50% brightness.`,
    })),

  toggleRayVisibility: (key) =>
    set((s) => ({
      visibleRays: { ...s.visibleRays, [key]: !s.visibleRays[key] },
    })),

  setShowVirtualExtensions: (showVirtualExtensions) => set({ showVirtualExtensions }),

  setShowDerivationOverlay: (showDerivationOverlay) =>
    set((s) => ({
      showDerivationOverlay,
      mirrorType: showDerivationOverlay ? 'concave' : s.mirrorType,
      objectXCm:
        showDerivationOverlay && Math.abs(s.objectXCm) <= s.focalMagnitudeCm + 2
          ? -30
          : s.objectXCm,
    })),

  setDerivationStep: (step) =>
    set((s) => {
      const clamped = clamp(step, 0, 3);
      const viewed = s.missionProgress.derivationStepsViewed.includes(clamped)
        ? s.missionProgress.derivationStepsViewed
        : [...s.missionProgress.derivationStepsViewed, clamped];
      return {
        derivationStep: clamped,
        showDerivationOverlay: true,
        mirrorType: 'concave',
        objectXCm: Math.abs(s.objectXCm) <= s.focalMagnitudeCm + 2 ? -30 : s.objectXCm,
        missionProgress: { ...s.missionProgress, derivationStepsViewed: viewed },
      };
    }),

  setCameraPreset: (cameraPreset) => set({ cameraPreset }),

  applyPreset: (presetId) => {
    const preset = STUDIO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    set((s) => ({
      mirrorType: preset.mirrorType,
      planeSubMode: preset.planeSubMode ?? s.planeSubMode,
      focalMagnitudeCm: preset.focalMagnitudeCm,
      objectXCm: preset.objectXCm,
      objectHeightCm: preset.objectHeightCm,
      screenXCm: preset.screenXCm,
      planeTiltDeg: preset.planeTiltDeg ?? 0,
      baseIncidenceDeg: preset.baseIncidenceDeg ?? 30,
      apertureCover: preset.apertureCover ?? 'none',
      showScreen: preset.mirrorType !== 'plane',
      missionProgress: {
        ...s.missionProgress,
        halfMirrorTested:
          s.missionProgress.halfMirrorTested ||
          (preset.apertureCover !== undefined && preset.apertureCover !== 'none'),
      },
      liveAnnouncement: `Loaded preset: ${preset.title}. ${preset.oracleExpectation}`,
    }));
  },

  snapScreenToRealFocus: () => {
    const s = get();
    const solved = solveMirrorSystem({
      mirrorType: s.mirrorType,
      focalLengthCm:
        s.mirrorType === 'concave'
          ? -s.focalMagnitudeCm
          : s.mirrorType === 'convex'
            ? +s.focalMagnitudeCm
            : Infinity,
      objectXCm: s.objectXCm,
      objectHeightCm: s.objectHeightCm,
      apertureDiameterCm: s.apertureDiameterCm,
      screenXCm: s.screenXCm,
      planeTiltDeg: s.planeTiltDeg,
      rayTraceMode: s.rayTraceMode,
      apertureCover: s.apertureCover,
    });
    if (solved.isReal && Number.isFinite(solved.v)) {
      const target = clamp(Math.round(solved.v * 2) / 2, -55, -1);
      set({
        screenXCm: target,
        showScreen: true,
        liveAnnouncement: `Screen snapped to sharp real image focus at x = ${target.toFixed(1)} cm.`,
      });
    } else {
      set({
        liveAnnouncement:
          'Cannot snap screen: current image is virtual or afocal and cannot be focused onto a physical screen.',
      });
    }
  },

  logCurrentObservation: (customNote) => {
    const s = get();
    const id = `OBS-${String(s.observations.length + 1).padStart(2, '0')}`;
    const timestamp = new Date().toISOString();
    const mp = { ...s.missionProgress };

    if (s.mirrorType === 'plane' && s.planeSubMode === 'goniometer') {
      const g = solvePlaneGoniometer({
        baseIncidenceDeg: s.baseIncidenceDeg,
        mirrorTiltDeg: s.planeTiltDeg,
      });
      if (
        !g.isGrazingOrBackside &&
        Math.abs(g.mirrorTiltDeg) >= 2 &&
        !mp.planeAnglesLogged.some((a) => Math.abs(a - g.mirrorTiltDeg) < 2)
      ) {
        mp.planeAnglesLogged = [...mp.planeAnglesLogged, g.mirrorTiltDeg];
      }
      const record: ObservationRecord = {
        id,
        timestamp,
        mirrorType: 'plane',
        modeTag: `${s.learningMode} (Goniometer)`,
        fCm: null,
        uCm: null,
        vCm: null,
        m: null,
        screenXCm: null,
        sharpnessPct: null,
        mirrorTiltDeg: g.mirrorTiltDeg,
        incidenceDeg: g.incidenceDeg,
        reflectionDeg: g.reflectionDeg,
        reflectedRotationDeg: g.reflectedRotationDeg,
        imageNature: g.isNormalIncidence
          ? 'Normal Incidence (Retroreflection)'
          : `i = r = ${g.incidenceDeg.toFixed(1)}°, 2α = ${g.reflectedRotationDeg.toFixed(1)}°`,
        notes: customNote ?? `Base beam ${g.baseIncidenceDeg}°, mirror tilt ${g.mirrorTiltDeg}°`,
      };
      set({
        observations: [record, ...s.observations],
        missionProgress: mp,
        liveAnnouncement: `Logged plane goniometer observation ${id}.`,
      });
      return;
    }

    const signedF =
      s.mirrorType === 'concave'
        ? -s.focalMagnitudeCm
        : s.mirrorType === 'convex'
          ? +s.focalMagnitudeCm
          : Infinity;

    const res = solveMirrorSystem({
      mirrorType: s.mirrorType,
      focalLengthCm: signedF,
      objectXCm: s.objectXCm,
      objectHeightCm: s.objectHeightCm,
      apertureDiameterCm: s.apertureDiameterCm,
      screenXCm: s.screenXCm,
      planeTiltDeg: s.planeTiltDeg,
      rayTraceMode: s.rayTraceMode,
      apertureCover: s.apertureCover,
    });

    if (
      s.mirrorType === 'concave' &&
      res.screen.isSharpFocus &&
      ['concave-beyond-C', 'concave-at-C', 'concave-between-C-F'].includes(res.zoneId) &&
      !mp.concaveZonesFocused.includes(res.zoneId)
    ) {
      mp.concaveZonesFocused = [...mp.concaveZonesFocused, res.zoneId];
    }

    const nature = res.isAfocal
      ? 'Afocal (Image at ∞)'
      : `${res.isReal ? 'Real' : 'Virtual'}, ${res.isInverted ? 'Inverted' : 'Upright'}, ${res.sizeRelation}`;

    const record: ObservationRecord = {
      id,
      timestamp,
      mirrorType: s.mirrorType,
      modeTag: s.learningMode,
      fCm: Number.isFinite(res.f) ? res.f : null,
      uCm: res.u,
      vCm: Number.isFinite(res.v) ? res.v : null,
      m: Number.isFinite(res.m) ? res.m : null,
      screenXCm: s.showScreen ? s.screenXCm : null,
      sharpnessPct: s.showScreen ? Math.round(res.screen.sharpness * 100) : null,
      mirrorTiltDeg: s.mirrorType === 'plane' ? s.planeTiltDeg : null,
      incidenceDeg: null,
      reflectionDeg: null,
      reflectedRotationDeg: null,
      imageNature: nature,
      notes:
        customNote ??
        `${res.zoneLabel}${s.apertureCover !== 'none' ? ` [${s.apertureCover} masked]` : ''}`,
    };

    set({
      observations: [record, ...s.observations],
      missionProgress: mp,
      liveAnnouncement: `Logged ${s.mirrorType} observation ${id}: ${nature}.`,
    });
  },

  deleteObservation: (id) =>
    set((s) => ({
      observations: s.observations.filter((o) => o.id !== id),
    })),

  clearObservations: () =>
    set({
      observations: [],
      liveAnnouncement: 'Cleared all observation table entries.',
    }),

  answerMisconception: (questionId, optionId) =>
    set((s) => ({
      missionProgress: {
        ...s.missionProgress,
        quizAnswers: { ...s.missionProgress.quizAnswers, [questionId]: optionId },
      },
    })),

  resetStudio: () =>
    set({
      mirrorType: 'concave',
      planeSubMode: 'goniometer',
      focalMagnitudeCm: 10,
      objectXCm: -30,
      objectHeightCm: 3.5,
      apertureDiameterCm: 14,
      screenXCm: -15,
      showScreen: true,
      planeTiltDeg: 0,
      baseIncidenceDeg: 30,
      rayTraceMode: 'paraxial',
      apertureCover: 'none',
      visibleRays: { pRay: true, fRay: true, cRay: true, poleRay: true },
      showVirtualExtensions: true,
      showDerivationOverlay: false,
      derivationStep: 0,
      cameraPreset: 'iso',
      liveAnnouncement: 'Optical bench reset to default concave mirror setup (f = −10 cm, u = −30 cm).',
    }),
}));
