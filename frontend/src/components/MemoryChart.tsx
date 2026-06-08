import React from 'react';
import { BaseLineChart } from './charts/BaseLineChart';
import { MetricSnapshot } from '../types';

interface MemoryChartProps {
  data: MetricSnapshot[];
}

export const MemoryChart: React.FC<MemoryChartProps> = ({ data }) => (
  <div className="chart-card">
    <h3>Memory Over Time</h3>
    <p className="chart-sub">Active memory as percentage of total</p>
    <BaseLineChart data={data} dataKey="memoryPercent" color="#4ade80" />
  </div>
);
