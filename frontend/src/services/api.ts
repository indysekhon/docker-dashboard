import { MetricSnapshot } from '../types';

const API_BASE = process.env.REACT_APP_API_URL ?? 'http://localhost:3001';

export function getApiBase(): string {
  return API_BASE;
}

export function getWsUrl(): string {
  // Derive ws(s) URL from the API base so users only need to set one env var.
  const url = new URL(API_BASE);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname = '/ws';
  return url.toString();
}

async function request<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status} ${response.statusText}`);
  }
  return (await response.json()) as T;
}

export async function fetchCurrent(): Promise<MetricSnapshot> {
  return request<MetricSnapshot>('/api/metrics/current');
}

export async function fetchHistory(limit = 60): Promise<MetricSnapshot[]> {
  return request<MetricSnapshot[]>(`/api/metrics/history?limit=${limit}`);
}
