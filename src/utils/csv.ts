import type { MoveStep, SearchResult } from '../types';

export function downloadSolutionCsv(
  moves: MoveStep[],
  numDisks: number,
  solution?: SearchResult | null,
  label = 'manual'
): void {
  if (moves.length === 0) return;

  const header = [
    'Step',
    'Disk',
    'Source Rod',
    'Destination Rod',
    'Move Description',
    'Resulting State',
  ];

  const rows = moves.map((m) => [
    String(m.step),
    `Disk ${m.disk}`,
    m.from,
    m.to,
    `"${m.description}"`,
    `"(${m.state.map((r) => `'${r}'`).join(', ')})"`,
  ]);

  const metaRows = solution
    ? [
        [],
        ['Algorithm', solution.algorithm_name],
        ['Disks', String(solution.num_disks)],
        ['Optimal Moves (2^n - 1)', String(solution.optimal_moves)],
        ['Total Moves', String(solution.total_moves)],
        ['Expanded States', String(solution.expanded_states)],
        ['Generated States', String(solution.generated_states)],
        ['Execution Time (ms)', String(solution.execution_time_ms)],
        ['Peak Frontier Size', String(solution.peak_frontier_size)],
      ]
    : [];

  const csvContent = [header, ...rows, ...metaRows].map((r) => r.join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = solution
    ? `hanoi_ai_${solution.algorithm}_${solution.num_disks}disks.csv`
    : `hanoi_ai_${label}_${numDisks}disks.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
