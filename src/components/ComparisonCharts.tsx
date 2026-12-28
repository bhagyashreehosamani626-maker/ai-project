import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  Title,
  Tooltip,
} from 'chart.js';
import { useEffect, useRef } from 'react';
import type { SearchResult } from '../types';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Title, Tooltip, Legend);

interface ComparisonChartsProps {
  results: SearchResult[];
  optimalMoves: number;
}

function SingleBarChart({
  title,
  labels,
  values,
  unitLabel,
  colors,
}: {
  title: string;
  labels: string[];
  values: number[];
  unitLabel: string;
  colors: string[];
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: unitLabel,
            data: values,
            backgroundColor: colors,
            borderRadius: 6,
            maxBarThickness: 56,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          title: {
            display: true,
            text: title,
            color: '#0f172a',
            font: { size: 14, weight: 'bold', family: 'Plus Jakarta Sans, sans-serif' },
            padding: { bottom: 14 },
          },
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: '#f1f5f9' },
            ticks: { color: '#475569' },
          },
          x: {
            grid: { display: false },
            ticks: { color: '#0f172a', font: { weight: 600 } },
          },
        },
      },
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [title, labels, values, unitLabel, colors]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="h-64">
        <canvas ref={canvasRef} />
      </div>
    </div>
  );
}

export function ComparisonCharts({ results, optimalMoves }: ComparisonChartsProps) {
  const labels = results.map((r) => r.algorithm);
  const palette = ['#2563eb', '#7c3aed', '#0f172a'];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <SingleBarChart
        title="1. Execution Time Comparison (ms)"
        labels={labels}
        values={results.map((r) => r.execution_time_ms)}
        unitLabel="Time (ms)"
        colors={palette}
      />
      <SingleBarChart
        title="2. Explored (Expanded) States Comparison"
        labels={labels}
        values={results.map((r) => r.expanded_states)}
        unitLabel="Expanded States"
        colors={palette}
      />
      <SingleBarChart
        title="3. Generated States Comparison"
        labels={labels}
        values={results.map((r) => r.generated_states)}
        unitLabel="Generated States"
        colors={palette}
      />
      <SingleBarChart
        title={`4. Solution Moves Comparison (Optimal: ${optimalMoves})`}
        labels={labels}
        values={results.map((r) => r.total_moves)}
        unitLabel="Total Moves"
        colors={palette}
      />
    </div>
  );
}
