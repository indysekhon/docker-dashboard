import { Router, Request, Response } from 'express';
import { Database } from '../services/database';
import { HealthStatus } from '../types';

export function healthRouter(db: Database): Router {
  const router = Router();

  router.get('/', async (_req: Request, res: Response) => {
    const dbAlive = await db.ping();
    const status: HealthStatus = {
      status: dbAlive ? 'ok' : 'degraded',
      uptime: Math.floor(process.uptime()),
      database: dbAlive ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    };
    res.status(dbAlive ? 200 : 503).json(status);
  });

  // Kubernetes liveness — process is up.
  router.get('/live', (_req: Request, res: Response) => {
    res.json({ status: 'alive', timestamp: new Date().toISOString() });
  });

  // Kubernetes readiness — DB is reachable.
  router.get('/ready', async (_req: Request, res: Response) => {
    const dbAlive = await db.ping();
    res.status(dbAlive ? 200 : 503).json({
      status: dbAlive ? 'ready' : 'not-ready',
      database: dbAlive ? 'connected' : 'disconnected',
    });
  });

  return router;
}
