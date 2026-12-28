import {
  ArrowRight,
  Download,
  History,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { PageId, Rod, SearchResult } from '../../types';
import { downloadSolutionCsv } from '../../utils/csv';
import { HanoiStage } from '../HanoiStage';

interface HistoryPageProps {
  latestSolution: SearchResult | null;
  onNavigate: (page: PageId) => void;
}

function formatTuple(state: Rod[]): string {
  return `(${state.map((r) => `'${r}'`).join(', ')})`;
}

export function HistoryPage({ latestSolution, onNavigate }: HistoryPageProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // Reset step cursor cleanly when a different solution arrives
  useEffect(() => {
    setStepIndex(0);
    setIsPlaying(false);
  }, [latestSolution]);

  useEffect(() => {
    if (!isPlaying || !latestSolution || latestSolution.moves.length === 0) return;
    if (stepIndex >= latestSolution.moves.length) {
      setIsPlaying(false);
      return;
    }

    const timer = window.setTimeout(() => {
      setStepIndex((prev) => {
        const next = prev + 1;
        if (next >= latestSolution.moves.length) {
          setIsPlaying(false);
        }
        return next;
      });
    }, 620);

    return () => window.clearTimeout(timer);
  }, [isPlaying, stepIndex, latestSolution]);

  const currentState: Rod[] = useMemo(() => {
    if (!latestSolution) return [];
    if (stepIndex === 0) return latestSolution.initial_state;
    return latestSolution.moves[stepIndex - 1]?.state ?? latestSolution.initial_state;
  }, [latestSolution, stepIndex]);

  const activeDisk = useMemo(() => {
    if (!latestSolution || stepIndex === 0) return null;
    return latestSolution.moves[stepIndex - 1]?.disk ?? null;
  }, [latestSolution, stepIndex]);

  const activeMoveLabel = useMemo(() => {
    if (!latestSolution) return null;
    if (stepIndex === 0) {
      return `Initial State · 0 of ${latestSolution.moves.length} moves`;
    }
    const move = latestSolution.moves[stepIndex - 1];
    return move ? `Step ${move.step}: ${move.description}` : null;
  }, [latestSolution, stepIndex]);

  if (!latestSolution) {
    return (
      <div className="py-16 bg-slate-50 min-h-[calc(100vh-64px)]">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <History className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">No Solution History Recorded Yet</h1>
            <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
              Run BFS, DFS, or IDS on the Interactive Puzzle Solver page to inspect the complete
              step-by-step state sequence here. Your latest solution stays preserved across pages.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('solver')}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              <span>Go to Puzzle Solver</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="py-10 bg-slate-50 min-h-[calc(100vh-64px)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-6">
        {/* Header & Metadata */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Solution History &amp; Replay
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Preserved trace from the latest genuine Python AI search execution.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              downloadSolutionCsv(latestSolution.moves, latestSolution.num_disks, latestSolution)
            }
            disabled={latestSolution.moves.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download CSV Report</span>
          </button>
        </div>

        {/* Summary Metadata Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Selected Algorithm</div>
            <div className="mt-1 font-bold text-slate-900">{latestSolution.algorithm_name}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Number of Disks</div>
            <div className="mt-1 font-mono font-bold text-slate-900 tabular-nums">
              {latestSolution.num_disks} ({latestSolution.total_moves} moves · Optimal:{' '}
              {latestSolution.optimal_moves})
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Initial State</div>
            <div className="mt-1 font-mono text-sm font-semibold text-slate-900 truncate">
              {formatTuple(latestSolution.initial_state)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs text-slate-500">Goal State</div>
            <div className="mt-1 font-mono text-sm font-semibold text-emerald-700 truncate">
              {formatTuple(latestSolution.goal_state)}
            </div>
          </div>
        </div>

        {/* Interactive Replay Stage + Table */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between text-xs font-mono text-slate-600">
              <span className="tabular-nums font-semibold">
                Step {stepIndex} / {latestSolution.moves.length}
              </span>
              <span className="truncate max-w-[200px]">{formatTuple(currentState)}</span>
            </div>

            <HanoiStage
              state={currentState}
              numDisks={latestSolution.num_disks}
              activeDisk={activeDisk}
              activeMoveLabel={activeMoveLabel}
              compact
            />

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  if (stepIndex >= latestSolution.moves.length) setStepIndex(0);
                  setIsPlaying(true);
                }}
                disabled={latestSolution.moves.length === 0 || isPlaying}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-45 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Play</span>
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying(false)}
                disabled={!isPlaying}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
              >
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pause</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex((p) => Math.max(0, p - 1));
                }}
                disabled={stepIndex === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
              >
                <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex((p) => Math.min(latestSolution.moves.length, p + 1));
                }}
                disabled={stepIndex >= latestSolution.moves.length}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
              >
                <span>Next</span>
                <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex(0);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 ml-auto cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 mb-3">
              Complete Movement Sequence
            </h2>
            <div className="max-h-[460px] overflow-y-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Step #</th>
                    <th className="px-4 py-2.5">Disk #</th>
                    <th className="px-4 py-2.5">Source Rod</th>
                    <th className="px-4 py-2.5">Destination Rod</th>
                    <th className="px-4 py-2.5">Current Puzzle State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {latestSolution.moves.map((move, idx) => {
                    const active = idx + 1 === stepIndex;
                    return (
                      <tr
                        key={move.step}
                        onClick={() => {
                          setIsPlaying(false);
                          setStepIndex(idx + 1);
                        }}
                        className={`cursor-pointer transition-colors ${
                          active
                            ? 'bg-indigo-50 text-indigo-950 font-semibold'
                            : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <td className="px-4 py-2.5 font-mono tabular-nums">{move.step}</td>
                        <td className="px-4 py-2.5 font-mono tabular-nums">Disk {move.disk}</td>
                        <td className="px-4 py-2.5 font-mono">{move.from}</td>
                        <td className="px-4 py-2.5 font-mono">{move.to}</td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-600">
                          {formatTuple(move.state)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
