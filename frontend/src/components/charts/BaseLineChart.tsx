import React from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { MetricSnapshot } from '../../types';

interface BaseLineChartProps {
  data: MetricSnapshot[];
  dataKey: keyof MetricSnapshot;
  color: string;
  yDomain?: [number | 'auto', number | 'auto'];
  yUnit?: string;
}

function formatTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return date.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export const BaseLineChart: React.FC<BaseLineChartProps> = ({
  data,
  dataKey,
  color,
  yDomain = [0, 100],
  yUnit = '%',
}) => {
  const chartData = data.map((d) => ({
    ...d,
    timeLabel: formatTime(d.timestamp),
  }));

  return (
    <div className="chart-frame">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
          <CartesianGrid stroke="#232a4d" strokeDasharray="3 3" />
          <XAxis
            dataKey="timeLabel"
            stroke="#6b75a0"
            tick={{ fontSize: 11 }}
            minTickGap={32}
          />
          <YAxis
            domain={yDomain}
            stroke="#6b75a0"
            tick={{ fontSize: 11 }}
            tickFormatter={(v: number) => `${v}${yUnit}`}
            width={56}
          />
          <Tooltip
            contentStyle={{
              background: '#121833',
              border: '1px solid #232a4d',
              borderRadius: 8,
              color: '#e6ebff',
              fontSize: 12,
            }}
            labelStyle={{ color: '#a7b0d3' }}
            formatter={(value: number) => [`${value.toFixed(2)}${yUnit}`, '']}
          />
          <Line
            type="monotone"
            dataKey={dataKey as string}
            stroke={color}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};
