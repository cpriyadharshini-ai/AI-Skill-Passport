import React, { useEffect, useRef } from 'react';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);
export const PALETTE = ['#2563eb', '#16a34a', '#f59e0b', '#dc2626', '#7c3aed', '#0891b2', '#db2777', '#65a30d'];

export default function ChartCanvas({ type, labels, datasets, options, height = 240 }) {
  const ref = useRef(null);
  useEffect(() => {
    const chart = new Chart(ref.current, { type, data: { labels, datasets }, options: { responsive: true, maintainAspectRatio: false, ...(options || {}) } });
    return () => chart.destroy();
  }, [type, JSON.stringify(labels), JSON.stringify(datasets), JSON.stringify(options)]); // eslint-disable-line
  return <div style={{ height }}><canvas ref={ref} /></div>;
}
