import React from 'react';
import type { MirrorSolveResult } from '../physics';

interface Props {
  result: MirrorSolveResult;
  showScreen: boolean;
}

export const ScreenPreviewInset: React.FC<Props> = ({ result, showScreen }) => {
  if (!showScreen || result.mirrorType === 'plane') {
    return null;
  }

  const { screen, isInverted } = result;
  const blurPx = screen.canProjectOnScreen
    ? Math.min(14, screen.blurDiameterCm * 3.4)
    : 12;

  const arrowHeightPx =
    screen.canProjectOnScreen && screen.projectedHeightCm !== null
      ? Math.max(14, Math.min(54, Math.abs(screen.projectedHeightCm) * 7.5))
      : 28;

  const opacity = screen.canProjectOnScreen
    ? Math.max(0.28, screen.intensityFraction * (0.45 + 0.55 * screen.sharpness))
    : 0.16;

  return (
    <div
      className="screen-preview-card"
      role="region"
      aria-label="Frosted Focusing Screen View"
    >
      <div className="frosted-glass-box" aria-hidden="true">
        {/* Subtle reticle crosshair */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.08) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        />
        {screen.canProjectOnScreen ? (
          <svg
            width="90"
            height="70"
            viewBox="0 0 90 70"
            style={{
              filter: `blur(${blurPx.toFixed(1)}px)`,
              opacity,
              transition: 'filter 0.1s ease, opacity 0.15s ease',
            }}
          >
            {/* Optical axis */}
            <line
              x1="8"
              y1="35"
              x2="82"
              y2="35"
              stroke="rgba(255,255,255,0.22)"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            {isInverted ? (
              <g>
                <line
                  x1="45"
                  y1="35"
                  x2="45"
                  y2={35 + arrowHeightPx * 0.55}
                  stroke="#ff9fb4"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <polygon
                  points={`45,${35 + arrowHeightPx * 0.65} 39,${35 + arrowHeightPx * 0.42} 51,${35 + arrowHeightPx * 0.42}`}
                  fill="#ffbfd0"
                />
              </g>
            ) : (
              <g>
                <line
                  x1="45"
                  y1="35"
                  x2="45"
                  y2={35 - arrowHeightPx * 0.55}
                  stroke="#ff9fb4"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <polygon
                  points={`45,${35 - arrowHeightPx * 0.65} 39,${35 - arrowHeightPx * 0.42} 51,${35 - arrowHeightPx * 0.42}`}
                  fill="#ffbfd0"
                />
              </g>
            )}
          </svg>
        ) : (
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: '50%',
              background:
                'radial-gradient(circle, rgba(255,190,206,0.28) 0%, rgba(255,190,206,0.02) 72%)',
              display: 'grid',
              placeItems: 'center',
              color: 'rgba(255,255,255,0.68)',
              fontSize: 10,
              fontWeight: 700,
              textAlign: 'center',
              lineHeight: 1.2,
              padding: 4,
            }}
          >
            NO REAL
            <br />
            IMAGE
          </div>
        )}
      </div>

      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            marginBottom: 4,
          }}
        >
          <strong style={{ fontSize: 13 }}>
            Screen Surface @ <span className="mono">{screen.screenX.toFixed(1)} cm</span>
          </strong>
          {screen.isSharpFocus ? (
            <span className="status-pill done">SHARP FOCUS</span>
          ) : screen.canProjectOnScreen ? (
            <span className="status-pill todo">
              Blur {screen.blurDiameterCm.toFixed(2)} cm
            </span>
          ) : (
            <span
              className="status-pill"
              style={{ background: '#fdf2dc', color: '#9c5b0b' }}
            >
              CANNOT PROJECT
            </span>
          )}
        </div>
        <p style={{ margin: 0, fontSize: 12, color: 'var(--ink-secondary)' }}>
          {screen.reason}
        </p>
        {result.fluxFraction < 1 && screen.canProjectOnScreen && (
          <p
            style={{
              margin: '4px 0 0',
              fontSize: 11.5,
              color: 'var(--sakura-accent)',
              fontWeight: 600,
            }}
          >
            Half-mirror cover active: complete arrow remains intact at 50% brightness.
          </p>
        )}
      </div>
    </div>
  );
};
