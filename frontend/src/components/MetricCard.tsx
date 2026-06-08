import React from 'react';

export type Severity = 'green' | 'yellow' | 'red';

export function severityFor(value: number): Severity {
  if (value >= 80) return 'red';
  if (value >= 60) return 'yellow';
  return 'green';
}

interface MetricCardProps {
  label: string;
  value: number;
  unit?: string;
  severity?: Severity;
  showBar?: boolean;
  precision?: number;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  unit = '%',
  severity,
  showBar = true,
  precision = 1,
}) => {
  const effectiveSeverity = severity ?? severityFor(value);
  const formatted = Number.isFinite(value) ? value.toFixed(precision) : '—';
  const barWidth = showBar ? Math.max(0, Math.min(100, value)) : 0;

  return (
    <div className={`metric-card ${effectiveSeverity}`} aria-label={`${label}: ${formatted}${unit}`}>
      <div className="label">{label}</div>
      <div>
        <span className="value">{formatted}</span>
        <span className="unit">{unit}</span>
      </div>
      {showBar && (
        <div className="bar" aria-hidden="true">
          <span style={{ width: `${barWidth}%` }} />
        </div>
      )}
    </div>
  );
};
