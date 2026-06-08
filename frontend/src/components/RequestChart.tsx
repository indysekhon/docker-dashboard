import React from 'react';
import { BaseLineChart } from './charts/BaseLineChart';
import { MetricSnapshot } from '../types';

interface RequestChartProps {
  data: MetricSnapshot[];
}

export const RequestChart: React.FC<RequestChartProps> = ({ data }) => {
  // Display per-interval delta so the line reflects activity, not a monotonic counter.
  const deltas: MetricSnapshot[] = data.map((point, index) => {
    if (index === 0) return { ...point, requestCount: 0 };
    const prev = data[index - 1].requestCount;
    const delta = Math.max(0, point.requestCount - prev);
    return { ...point, requestCount: delta };
  });

  return (
    <div className="chart-card">
      <h3>HTTP Requests Over Time</h3>
      <p className="chart-sub">New requests per collection interval</p>
      <BaseLineChart
        data={deltas}
        dataKey="requestCount"
        color="#f472b6"
        yDomain={[0, 'auto']}
        yUnit=""
      />
    </div>
  );
};
