import si from 'systeminformation';
import { MetricSnapshot } from '../types';
import { Database } from './database';
import { logger } from '../utils/logger';

type Listener = (snapshot: MetricSnapshot) => void;

export class MetricsCollector {
  private timer: NodeJS.Timeout | null = null;
  private requestCount = 0;
  private listeners = new Set<Listener>();
  private lastSnapshot: MetricSnapshot | null = null;

  constructor(
    private readonly db: Database,
    private readonly intervalMs: number
  ) {}

  start(): void {
    if (this.timer !== null) return;
    // Kick off an immediate collection so the dashboard isn't empty on first connect.
    this.collect().catch((err) => logger.error('Initial metric collection failed', { error: String(err) }));
    this.timer = setInterval(() => {
      this.collect().catch((err) =>
        logger.error('Scheduled metric collection failed', { error: String(err) })
      );
    }, this.intervalMs);
    logger.info('Metrics collector started', { intervalMs: this.intervalMs });
  }

  stop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
      logger.info('Metrics collector stopped');
    }
  }

  incrementRequestCount(): void {
    this.requestCount += 1;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getLastSnapshot(): MetricSnapshot | null {
    return this.lastSnapshot;
  }

  private async collect(): Promise<void> {
    const [cpu, mem, disks] = await Promise.all([
      si.currentLoad(),
      si.mem(),
      si.fsSize(),
    ]);

    const memoryPercent = mem.total > 0 ? (mem.active / mem.total) * 100 : 0;
    // Use the largest mounted filesystem as the headline disk metric.
    const primary = disks.reduce(
      (max, d) => (d.size > (max?.size ?? 0) ? d : max),
      disks[0] ?? null
    );
    const diskPercent = primary && primary.size > 0 ? primary.use : 0;

    const snapshot: MetricSnapshot = {
      timestamp: new Date(),
      cpuPercent: round(cpu.currentLoad),
      memoryPercent: round(memoryPercent),
      diskPercent: round(diskPercent),
      uptimeSeconds: Math.floor(process.uptime()),
      requestCount: this.requestCount,
    };

    this.lastSnapshot = snapshot;

    try {
      await this.db.insertMetric(snapshot);
    } catch (err) {
      logger.error('Failed to persist metric snapshot', { error: String(err) });
    }

    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch (err) {
        logger.error('Listener threw while handling snapshot', { error: String(err) });
      }
    }
  }
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
