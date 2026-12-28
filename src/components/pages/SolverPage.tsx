import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import type { AlgorithmId, MoveStep, PageId, Rod, SearchResult } from '../../types';
import { downloadSolutionCsv } from '../../utils/csv';
import { HanoiStage } from '../HanoiStage';

interface SolverPageProps {
  numDisks: number;
  onNumDisksChange: (disks: number) => void;
  maxStates: number;
  onMaxStatesChange: (limit: number) => void;
  latestSolution: SearchResult | null;
  onSolutionGenerated: (solution: SearchResult | null) => void;
  onNavigate: (page: PageId) => void;
}

const ALGORITHMS: { id: AlgorithmId; label: string; subtitle: string }[] = [
  { id: 'BFS', label: 'Breadth-First Search (BFS)', subtitle: 'FIFO queue · Guaranteed shortest path' },
  { id: 'DFS', label: 'Depth-First Search (DFS)', subtitle: 'LIFO stack · Deep branch exploration' },
  { id: 'IDS', label: 'Iterative Deepening Search (IDS)', subtitle: 'Depth-limited DFS · Optimal & low memory' },
];

const STATE_LIMIT_OPTIONS = [25000, 100000, 250000, 500000];

function formatTuple(state: Rod[]): string {
  return `(${state.map((r) => `'${r}'`).join(', ')})`;
}

function getTopDiskIndex(state: Rod[], rod: Rod): number | null {
  for (let i = 0; i < state.length; i++) {
    if (state[i] === rod) return i;
  }
  return null;
}

export function SolverPage({
  numDisks,
  onNumDisksChange,
  maxStates,
  onMaxStatesChange,
  latestSolution,
  onSolutionGenerated,
  onNavigate,
}: SolverPageProps) {
  const [selectedAlgorithm, setSelectedAlgorithm] = useState<AlgorithmId>(
    latestSolution?.algorithm ?? 'BFS'
  );
  const [mode, setMode] = useState<'ai' | 'manual'>('ai');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // Manual play state
  const [manualState, setManualState] = useState<Rod[]>(() => Array(numDisks).fill('A'));
  const [selectedRod, setSelectedRod] = useState<Rod | null>(null);
  const [manualMoves, setManualMoves] = useState<MoveStep[]>([]);
  const [manualFeedback, setManualFeedback] = useState<{
    type: 'info' | 'error' | 'success';
    text: string;
  } | null>(null);

  const initialTuple = useMemo<Rod[]>(() => Array(numDisks).fill('A'), [numDisks]);
  const goalTuple = useMemo<Rod[]>(() => Array(numDisks).fill('C'), [numDisks]);
  const optimalFormulaValue = Math.pow(2, numDisks) - 1;
  const stateSpaceCount = Math.pow(3, numDisks);

  // Keep local manual board synced if disk count changes
  useEffect(() => {
    setIsPlaying(false);
    setStepIndex(0);
    setErrorMsg(null);
    setSuccessNotice(null);
    setManualState(Array(numDisks).fill('A'));
    setSelectedRod(null);
    setManualMoves([]);
    setManualFeedback(null);
  }, [numDisks]);

  // If latestSolution belongs to a different disk count than selector, only show moves when matching
  const activeSolution =
    latestSolution && latestSolution.num_disks === numDisks ? latestSolution : null;

  useEffect(() => {
    if (!isPlaying || !activeSolution || activeSolution.moves.length === 0) return;
    if (stepIndex >= activeSolution.moves.length) {
      setIsPlaying(false);
      return;
    }

    const intervalMs = Math.max(110, Math.round(700 / speed));
    const timer = window.setTimeout(() => {
      setStepIndex((prev) => {
        const next = prev + 1;
        if (next >= activeSolution.moves.length) {
          setIsPlaying(false);
        }
        return next;
      });
    }, intervalMs);

    return () => window.clearTimeout(timer);
  }, [isPlaying, stepIndex, activeSolution, speed]);

  async function handleSolve() {
    setIsPlaying(false);
    setMode('ai');
    setLoading(true);
    setErrorMsg(null);
    setSuccessNotice(null);

    try {
      const response = await fetch('/api/solve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          num_disks: numDisks,
          algorithm: selectedAlgorithm,
          max_states: maxStates,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to solve Tower of Hanoi.');
      }

      const result = data as SearchResult;
      onSolutionGenerated(result);
      setStepIndex(0);

      if (!result.solution_found) {
        setErrorMsg(
          `${result.status_message}. Increase the search state limit or lower the disk count for exhaustive tree search.`
        );
      } else {
        setSuccessNotice(
          `${result.algorithm} completed in ${result.execution_time_ms} ms with ${result.total_moves} moves.`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unexpected server error.');
    } finally {
      setLoading(false);
    }
  }

  function performReset() {
    setIsPlaying(false);
    setStepIndex(0);
    onSolutionGenerated(null);
    setErrorMsg(null);
    setSuccessNotice(null);
    setManualState(Array(numDisks).fill('A'));
    setSelectedRod(null);
    setManualMoves([]);
    setManualFeedback(null);
    setConfirmResetOpen(false);
  }

  function requestReset() {
    const hasActiveProgress =
      stepIndex > 0 ||
      isPlaying ||
      activeSolution !== null ||
      manualMoves.length > 0;
    if (hasActiveProgress) {
      setConfirmResetOpen(true);
    } else {
      performReset();
    }
  }

  function handleManualRodClick(rod: Rod) {
    if (mode !== 'manual') return;

    if (!selectedRod) {
      const topIdx = getTopDiskIndex(manualState, rod);
      if (topIdx === null) {
        setManualFeedback({ type: 'error', text: `Rod ${rod} is empty. Select a rod with disks.` });
        return;
      }
      setSelectedRod(rod);
      setManualFeedback({
        type: 'info',
        text: `Selected Disk ${topIdx + 1} on Rod ${rod}. Choose a destination rod.`,
      });
      return;
    }

    if (selectedRod === rod) {
      setSelectedRod(null);
      setManualFeedback({ type: 'info', text: 'Rod selection cleared.' });
      return;
    }

    const srcIdx = getTopDiskIndex(manualState, selectedRod);
    const dstIdx = getTopDiskIndex(manualState, rod);
    if (srcIdx === null) {
      setSelectedRod(null);
      return;
    }

    if (dstIdx !== null && srcIdx > dstIdx) {
      setManualFeedback({
        type: 'error',
        text: `Rule violation: Disk ${srcIdx + 1} cannot be placed on smaller Disk ${dstIdx + 1}.`,
      });
      setSelectedRod(null);
      return;
    }

    const nextState = [...manualState] as Rod[];
    nextState[srcIdx] = rod;
    const stepNumber = manualMoves.length + 1;
    const moveRecord: MoveStep = {
      step: stepNumber,
      disk: srcIdx + 1,
      from: selectedRod,
      to: rod,
      description: `Move Disk ${srcIdx + 1} from ${selectedRod} to ${rod}`,
      state: nextState,
    };

    setManualState(nextState);
    setManualMoves((prev) => [...prev, moveRecord]);
    setSelectedRod(null);

    if (nextState.every((r) => r === 'C')) {
      setManualFeedback({
        type: 'success',
        text: `Goal reached in ${stepNumber} moves (Optimal: ${optimalFormulaValue}).`,
      });
    } else {
      setManualFeedback({ type: 'info', text: moveRecord.description });
    }
  }

  const displayedState: Rod[] = useMemo(() => {
    if (mode === 'manual') return manualState;
    if (!activeSolution || stepIndex === 0) return initialTuple;
    return activeSolution.moves[stepIndex - 1]?.state ?? initialTuple;
  }, [mode, manualState, activeSolution, stepIndex, initialTuple]);

  const activeDisk = useMemo(() => {
    if (mode === 'manual') {
      return selectedRod ? (getTopDiskIndex(manualState, selectedRod) ?? -1) + 1 || null : null;
    }
    if (!activeSolution || stepIndex === 0) return null;
    return activeSolution.moves[stepIndex - 1]?.disk ?? null;
  }, [mode, selectedRod, manualState, activeSolution, stepIndex]);

  const activeMoveLabel = useMemo(() => {
    if (mode === 'manual') return null;
    if (!activeSolution) return 'Configure disks & algorithm, then click Start Solving';
    if (stepIndex === 0) return `Initial State · 0 of ${activeSolution.moves.length} moves`;
    const move = activeSolution.moves[stepIndex - 1];
    return move ? `Step ${move.step}: ${move.description}` : null;
  }, [mode, activeSolution, stepIndex]);

  const activeTableMoves = mode === 'manual' ? manualMoves : activeSolution?.moves ?? [];
  const totalDisplayedMoves = mode === 'manual' ? manualMoves.length : activeSolution?.moves.length ?? 0;

  return (
    <div className="py-8 sm:py-10 bg-slate-50 min-h-[calc(100vh-64px)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Page Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Interactive Puzzle Solver
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Run Python BFS, DFS, or IDS agents (1–10 disks) or move disks manually with rule
              enforcement.
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 self-start">
            <button
              type="button"
              onClick={() => {
                setMode('ai');
                setSelectedRod(null);
              }}
              className={`rounded-md px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'ai' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              AI Solver Mode
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setMode('manual');
                setSelectedRod(null);
              }}
              className={`rounded-md px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'manual'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Manual Play Mode
            </button>
          </div>
        </div>

        {/* Two-Zone Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Configuration Panel */}
          <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 mb-4">
              Puzzle Configuration
            </h2>

            <div className="mb-5">
              <div className="flex items-center justify-between text-sm font-medium text-slate-700 mb-2">
                <label htmlFor="solver-disk-slider">Number of Disks (1–10)</label>
                <span className="font-mono font-semibold text-indigo-700 tabular-nums">
                  {numDisks} {numDisks === 1 ? 'Disk' : 'Disks'}
                </span>
              </div>
              <input
                id="solver-disk-slider"
                type="range"
                min={1}
                max={10}
                step={1}
                value={numDisks}
                onChange={(e) => onNumDisksChange(Number(e.target.value))}
                className="w-full accent-indigo-600 cursor-pointer"
              />
              <div className="mt-2 grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onNumDisksChange(n)}
                    className={`rounded-md border py-1 font-mono text-xs font-semibold transition-colors tabular-nums cursor-pointer ${
                      numDisks === n
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <p className="mt-2.5 text-xs text-slate-500 font-mono tabular-nums">
                Optimal (2^{numDisks} - 1): {optimalFormulaValue.toLocaleString()} · State Space: 3^
                {numDisks} = {stateSpaceCount.toLocaleString()}
              </p>
              {numDisks >= 6 && (
                <p className="mt-1.5 text-xs text-amber-700">
                  Note: For {numDisks} disks, BFS and IDS may reach the search state limit because
                  uninformed search spaces expand exponentially.
                </p>
              )}
            </div>

            {mode === 'ai' && (
              <>
                <div className="mb-5">
                  <span className="block text-sm font-medium text-slate-700 mb-2">
                    Select Search Algorithm
                  </span>
                  <div className="space-y-2">
                    {ALGORITHMS.map((algo) => {
                      const active = selectedAlgorithm === algo.id;
                      return (
                        <motion.button
                          key={algo.id}
                          type="button"
                          whileTap={{ scale: 0.99 }}
                          onClick={() => setSelectedAlgorithm(algo.id)}
                          className={`w-full rounded-lg border p-3 text-left transition-all cursor-pointer ${
                            active
                              ? 'border-indigo-600 bg-indigo-50/80 shadow-xs'
                              : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <div className="text-sm font-semibold text-slate-900">{algo.label}</div>
                          <div className="text-xs text-slate-600 mt-0.5">{algo.subtitle}</div>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>

                <div className="mb-5">
                  <label
                    htmlFor="solver-limit-select"
                    className="block text-sm font-medium text-slate-700 mb-1.5"
                  >
                    Search State Limit
                  </label>
                  <select
                    id="solver-limit-select"
                    value={maxStates}
                    onChange={(e) => onMaxStatesChange(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none"
                  >
                    {STATE_LIMIT_OPTIONS.map((limit) => (
                      <option key={limit} value={limit}>
                        {limit.toLocaleString()} states
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div className="flex flex-col gap-2.5">
              {mode === 'ai' && (
                <button
                  type="button"
                  onClick={handleSolve}
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Searching State Space...</span>
                    </>
                  ) : (
                    <span>Start Solving ({selectedAlgorithm})</span>
                  )}
                </button>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={requestReset}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadSolutionCsv(
                      activeTableMoves,
                      numDisks,
                      mode === 'ai' ? activeSolution : null
                    )
                  }
                  disabled={activeTableMoves.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Download CSV</span>
                </button>
              </div>
            </div>

            {successNotice && !errorMsg && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" aria-hidden="true" />
                <span>{successNotice}</span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            {mode === 'manual' && manualFeedback && (
              <div
                role="status"
                className={`mt-4 flex items-start gap-2 rounded-lg border p-3 text-xs ${
                  manualFeedback.type === 'error'
                    ? 'border-red-200 bg-red-50 text-red-800'
                    : manualFeedback.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-blue-200 bg-blue-50 text-blue-900'
                }`}
              >
                {manualFeedback.type === 'error' ? (
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" aria-hidden="true" />
                )}
                <span>{manualFeedback.text}</span>
              </div>
            )}
          </div>

          {/* Right Stage & Results */}
          <div className="lg:col-span-8 space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm font-mono text-slate-700">
                <span className="tabular-nums font-semibold">
                  Move: {mode === 'manual' ? manualMoves.length : stepIndex} / {totalDisplayedMoves}
                </span>
                <span className="truncate max-w-xs sm:max-w-md">
                  State: <strong className="text-slate-900">{formatTuple(displayedState)}</strong>
                </span>
                <span className="text-slate-500 hidden sm:inline">
                  Goal: {formatTuple(goalTuple)}
                </span>
              </div>

              <HanoiStage
                state={displayedState}
                numDisks={numDisks}
                activeDisk={activeDisk}
                activeMoveLabel={activeMoveLabel}
                manualMode={mode === 'manual'}
                selectedSourceRod={selectedRod}
                onRodClick={handleManualRodClick}
              />

              {/* Animation Controls */}
              {mode === 'ai' && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (activeSolution && stepIndex >= activeSolution.moves.length) {
                          setStepIndex(0);
                        }
                        setIsPlaying(true);
                      }}
                      disabled={!activeSolution || activeSolution.moves.length === 0 || isPlaying}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <Play className="h-4 w-4" aria-hidden="true" />
                      <span>Play</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPlaying(false)}
                      disabled={!isPlaying}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <Pause className="h-4 w-4" aria-hidden="true" />
                      <span>Pause</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setStepIndex((p) => Math.max(0, p - 1));
                      }}
                      disabled={!activeSolution || stepIndex === 0}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <SkipBack className="h-4 w-4" aria-hidden="true" />
                      <span>Previous Move</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        if (activeSolution) {
                          setStepIndex((p) => Math.min(activeSolution.moves.length, p + 1));
                        }
                      }}
                      disabled={!activeSolution || stepIndex >= activeSolution.moves.length}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    >
                      <span>Next Move</span>
                      <SkipForward className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <label
                      htmlFor="solver-speed"
                      className="text-xs sm:text-sm font-medium text-slate-700 whitespace-nowrap"
                    >
                      Speed:{' '}
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {speed.toFixed(1)}x
                      </span>
                    </label>
                    <input
                      id="solver-speed"
                      type="range"
                      min={0.5}
                      max={4}
                      step={0.5}
                      value={speed}
                      onChange={(e) => setSpeed(Number(e.target.value))}
                      className="w-28 accent-indigo-600 cursor-pointer"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Result Panel */}
            {mode === 'ai' && activeSolution && (
              <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900">
                    Result Panel — {activeSolution.algorithm_name}
                  </h3>
                  <div className="flex items-center gap-2 text-xs font-medium">
                    {activeSolution.solution_found ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                    )}
                    <span className={activeSolution.optimal ? 'text-emerald-700' : 'text-slate-700'}>
                      {activeSolution.status_message}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 border-t border-slate-100 pt-4">
                  <div>
                    <div className="text-xs text-slate-500">Selected Algorithm</div>
                    <div className="mt-1 font-mono text-lg font-bold text-indigo-700">
                      {activeSolution.algorithm}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Total Moves</div>
                    <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                      {activeSolution.total_moves}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Explored States</div>
                    <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                      {activeSolution.expanded_states.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Generated States</div>
                    <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                      {activeSolution.generated_states.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Execution Time</div>
                    <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                      {activeSolution.execution_time_ms} ms
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Goal Status</div>
                    <div className="mt-1 text-sm font-bold text-slate-900">
                      {activeSolution.solution_found ? 'Reached' : 'Not Reached'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Solution History Table */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-base sm:text-lg font-semibold text-slate-900">
                  {mode === 'manual' ? 'Manual Move History' : 'Solution History'}
                </h3>
                <div className="flex items-center gap-4">
                  <span className="text-xs text-slate-500 tabular-nums">
                    {activeTableMoves.length} {activeTableMoves.length === 1 ? 'move' : 'moves'}
                  </span>
                  {mode === 'ai' && activeSolution && (
                    <button
                      type="button"
                      onClick={() => onNavigate('history')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                    >
                      <span>Open Full History Page</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {activeTableMoves.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
                  {mode === 'manual'
                    ? 'Click rods on the stage above to perform manual moves.'
                    : 'Click Start Solving to generate a step-by-step AI solution.'}
                </div>
              ) : (
                <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-sm">
                    <thead className="sticky top-0 bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-2.5">Step</th>
                        <th className="px-4 py-2.5">Disk</th>
                        <th className="px-4 py-2.5">From</th>
                        <th className="px-4 py-2.5">To</th>
                        <th className="px-4 py-2.5">Move Description</th>
                        <th className="px-4 py-2.5">Current State</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeTableMoves.map((move, idx) => {
                        const isActiveRow = mode === 'ai' && idx + 1 === stepIndex;
                        return (
                          <tr
                            key={move.step}
                            onClick={() => {
                              if (mode === 'ai') {
                                setIsPlaying(false);
                                setStepIndex(idx + 1);
                              }
                            }}
                            className={`transition-colors ${
                              mode === 'ai' ? 'cursor-pointer hover:bg-slate-50' : ''
                            } ${
                              isActiveRow ? 'bg-indigo-50 text-indigo-950 font-semibold' : 'text-slate-700'
                            }`}
                          >
                            <td className="px-4 py-2 font-mono tabular-nums">{move.step}</td>
                            <td className="px-4 py-2 font-mono tabular-nums">Disk {move.disk}</td>
                            <td className="px-4 py-2 font-mono">{move.from}</td>
                            <td className="px-4 py-2 font-mono">{move.to}</td>
                            <td className="px-4 py-2">{move.description}</td>
                            <td className="px-4 py-2 font-mono text-xs text-slate-500">
                              {formatTuple(move.state)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Dialog Before Resetting an Active Puzzle */}
      {confirmResetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 id="reset-dialog-title" className="text-base font-bold text-slate-900">
                  Reset Active Puzzle?
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  This will reset the rods back to the initial state and clear the current animation
                  step or manual move progress.
                </p>
              </div>
            </div>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={performReset}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
