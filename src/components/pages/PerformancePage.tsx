import {
  Activity,
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  Layers,
  Loader2,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { CompareResponse } from '../../types';
import { ComparisonCharts } from '../ComparisonCharts';

interface PerformancePageProps {
  numDisks: number;
  onNumDisksChange: (disks: number) => void;
  maxStates: number;
}

export function PerformancePage({
  numDisks,
  onNumDisksChange,
  maxStates,
}: PerformancePageProps) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [comparison, setComparison] = useState<CompareResponse | null>(null);

  async function runComparison(disks: number, limit: number) {
    setLoading(true);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ num_disks: disks, max_states: limit }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Comparison failed.');
      }
      setComparison(data as CompareResponse);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to compare algorithms.');
    } finally {
      setLoading(false);
    }
  }

  // Run initial real comparison once for default disks (3)
  useEffect(() => {
    void runComparison(numDisks <= 4 ? numDisks : 3, maxStates);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fastest = comparison?.results
    .filter((r) => r.solution_found)
    .sort((a, b) => a.execution_time_ms - b.execution_time_ms)[0];

  const fewestExpanded = comparison?.results
    .filter((r) => r.solution_found)
    .sort((a, b) => a.expanded_states - b.expanded_states)[0];

  const fewestGenerated = comparison?.results
    .filter((r) => r.solution_found)
    .sort((a, b) => a.generated_states - b.generated_states)[0];

  const lowestPeak = comparison?.results
    .filter((r) => r.solution_found)
    .sort((a, b) => a.peak_frontier_size - b.peak_frontier_size)[0];

  return (
    <div className="py-10 bg-slate-50 min-h-[calc(100vh-64px)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-8">
        {/* Header + Controls */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Performance Analytics Dashboard
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-slate-600 max-w-2xl">
              Real-time Python benchmark executing BFS, DFS, and IDS on the identical initial and
              goal states.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
              <label htmlFor="perf-disks" className="text-xs font-semibold text-slate-600">
                Disks:
              </label>
              <select
                id="perf-disks"
                value={numDisks}
                onChange={(e) => onNumDisksChange(Number(e.target.value))}
                className="font-mono text-sm font-semibold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Disk' : 'Disks'}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => runComparison(numDisks, maxStates)}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Running Comparison...</span>
                </>
              ) : (
                <>
                  <BarChart3 className="h-4 w-4" aria-hidden="true" />
                  <span>Compare All ({numDisks} Disks)</span>
                </>
              )}
            </button>
          </div>
        </div>

        {numDisks >= 5 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-900">
            At {numDisks} disks, optimal depth is {(Math.pow(2, numDisks) - 1).toLocaleString()}{' '}
            moves. Tree-based IDS without a transposition table may hit the state expansion cap (
            {maxStates.toLocaleString()} states) while BFS and DFS continue within graph bounds.
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <AlertCircle className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {comparison && (
          <>
            {/* Five Performance Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <motion.div
                key={`time-${comparison.num_disks}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                  <span>Fastest Execution</span>
                  <Clock className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                </div>
                <div className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                  {fastest ? `${fastest.execution_time_ms} ms` : '—'}
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  {fastest ? fastest.algorithm : 'No run completed'}
                </div>
              </motion.div>

              <motion.div
                key={`moves-${comparison.num_disks}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.04 }}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                  <span>Total Optimal Moves</span>
                  <Layers className="h-4 w-4 text-blue-600" aria-hidden="true" />
                </div>
                <div className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                  {comparison.optimal_moves.toLocaleString()}
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  Formula: 2^{comparison.num_disks} - 1
                </div>
              </motion.div>

              <motion.div
                key={`exp-${comparison.num_disks}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08 }}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                  <span>Min Explored States</span>
                  <Cpu className="h-4 w-4 text-violet-600" aria-hidden="true" />
                </div>
                <div className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                  {fewestExpanded ? fewestExpanded.expanded_states.toLocaleString() : '—'}
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  {fewestExpanded ? fewestExpanded.algorithm : '—'}
                </div>
              </motion.div>

              <motion.div
                key={`gen-${comparison.num_disks}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12 }}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                  <span>Min Generated States</span>
                  <Activity className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                </div>
                <div className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                  {fewestGenerated ? fewestGenerated.generated_states.toLocaleString() : '—'}
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  {fewestGenerated ? fewestGenerated.algorithm : '—'}
                </div>
              </motion.div>

              <motion.div
                key={`peak-${comparison.num_disks}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.16 }}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                  <span>Lowest Peak Frontier</span>
                  <Database className="h-4 w-4 text-slate-700" aria-hidden="true" />
                </div>
                <div className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                  {lowestPeak ? lowestPeak.peak_frontier_size.toLocaleString() : '—'}
                </div>
                <div className="text-xs text-slate-600 mt-1">
                  {lowestPeak ? lowestPeak.algorithm : '—'}
                </div>
              </motion.div>
            </div>

            {/* 4 Chart.js Charts */}
            <ComparisonCharts
              results={comparison.results}
              optimalMoves={comparison.optimal_moves}
            />

            {/* Comparison Table */}
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="border-b border-slate-200 bg-slate-50 px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm font-mono text-slate-700">
                <span>
                  Fair Comparison: <strong>{comparison.num_disks} Disks</strong> · Optimal Moves:{' '}
                  <strong>{comparison.optimal_moves}</strong>
                </span>
                <span>
                  Initial: ({comparison.initial_state.map((r) => `'${r}'`).join(', ')}) → Goal: (
                  {comparison.goal_state.map((r) => `'${r}'`).join(', ')})
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-5 py-3">Algorithm</th>
                      <th className="px-5 py-3">Solution Status</th>
                      <th className="px-5 py-3">Total Moves</th>
                      <th className="px-5 py-3">Execution Time</th>
                      <th className="px-5 py-3">Expanded States</th>
                      <th className="px-5 py-3">Generated States</th>
                      <th className="px-5 py-3">Memory Metric</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {comparison.results.map((item) => (
                      <tr key={item.algorithm} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {item.algorithm_name}
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                            {item.solution_found ? (
                              <CheckCircle2
                                className={`h-4 w-4 ${
                                  item.optimal ? 'text-emerald-600' : 'text-blue-600'
                                }`}
                                aria-hidden="true"
                              />
                            ) : (
                              <AlertCircle
                                className="h-4 w-4 text-amber-600"
                                aria-hidden="true"
                              />
                            )}
                            <span className="text-slate-800">{item.status_message}</span>
                          </span>
                        </td>
                        <td className="px-5 py-3.5 font-mono tabular-nums text-slate-900">
                          {item.solution_found ? item.total_moves : '—'}
                        </td>
                        <td className="px-5 py-3.5 font-mono tabular-nums text-slate-700">
                          {item.execution_time_ms} ms
                        </td>
                        <td className="px-5 py-3.5 font-mono tabular-nums text-slate-700">
                          {item.expanded_states.toLocaleString()}
                        </td>
                        <td className="px-5 py-3.5 font-mono tabular-nums text-slate-700">
                          {item.generated_states.toLocaleString()}
                        </td>
                        <td className="px-5 py-3.5 font-mono tabular-nums text-slate-700">
                          {item.algorithm === 'IDS'
                            ? `Depth ${item.max_depth_reached} (stack)`
                            : `Frontier ${item.peak_frontier_size.toLocaleString()}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Optimality & Complexity Analysis */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-700 leading-relaxed">
              <div>
                <h3 className="font-semibold text-slate-900 mb-1.5">BFS Optimality</h3>
                <p>
                  BFS explores level by level and guarantees the shortest solution (
                  <span className="font-mono">2^n - 1</span> moves) for unit-cost moves, but buffers
                  exponential frontier states in memory.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 mb-1.5">DFS Non-Optimality</h3>
                <p>
                  DFS follows a single branch deeply according to successor order and does not
                  guarantee a shortest path, often taking longer detours before reaching the goal.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 mb-1.5">IDS Space-Time Trade-off</h3>
                <p>
                  IDS guarantees optimal solutions for equal-cost moves like BFS while maintaining
                  linear recursion stack memory <span className="font-mono">O(bd)</span> by
                  re-exploring shallow depths.
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
