import http from 'http';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { WebSocketServer, WebSocket } from 'ws';
import { config } from './config';
import { logger } from './utils/logger';
import { Database } from './services/database';
import { MetricsCollector } from './services/metricsCollector';
import { metricsRouter } from './routes/metrics';
import { healthRouter } from './routes/health';
import { WsMessage } from './types';

async function bootstrap(): Promise<void> {
  const db = new Database();
  await db.init();

  const collector = new MetricsCollector(db, config.collectionIntervalMs);

  const app = express();
  app.use(cors());
  app.use(express.json());

  // Count every API request so the dashboard has a meaningful HTTP-requests chart.
  app.use((req: Request, _res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api')) collector.incrementRequestCount();
    next();
  });

  app.use('/health', healthRouter(db));
  app.use('/api/metrics', metricsRouter(db, collector));

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    logger.error('Unhandled request error', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Internal server error' });
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (socket: WebSocket) => {
    logger.info('WebSocket client connected', { clients: wss.clients.size });

    const last = collector.getLastSnapshot();
    if (last !== null) {
      safeSend(socket, { type: 'metric', payload: last });
    }

    const unsubscribe = collector.subscribe((snapshot) => {
      safeSend(socket, { type: 'metric', payload: snapshot });
    });

    // Lightweight keepalive so idle proxies don't drop us.
    const pingTimer = setInterval(() => safeSend(socket, { type: 'ping' }), 30000);

    socket.on('close', () => {
      unsubscribe();
      clearInterval(pingTimer);
      logger.info('WebSocket client disconnected', { clients: wss.clients.size });
    });

    socket.on('error', (err) => {
      logger.warn('WebSocket client error', { error: err.message });
    });
  });

  collector.start();

  httpServer.listen(config.port, () => {
    logger.info('Backend listening', { port: config.port });
  });

  const shutdown = async (signal: string): Promise<void> => {
    logger.info('Shutdown signal received', { signal });
    collector.stop();
    wss.clients.forEach((client) => client.terminate());
    wss.close();
    httpServer.close(() => logger.info('HTTP server closed'));
    try {
      await db.close();
    } catch (err) {
      logger.error('Error closing database', { error: String(err) });
    }
    // Give in-flight responses a brief grace period before exiting.
    setTimeout(() => process.exit(0), 1000).unref();
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception', { error: err.message, stack: err.stack });
  });
  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled rejection', { reason: String(reason) });
  });
}

function safeSend(socket: WebSocket, message: WsMessage): void {
  if (socket.readyState !== WebSocket.OPEN) return;
  try {
    socket.send(JSON.stringify(message));
  } catch (err) {
    logger.warn('Failed to send WS message', { error: String(err) });
  }
}

bootstrap().catch((err) => {
  logger.error('Fatal startup error', { error: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});
