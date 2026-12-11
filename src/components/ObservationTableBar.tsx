import React from 'react';
import { Download, Trash2, ClipboardList } from 'lucide-react';
import { observationsToCsv } from '../physics';
import { useStudioStore } from '../store/useStudioStore';

export const ObservationTableBar: React.FC = () => {
  const { observations, deleteObservation, clearObservations } = useStudioStore();

  const handleExportCsv = () => {
    const csv = observationsToCsv(observations);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = '01_mirror_observations.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="stage-card" aria-label="Recorded Optical Observations">
      <div className="stage-toolbar">
        <div className="stage-toolbar-group">
          <ClipboardList size={16} color="var(--sakura-accent)" aria-hidden="true" />
          <strong style={{ fontSize: 13 }}>
            Observation Log ({observations.length})
          </strong>
        </div>
        <div className="stage-toolbar-group">
          <button
            type="button"
            className="btn btn-sm"
            disabled={observations.length === 0}
            onClick={handleExportCsv}
          >
            <Download size={14} aria-hidden="true" /> Export CSV
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={observations.length === 0}
            onClick={clearObservations}
          >
            <Trash2 size={14} aria-hidden="true" /> Clear
          </button>
        </div>
      </div>

      {observations.length === 0 ? (
        <div style={{ padding: '12px 16px', fontSize: 12.5, color: 'var(--ink-muted)' }}>
          No observations logged yet. Focus a real image on the screen or pivot the plane mirror,
          then press <strong>Log Observation</strong> to record measurements and export as CSV.
        </div>
      ) : (
        <div className="data-table-wrap" style={{ border: 'none', borderRadius: 0 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Mirror</th>
                <th>f (cm)</th>
                <th>u (cm)</th>
                <th>v (cm)</th>
                <th>m</th>
                <th>Screen / Angles</th>
                <th>Nature</th>
                <th aria-label="Remove row" />
              </tr>
            </thead>
            <tbody>
              {observations.map((obs) => (
                <tr key={obs.id}>
                  <td className="mono">{obs.id}</td>
                  <td style={{ textTransform: 'capitalize', fontWeight: 600 }}>
                    {obs.mirrorType}
                  </td>
                  <td className="mono">
                    {obs.fCm !== null ? `${obs.fCm > 0 ? '+' : ''}${obs.fCm.toFixed(1)}` : '∞'}
                  </td>
                  <td className="mono">
                    {obs.uCm !== null ? obs.uCm.toFixed(1) : '—'}
                  </td>
                  <td className="mono">
                    {obs.vCm !== null
                      ? `${obs.vCm > 0 ? '+' : ''}${obs.vCm.toFixed(1)}`
                      : obs.uCm !== null
                        ? '∞'
                        : '—'}
                  </td>
                  <td className="mono">
                    {obs.m !== null ? `${obs.m > 0 ? '+' : ''}${obs.m.toFixed(2)}` : '—'}
                  </td>
                  <td className="mono">
                    {obs.incidenceDeg !== null
                      ? `i=r=${obs.incidenceDeg.toFixed(1)}°, 2α=${obs.reflectedRotationDeg?.toFixed(1)}°`
                      : obs.screenXCm !== null
                        ? `xₛ=${obs.screenXCm.toFixed(1)} (${obs.sharpnessPct}%)`
                        : '—'}
                  </td>
                  <td>{obs.imageNature}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-sm"
                      aria-label={`Delete observation ${obs.id}`}
                      onClick={() => deleteObservation(obs.id)}
                      style={{ padding: '2px 6px' }}
                    >
                      ×
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
