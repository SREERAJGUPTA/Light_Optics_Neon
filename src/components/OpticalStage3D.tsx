import React, { Component, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Line } from '@react-three/drei';
import * as THREE from 'three';
import {
  DEG_TO_RAD,
  mirrorSurfaceX,
  type MirrorSolveResult,
  type PlaneGoniometerResult,
  type RaySegment,
} from '../physics';
import { useStudioStore, type CameraPreset } from '../store/useStudioStore';

interface Props {
  result: MirrorSolveResult;
  goniometer: PlaneGoniometerResult;
}

/** World scale: 1 cm in physics solver = 0.14 Three.js units */
const S = 0.14;
/** Optical axis elevation above the bench tabletop (in Three.js units) */
const AXIS_Y = 1.65;

const CAMERA_VIEWS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  iso: { pos: [-3.8, 4.9, 10.6], target: [-2.2, AXIS_Y, 0] },
  top: { pos: [-2.0, 11.4, 0.01], target: [-2.0, AXIS_Y, 0] },
  screen: { pos: [-7.2, 2.6, 4.6], target: [-1.4, AXIS_Y, 0] },
  mirror: { pos: [-2.6, 2.4, 4.4], target: [0.0, AXIS_Y, 0] },
};

/** Smooth camera preset controller */
const CameraRig: React.FC<{ preset: CameraPreset }> = ({ preset }) => {
  const { camera } = useThree();
  const controlsRef = useRef<React.ElementRef<typeof OrbitControls>>(null);
  const desiredPos = useRef(new THREE.Vector3(...CAMERA_VIEWS.iso.pos));
  const desiredTarget = useRef(new THREE.Vector3(...CAMERA_VIEWS.iso.target));
  const animating = useRef(false);

  useEffect(() => {
    const view = CAMERA_VIEWS[preset];
    desiredPos.current.set(...view.pos);
    desiredTarget.current.set(...view.target);
    animating.current = true;
  }, [preset]);

  useFrame((_, delta) => {
    if (!animating.current) return;
    const t = Math.min(1, delta * 5.5);
    camera.position.lerp(desiredPos.current, t);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(desiredTarget.current, t);
      controlsRef.current.update();
    }
    if (camera.position.distanceTo(desiredPos.current) < 0.04) {
      animating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={2.2}
      maxDistance={18}
      maxPolarAngle={Math.PI * 0.48}
      onStart={() => {
        animating.current = false;
      }}
    />
  );
};

/** Procedural spherical cap mirror dish (front reflective glass + brass housing) */
const SphericalMirrorMesh: React.FC<{
  R: number;
  apertureRadiusCm: number;
  apertureCover: 'none' | 'bottom-half' | 'top-half';
}> = ({ R, apertureRadiusCm, apertureCover }) => {
  const { frontGeo, backGeo } = useMemo(() => {
    const segs = 28;
    const frontPts: THREE.Vector2[] = [];
    const backPts: THREE.Vector2[] = [];
    // LatheGeometry revolves around Y axis; we rotate -PI/2 around Z so symmetry axis is X
    // For LatheGeometry: point.x = radial distance r (0..a), point.y = axial coordinate along mirror axis
    for (let i = 0; i <= segs; i++) {
      const rCm = (apertureRadiusCm * i) / segs;
      const xCm = mirrorSurfaceX(rCm, R);
      frontPts.push(new THREE.Vector2(rCm * S, xCm * S));
      backPts.push(new THREE.Vector2(rCm * S, (xCm + 0.65) * S));
    }
    const fg = new THREE.LatheGeometry(frontPts, 48);
    const bg = new THREE.LatheGeometry(backPts, 48);
    return { frontGeo: fg, backGeo: bg };
  }, [R, apertureRadiusCm]);

  useEffect(() => {
    return () => {
      frontGeo.dispose();
      backGeo.dispose();
    };
  }, [frontGeo, backGeo]);

  const radiusUnits = apertureRadiusCm * S;
  const rimX = mirrorSurfaceX(apertureRadiusCm, R) * S;

  return (
    <group position={[0, AXIS_Y, 0]}>
      {/* Rotate Lathe Y-axis onto +X axis: rotation Z = -PI/2 maps +Y to +X */}
      <group rotation={[0, 0, -Math.PI / 2]}>
        <mesh geometry={frontGeo} castShadow receiveShadow>
          <meshStandardMaterial
            color="#d8eaf8"
            metalness={0.92}
            roughness={0.08}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh geometry={backGeo} castShadow>
          <meshStandardMaterial
            color="#8e6c39"
            metalness={0.62}
            roughness={0.34}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Brass kinematic bezel ring around mirror rim */}
      <mesh position={[rimX + 0.04, 0, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
        <torusGeometry args={[radiusUnits + 0.03, 0.055, 16, 48]} />
        <meshStandardMaterial color="#c49a4c" metalness={0.72} roughness={0.28} />
      </mesh>

      {/* Opaque Half-Mirror Shutter Mask */}
      {apertureCover !== 'none' && (
        <mesh
          position={[
            Math.min(rimX, 0) - 0.09,
            apertureCover === 'bottom-half' ? -radiusUnits * 0.5 : radiusUnits * 0.5,
            0,
          ]}
          castShadow
        >
          <boxGeometry args={[0.06, radiusUnits * 1.04, radiusUnits * 2.08]} />
          <meshStandardMaterial color="#1f2430" roughness={0.92} metalness={0.05} />
        </mesh>
      )}

      {/* Brass pedestal upright down to rail */}
      <mesh position={[0.08, -(AXIS_Y - 0.16) / 2 - radiusUnits * 0.48, 0]} castShadow>
        <cylinderGeometry args={[0.075, 0.11, AXIS_Y - radiusUnits * 0.96, 18]} />
        <meshStandardMaterial color="#b58d42" metalness={0.72} roughness={0.3} />
      </mesh>
      <mesh position={[0.08, -AXIS_Y + 0.16, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.7, 0.26, 0.85]} />
        <meshStandardMaterial color="#3c4354" metalness={0.4} roughness={0.5} />
      </mesh>
    </group>
  );
};

/** Pivoting Plane Mirror Assembly (rotates around vertical Y-axis in goniometer or Z-axis in 2D elevation) */
const PlaneMirrorAssembly: React.FC<{
  tiltDeg: number;
  apertureRadiusCm: number;
  isGoniometer: boolean;
}> = ({ tiltDeg, apertureRadiusCm, isGoniometer }) => {
  const halfH = Math.min(apertureRadiusCm, 8.5) * S;
  const rad = tiltDeg * DEG_TO_RAD;

  // In goniometer mode, rays lie in horizontal plane (X-Z) or vertical elevation (X-Y).
  // Keeping optical rays in the vertical X-Y plane matches 2D identically!
  return (
    <group position={[0, AXIS_Y, 0]}>
      {/* Graduated circular goniometer dial plate behind pivot when in goniometer mode */}
      {isGoniometer && (
        <mesh position={[0, 0, -0.35]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
          <cylinderGeometry args={[2.75, 2.75, 0.06, 48]} />
          <meshStandardMaterial color="#efe4cc" metalness={0.18} roughness={0.62} />
        </mesh>
      )}

      {/* Rotating Mirror Group (CCW around +Z matches 2D alpha exactly) */}
      <group rotation={[0, 0, rad]}>
        {/* Reflective glass slab */}
        <mesh position={[-0.02, 0, 0]} castShadow>
          <boxGeometry args={[0.04, halfH * 2, 1.35]} />
          <meshStandardMaterial color="#d9ecfb" metalness={0.95} roughness={0.06} />
        </mesh>
        {/* Silvered brass-backed frame */}
        <mesh position={[0.06, 0, 0]} castShadow>
          <boxGeometry args={[0.11, halfH * 2 + 0.12, 1.46]} />
          <meshStandardMaterial color="#b99043" metalness={0.68} roughness={0.32} />
        </mesh>
      </group>

      {/* Center brass pivot pin */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.09, 0.09, 1.56, 20]} />
        <meshStandardMaterial color="#b5385a" metalness={0.5} roughness={0.3} />
      </mesh>

      {/* Pedestal base */}
      <mesh position={[0, -AXIS_Y + 0.16, 0]} castShadow>
        <boxGeometry args={[0.75, 0.28, 0.9]} />
        <meshStandardMaterial color="#3c4354" metalness={0.4} roughness={0.5} />
      </mesh>
    </group>
  );
};

/** Glowing 3D Arrow (Object or Real/Virtual Image) */
const OpticalArrow3D: React.FC<{
  xCm: number;
  heightCm: number;
  color: string;
  emissive?: string;
  opacity?: number;
  withCarriage?: boolean;
}> = ({ xCm, heightCm, color, emissive = '#000000', opacity = 1, withCarriage = false }) => {
  const x = xCm * S;
  const h = heightCm * S;
  const absH = Math.abs(h);
  const dir = h >= 0 ? 1 : -1;
  const shaftH = Math.max(0.08, absH - 0.18);

  return (
    <group position={[x, 0, 0]}>
      {withCarriage && (
        <>
          <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.58, 0.26, 0.78]} />
            <meshStandardMaterial color="#b68d40" metalness={0.65} roughness={0.32} />
          </mesh>
          <mesh position={[0, AXIS_Y / 2 + 0.12, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.065, AXIS_Y - 0.15, 16]} />
            <meshStandardMaterial color="#2f3647" metalness={0.45} roughness={0.45} />
          </mesh>
        </>
      )}

      {/* Arrow Shaft */}
      <mesh position={[0, AXIS_Y + (dir * shaftH) / 2, 0]} castShadow={opacity > 0.8}>
        <cylinderGeometry args={[0.042, 0.042, shaftH, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={opacity > 0.8 ? 0.55 : 0.25}
          transparent={opacity < 1}
          opacity={opacity}
          roughness={0.28}
        />
      </mesh>

      {/* Arrow Head Cone */}
      <mesh
        position={[0, AXIS_Y + dir * (shaftH + 0.09), 0]}
        rotation={[0, 0, dir > 0 ? 0 : Math.PI]}
      >
        <coneGeometry args={[0.11, 0.22, 18]} />
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={opacity > 0.8 ? 0.6 : 0.25}
          transparent={opacity < 1}
          opacity={opacity}
          roughness={0.25}
        />
      </mesh>
    </group>
  );
};

/** Movable Frosted-Glass Focusing Screen Carriage */
const FocusingScreen3D: React.FC<{
  result: MirrorSolveResult;
}> = ({ result }) => {
  const { screen, isInverted } = result;
  const x = screen.screenX * S;
  const frameColor = screen.isSharpFocus ? '#1b7350' : '#b68d40';

  const projH =
    screen.canProjectOnScreen && screen.projectedHeightCm !== null
      ? Math.min(1.15, Math.max(0.18, Math.abs(screen.projectedHeightCm) * S))
      : 0;
  const projOpacity = screen.canProjectOnScreen
    ? Math.max(0.18, screen.intensityFraction * (0.25 + 0.75 * screen.sharpness))
    : 0;

  return (
    <group position={[x, 0, 0]}>
      {/* Rail carriage */}
      <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.5, 0.26, 0.82]} />
        <meshStandardMaterial color={frameColor} metalness={0.62} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.52, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.07, 0.58, 16]} />
        <meshStandardMaterial color="#374052" metalness={0.4} roughness={0.45} />
      </mesh>

      {/* Translucent Frosted Screen Pane */}
      <mesh position={[0, AXIS_Y, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.055, 1.9, 1.55]} />
        <meshPhysicalMaterial
          color={screen.isSharpFocus ? '#effbf5' : '#f7f3eb'}
          roughness={0.42}
          transmission={0.35}
          transparent
          opacity={0.78}
        />
      </mesh>

      {/* Brass Perimeter Frame */}
      <mesh position={[0, AXIS_Y + 0.97, 0]}>
        <boxGeometry args={[0.09, 0.06, 1.62]} />
        <meshStandardMaterial color={frameColor} metalness={0.65} roughness={0.3} />
      </mesh>
      <mesh position={[0, AXIS_Y - 0.97, 0]}>
        <boxGeometry args={[0.09, 0.06, 1.62]} />
        <meshStandardMaterial color={frameColor} metalness={0.65} roughness={0.3} />
      </mesh>

      {/* Projected Illuminated Arrow directly on the frosted glass surface */}
      {screen.canProjectOnScreen && projH > 0 && (
        <group position={[0.038, AXIS_Y, 0]}>
          <mesh position={[0, isInverted ? -projH / 2 : projH / 2, 0]}>
            <boxGeometry
              args={[
                0.015,
                projH,
                0.06 + Math.min(0.45, screen.blurDiameterCm * 0.06),
              ]}
            />
            <meshStandardMaterial
              color="#ff8ba7"
              emissive="#e0436d"
              emissiveIntensity={0.4 + 0.9 * screen.sharpness}
              transparent
              opacity={projOpacity}
            />
          </mesh>
        </group>
      )}
    </group>
  );
};

/** Renders all optical ray segments (solid actual rays + dashed virtual extensions) */
const RayLines3D: React.FC<{
  segments: RaySegment[];
  showVirtualExtensions: boolean;
}> = ({ segments, showVirtualExtensions }) => {
  return (
    <group>
      {segments.map((seg, idx) => {
        if (seg.kind === 'virtual-extension' && !showVirtualExtensions) return null;
        const p1: [number, number, number] = [seg.from.x * S, AXIS_Y + seg.from.y * S, 0];
        const p2: [number, number, number] = [seg.to.x * S, AXIS_Y + seg.to.y * S, 0];

        const color =
          seg.kind === 'incident'
            ? '#c93b2b'
            : seg.kind === 'reflected'
              ? '#1565a0'
              : seg.kind === 'normal'
                ? '#9a7228'
                : seg.kind === 'reference-reflected'
                  ? '#8da5bd'
                  : '#6b4c9a';

        return (
          <Line
            key={idx}
            points={[p1, p2]}
            color={color}
            lineWidth={seg.style === 'dashed' ? 1.8 : 2.8}
            dashed={seg.style === 'dashed'}
            dashScale={4}
            dashSize={0.35}
            gapSize={0.28}
          />
        );
      })}
    </group>
  );
};

/** Full Sakura Atelier 3D Optical Bench Scene */
const SakuraAtelierScene: React.FC<Props> = ({ result, goniometer }) => {
  const {
    mirrorType,
    planeSubMode,
    showScreen,
    visibleRays,
    showVirtualExtensions,
    apertureCover,
    planeTiltDeg,
    cameraPreset,
  } = useStudioStore();

  const isGoniometer = mirrorType === 'plane' && planeSubMode === 'goniometer';

  // Collect all active ray segments from pure physics solver
  const activeSegments = useMemo<RaySegment[]>(() => {
    if (isGoniometer) return goniometer.segments;
    const out: RaySegment[] = [];
    for (const ray of result.rays) {
      if (ray.id === 'P-ray' && !visibleRays.pRay) continue;
      if (ray.id === 'F-ray' && !visibleRays.fRay) continue;
      if (ray.id === 'C-ray' && !visibleRays.cRay) continue;
      if (ray.id === 'Pole-ray' && !visibleRays.poleRay) continue;
      out.push(...ray.segments);
    }
    return out;
  }, [isGoniometer, goniometer.segments, result.rays, visibleRays]);

  return (
    <>
      <color attach="background" args={['#f6f1e8']} />
      <fog attach="fog" args={['#f6f1e8', 16, 30]} />

      {/* Warm Sakura Atelier Studio Lighting (100% procedural, zero CDN HDRI) */}
      <ambientLight intensity={0.68} color="#fff9f2" />
      <hemisphereLight args={['#fffaf4', '#d8c9b4', 0.55]} />
      <directionalLight
        position={[-6, 10, 7]}
        intensity={1.15}
        color="#fff4e4"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
      />
      <directionalLight position={[6, 5, -5]} intensity={0.42} color="#dcebff" />

      <CameraRig preset={cameraPreset} />

      {/* Crafted Warm Wood Tabletop */}
      <mesh position={[-2.2, -0.18, 0]} receiveShadow>
        <boxGeometry args={[14.5, 0.36, 4.6]} />
        <meshStandardMaterial color="#e5d5bc" roughness={0.72} metalness={0.04} />
      </mesh>

      {/* Twin Engraved Brass Metric Rails */}
      <mesh position={[-2.2, 0.04, -0.26]} receiveShadow castShadow>
        <boxGeometry args={[12.8, 0.09, 0.11]} />
        <meshStandardMaterial color="#c49a4c" metalness={0.75} roughness={0.28} />
      </mesh>
      <mesh position={[-2.2, 0.04, 0.26]} receiveShadow castShadow>
        <boxGeometry args={[12.8, 0.09, 0.11]} />
        <meshStandardMaterial color="#c49a4c" metalness={0.75} roughness={0.28} />
      </mesh>

      {/* Principal Axis Reference Wire */}
      <Line
        points={[
          [-8.2, AXIS_Y, 0],
          [4.2, AXIS_Y, 0],
        ]}
        color="#9aa3b2"
        lineWidth={1}
        dashed
        dashScale={4}
        dashSize={0.4}
        gapSize={0.35}
      />

      {/* Cardinal Point Pins on Rail (F and C) */}
      {mirrorType !== 'plane' && Number.isFinite(result.f) && (
        <group>
          <mesh position={[result.f * S, 0.12, 0]}>
            <sphereGeometry args={[0.09, 16, 16]} />
            <meshStandardMaterial color="#b5385a" roughness={0.3} />
          </mesh>
          <mesh position={[result.R * S, 0.12, 0]}>
            <sphereGeometry args={[0.09, 16, 16]} />
            <meshStandardMaterial color="#8a641f" roughness={0.3} />
          </mesh>
        </group>
      )}

      {/* Mirror Apparatus at Pole P(0, 0) */}
      {mirrorType === 'plane' ? (
        <PlaneMirrorAssembly
          tiltDeg={planeTiltDeg}
          apertureRadiusCm={result.apertureRadiusCm}
          isGoniometer={isGoniometer}
        />
      ) : (
        <SphericalMirrorMesh
          R={result.R}
          apertureRadiusCm={result.apertureRadiusCm}
          apertureCover={apertureCover}
        />
      )}

      {/* Laser Emitter Housing in Plane Goniometer Mode */}
      {isGoniometer && (
        <group
          position={[
            -goniometer.incidentDir.x * 20 * S,
            AXIS_Y - goniometer.incidentDir.y * 20 * S,
            0,
          ]}
          rotation={[0, 0, Math.atan2(goniometer.incidentDir.y, goniometer.incidentDir.x)]}
        >
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.14, 0.18, 0.72, 20]} />
            <meshStandardMaterial color="#232938" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0.38, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.06, 0.06, 0.08, 16]} />
            <meshStandardMaterial color="#e04335" emissive="#ff5040" emissiveIntensity={1.5} />
          </mesh>
        </group>
      )}

      {/* Illuminated Arrow Object & Formed Image (non-goniometer modes) */}
      {!isGoniometer && (
        <>
          <OpticalArrow3D
            xCm={result.u}
            heightCm={result.h}
            color="#b5385a"
            emissive="#d9466e"
            withCarriage
          />
          {!result.isAfocal && Number.isFinite(result.v) && Number.isFinite(result.hPrime) && (
            <OpticalArrow3D
              xCm={result.v}
              heightCm={result.hPrime}
              color={result.isReal ? '#1b7350' : '#6b4c9a'}
              emissive={result.isReal ? '#269468' : '#7f5db3'}
              opacity={result.isReal ? 0.92 : 0.45}
            />
          )}
        </>
      )}

      {/* Movable Frosted-Glass Focusing Screen */}
      {showScreen && mirrorType !== 'plane' && <FocusingScreen3D result={result} />}

      {/* Exact Traced 3D Rays */}
      <RayLines3D segments={activeSegments} showVirtualExtensions={showVirtualExtensions} />
    </>
  );
};

class WebGLErrorBoundary extends Component<
  { children: React.ReactNode; onFallback: () => void },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; onFallback: () => void }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            height: '100%',
            display: 'grid',
            placeItems: 'center',
            padding: 24,
            textAlign: 'center',
          }}
        >
          <div>
            <p style={{ fontWeight: 700, marginBottom: 8 }}>
              3D WebGL context is unavailable in this browser environment.
            </p>
            <button type="button" className="btn btn-primary" onClick={this.props.onFallback}>
              Return to 2D Precision Diagram
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const OpticalStage3D: React.FC<Props> = ({ result, goniometer }) => {
  const { cameraPreset, setCameraPreset, setViewDimension } = useStudioStore();

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      {/* Camera Viewpoint Pills */}
      <div className="camera-pill-bar" role="group" aria-label="3D Camera Viewpoints">
        {(
          [
            { id: 'iso', label: 'Bench Isometric' },
            { id: 'top', label: 'Top-Down' },
            { id: 'screen', label: 'Screen View' },
            { id: 'mirror', label: 'Mirror Close-Up' },
          ] as const
        ).map((cam) => (
          <button
            key={cam.id}
            type="button"
            className="camera-pill"
            aria-pressed={cameraPreset === cam.id}
            onClick={() => setCameraPreset(cam.id)}
          >
            {cam.label}
          </button>
        ))}
      </div>

      <WebGLErrorBoundary onFallback={() => setViewDimension('2d')}>
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: CAMERA_VIEWS.iso.pos, fov: 38, near: 0.1, far: 80 }}
        >
          <SakuraAtelierScene result={result} goniometer={goniometer} />
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
};
