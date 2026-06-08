import React from 'react';
import { BaseLineChart } from './charts/BaseLineChart';
import { MetricSnapshot } from '../types';

interface DiskChartProps {
  data: MetricSnapshot[];
}

export const DiskChart: React.FC<DiskChartProps> = ({ data }) => (
  <div className="chart-card">
    <h3>Disk Over Time</h3>
    <p className="chart-sub">Primary filesystem usage</p>
    <BaseLineChart data={data} dataKey="diskPercent" color="#facc15" />
  </div>
);
