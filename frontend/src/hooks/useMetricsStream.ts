import { useEffect, useRef, useState } from 'react';
import { ConnectionStatus, MetricSnapshot, WsMessage } from '../types';
import { fetchHistory, getWsUrl } from '../services/api';

const HISTORY_CAP = 60;
const RECONNECT_BASE_MS = 1000;
const RECONNECT_MAX_MS = 15000;
const STALE_AFTER_MS = 15000;

function normalize(snapshot: MetricSnapshot): MetricSnapshot {
  return {
    ...snapshot,
    timestamp: typeof snapshot.timestamp === 'string' ? snapshot.timestamp : new Date(snapshot.timestamp).toISOString(),
  };
}

export interface MetricsStreamState {
  status: ConnectionStatus;
  latest: MetricSnapshot | null;
  history: MetricSnapshot[];
  error: string | null;
}

export function useMetricsStream(): MetricsStreamState {
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [latest, setLatest] = useState<MetricSnapshot | null>(null);
  const [history, setHistory] = useState<MetricSnapshot[]>([]);
  const [error, setError] = useState<string | null>(null);

  const socketRef = useRef<WebSocket | null>(null);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const staleTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    const markStaleSoon = (): void => {
      if (staleTimerRef.current !== null) window.clearTimeout(staleTimerRef.current);
      staleTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) setStatus((current) => (current === 'live' ? 'stale' : current));
      }, STALE_AFTER_MS);
    };

    const connect = (): void => {
      try {
        const ws = new WebSocket(getWsUrl());
        socketRef.current = ws;

        ws.onopen = () => {
          if (!mountedRef.current) return;
          reconnectAttemptRef.current = 0;
          setStatus('live');
          setError(null);
          markStaleSoon();
        };

        ws.onmessage = (event) => {
          if (!mountedRef.current) return;
          try {
            const message = JSON.parse(event.data as string) as WsMessage;
            if (message.type === 'metric') {
              const snapshot = normalize(message.payload);
              setLatest(snapshot);
              setHistory((prev) => {
                const next = [...prev, snapshot];
                return next.length > HISTORY_CAP ? next.slice(next.length - HISTORY_CAP) : next;
              });
              setStatus('live');
              markStaleSoon();
            } else if (message.type === 'error') {
              setError(message.message);
            }
          } catch {
            // Ignore unparseable frames; ping payloads etc.
          }
        };

        ws.onerror = () => {
          if (!mountedRef.current) return;
          setError('WebSocket connection error');
        };

        ws.onclose = () => {
          if (!mountedRef.current) return;
          setStatus('down');
          scheduleReconnect();
        };
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
        scheduleReconnect();
      }
    };

    const scheduleReconnect = (): void => {
      const attempt = reconnectAttemptRef.current + 1;
      reconnectAttemptRef.current = attempt;
      const delay = Math.min(RECONNECT_BASE_MS * 2 ** (attempt - 1), RECONNECT_MAX_MS);
      reconnectTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) connect();
      }, delay);
    };

    // Seed with history so charts populate immediately on page load.
    fetchHistory(HISTORY_CAP)
      .then((rows) => {
        if (!mountedRef.current) return;
        const normalized = rows.map(normalize);
        setHistory(normalized);
        if (normalized.length > 0) setLatest(normalized[normalized.length - 1]);
      })
      .catch((err) => {
        if (mountedRef.current) setError(err instanceof Error ? err.message : String(err));
      });

    connect();

    return () => {
      mountedRef.current = false;
      if (reconnectTimerRef.current !== null) window.clearTimeout(reconnectTimerRef.current);
      if (staleTimerRef.current !== null) window.clearTimeout(staleTimerRef.current);
      if (socketRef.current !== null) {
        socketRef.current.onclose = null;
        socketRef.current.close();
      }
    };
  }, []);

  return { status, latest, history, error };
}
