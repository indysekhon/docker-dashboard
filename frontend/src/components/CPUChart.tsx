import React from 'react';
import { BaseLineChart } from './charts/BaseLineChart';
import { MetricSnapshot } from '../types';

interface CPUChartProps {
  data: MetricSnapshot[];
}

export const CPUChart: React.FC<CPUChartProps> = ({ data }) => (
  <div className="chart-card">
    <h3>CPU Over Time</h3>
    <p className="chart-sub">Current CPU load across all cores</p>
    <BaseLineChart data={data} dataKey="cpuPercent" color="#6ea8ff" />
  </div>
);
