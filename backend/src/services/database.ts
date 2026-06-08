import { Pool, PoolClient, QueryResult } from 'pg';
import { config } from '../config';
import { logger } from '../utils/logger';
import { MetricSnapshot } from '../types';

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS metrics (
  id BIGSERIAL PRIMARY KEY,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cpu_percent NUMERIC(5,2) NOT NULL,
  memory_percent NUMERIC(5,2) NOT NULL,
  disk_percent NUMERIC(5,2) NOT NULL,
  uptime_seconds BIGINT NOT NULL,
  request_count BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_metrics_timestamp ON metrics (timestamp DESC);
`;

interface MetricRow {
  id: string;
  timestamp: Date;
  cpu_percent: string;
  memory_percent: string;
  disk_percent: string;
  uptime_seconds: string;
  request_count: string;
}

function rowToSnapshot(row: MetricRow): MetricSnapshot {
  return {
    id: Number(row.id),
    timestamp: row.timestamp,
    cpuPercent: parseFloat(row.cpu_percent),
    memoryPercent: parseFloat(row.memory_percent),
    diskPercent: parseFloat(row.disk_percent),
    uptimeSeconds: Number(row.uptime_seconds),
    requestCount: Number(row.request_count),
  };
}

export class Database {
  private pool: Pool;
  private connected = false;

  constructor() {
    this.pool = new Pool({
      host: config.db.host,
      port: config.db.port,
      database: config.db.name,
      user: config.db.user,
      password: config.db.password,
      // RDS uses an AWS-managed cert chain; rejectUnauthorized:false avoids bundling the CA.
      // For production, ship the RDS CA bundle and set rejectUnauthorized: true.
      ssl: config.db.ssl ? { rejectUnauthorized: false } : false,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

    this.pool.on('error', (err: Error) => {
      logger.error('Unexpected database pool error', { error: err.message });
      this.connected = false;
    });
  }

  async init(): Promise<void> {
    // Retry connecting — Postgres may not be ready yet on first boot in compose/k8s.
    const maxAttempts = 10;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const client: PoolClient = await this.pool.connect();
        try {
          await client.query(SCHEMA_SQL);
        } finally {
          client.release();
        }
        this.connected = true;
        logger.info('Database connected and schema ensured', { attempt });
        return;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        logger.warn('Database init attempt failed', { attempt, message });
        if (attempt === maxAttempts) throw err;
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
  }

  isConnected(): boolean {
    return this.connected;
  }

  async insertMetric(snapshot: MetricSnapshot): Promise<void> {
    const sql = `
      INSERT INTO metrics (timestamp, cpu_percent, memory_percent, disk_percent, uptime_seconds, request_count)
      VALUES ($1, $2, $3, $4, $5, $6)
    `;
    await this.pool.query(sql, [
      snapshot.timestamp,
      snapshot.cpuPercent,
      snapshot.memoryPercent,
      snapshot.diskPercent,
      snapshot.uptimeSeconds,
      snapshot.requestCount,
    ]);
  }

  async getLatest(): Promise<MetricSnapshot | null> {
    const result: QueryResult<MetricRow> = await this.pool.query(
      `SELECT id, timestamp, cpu_percent, memory_percent, disk_percent, uptime_seconds, request_count
       FROM metrics ORDER BY timestamp DESC LIMIT 1`
    );
    if (result.rowCount === 0) return null;
    return rowToSnapshot(result.rows[0]);
  }

  async getHistory(limit: number): Promise<MetricSnapshot[]> {
    const result: QueryResult<MetricRow> = await this.pool.query(
      `SELECT id, timestamp, cpu_percent, memory_percent, disk_percent, uptime_seconds, request_count
       FROM metrics ORDER BY timestamp DESC LIMIT $1`,
      [limit]
    );
    // Return chronological order (oldest first) for charts.
    return result.rows.map(rowToSnapshot).reverse();
  }

  async ping(): Promise<boolean> {
    try {
      await this.pool.query('SELECT 1');
      this.connected = true;
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      logger.warn('Database ping failed', { message });
      this.connected = false;
      return false;
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
    this.connected = false;
    logger.info('Database pool closed');
  }
}
