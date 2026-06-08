import { Router, Request, Response, NextFunction } from 'express';
import { Database } from '../services/database';
import { MetricsCollector } from '../services/metricsCollector';
import { config } from '../config';

export function metricsRouter(db: Database, collector: MetricsCollector): Router {
  const router = Router();

  router.get('/current', async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const live = collector.getLastSnapshot();
      if (live !== null) {
        res.json(live);
        return;
      }
      const persisted = await db.getLatest();
      if (persisted === null) {
        res.status(404).json({ error: 'No metrics collected yet' });
        return;
      }
      res.json(persisted);
    } catch (err) {
      next(err);
    }
  });

  router.get('/history', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawLimit = req.query.limit;
      let limit = config.historyLimit;
      if (typeof rawLimit === 'string' && rawLimit.length > 0) {
        const parsed = parseInt(rawLimit, 10);
        if (!Number.isNaN(parsed) && parsed > 0 && parsed <= 1000) {
          limit = parsed;
        }
      }
      const history = await db.getHistory(limit);
      res.json(history);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
