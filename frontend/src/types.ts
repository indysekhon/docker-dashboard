export interface MetricSnapshot {
  id?: number;
  timestamp: string | Date;
  cpuPercent: number;
  memoryPercent: number;
  diskPercent: number;
  uptimeSeconds: number;
  requestCount: number;
}

export type ConnectionStatus = 'connecting' | 'live' | 'stale' | 'down';

export type WsMessage =
  | { type: 'metric'; payload: MetricSnapshot }
  | { type: 'ping' }
  | { type: 'error'; message: string };
