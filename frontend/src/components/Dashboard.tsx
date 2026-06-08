import React from 'react';
import { useMetricsStream } from '../hooks/useMetricsStream';
import { MetricCard, severityFor } from './MetricCard';
import { CPUChart } from './CPUChart';
import { MemoryChart } from './MemoryChart';
import { DiskChart } from './DiskChart';
import { RequestChart } from './RequestChart';
import { ConnectionStatus } from '../types';

function formatUptime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0s';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${secs}s`;
  return `${secs}s`;
}

function statusLabel(status: ConnectionStatus): string {
  switch (status) {
    case 'live': return 'Live';
    case 'stale': return 'Stale';
    case 'down': return 'Reconnecting…';
    case 'connecting': return 'Connecting…';
  }
}

export const Dashboard: React.FC = () => {
  const { status, latest, history, error } = useMetricsStream();

  const cpu = latest?.cpuPercent ?? 0;
  const mem = latest?.memoryPercent ?? 0;
  const disk = latest?.diskPercent ?? 0;
  const uptime = latest?.uptimeSeconds ?? 0;

  const lastUpdated = latest
    ? new Date(latest.timestamp).toLocaleTimeString([], { hour12: false })
    : '—';

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>Infrastructure Monitoring Dashboard</h1>
          <div className="subtitle">Last updated: {lastUpdated}</div>
        </div>
        <div className="connection-pill" aria-live="polite">
          <span className={`dot ${status}`} />
          {statusLabel(status)}
        </div>
      </header>

      {error !== null && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}

      {latest === null && error === null && (
        <div className="empty-state">Waiting for the first metric snapshot…</div>
      )}

      <section className="cards-grid" aria-label="Current metrics">
        <MetricCard label="CPU" value={cpu} severity={severityFor(cpu)} />
        <MetricCard label="Memory" value={mem} severity={severityFor(mem)} />
        <MetricCard label="Disk" value={disk} severity={severityFor(disk)} />
        <MetricCard
          label="Uptime"
          value={uptime}
          unit=""
          severity="green"
          showBar={false}
          precision={0}
        />
      </section>

      <section className="charts-grid" aria-label="Historical metrics">
        <CPUChart data={history} />
        <MemoryChart data={history} />
        <DiskChart data={history} />
        <RequestChart data={history} />
      </section>

      <footer className="footer">
        Uptime: {formatUptime(uptime)} · {history.length} datapoints · Backend stream {statusLabel(status).toLowerCase()}
      </footer>
    </div>
  );
};
