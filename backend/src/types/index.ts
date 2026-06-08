export interface MetricSnapshot {
  id?: number;
  timestamp: Date;
  cpuPercent: number;
  memoryPercent: number;
  diskPercent: number;
  uptimeSeconds: number;
  requestCount: number;
}

export interface HealthStatus {
  status: 'ok' | 'degraded' | 'down';
  uptime: number;
  database: 'connected' | 'disconnected';
  timestamp: string;
}

export interface AppConfig {
  port: number;
  db: {
    host: string;
    port: number;
    name: string;
    user: string;
    password: string;
    ssl: boolean;
  };
  collectionIntervalMs: number;
  historyLimit: number;
}

export type WsMessage =
  | { type: 'metric'; payload: MetricSnapshot }
  | { type: 'ping' }
  | { type: 'error'; message: string };
