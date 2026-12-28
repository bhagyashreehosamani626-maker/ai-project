import {
  AlertCircle,
  CheckCircle2,
  GitFork,
  Loader2,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { AlgorithmId, SearchEvent, SearchResult } from '../../types';
import {
  SearchTreeCanvas,
  type TreeNodeData,
  type TreeNodeStatus,
} from '../SearchTreeCanvas';

interface SearchTreePageProps {
  numDisks: number;
  onNumDisksChange: (disks: number) => void;
  maxStates: number;
}

const DISPLAY_NODE_CAPS = [100, 200, 400, 800];
const DISPLAY_DEPTH_CAPS: { label: string; value: number | null }[] = [
  { label: 'All Depths', value: null },
  { label: 'Max Depth 2', value: 2 },
  { label: 'Max Depth 3', value: 3 },
  { label: 'Max Depth 5', value: 5 },
  { label: 'Max Depth 7', value: 7 },
];

const LEGEND_ITEMS: { label: string; dotClass: string }[] = [
  { label: 'Initial Node', dotClass: 'bg-indigo-600' },
  { label: 'Frontier Node', dotClass: 'bg-blue-600' },
  { label: 'Explored Node', dotClass: 'bg-violet-600' },
  { label: 'Goal Node', dotClass: 'bg-emerald-600' },
  { label: 'Solution Path', dotClass: 'bg-amber-500' },
  { label: 'Pruned / Repeated', dotClass: 'bg-rose-600' },
  { label: 'Depth Cutoff (IDS)', dotClass: 'bg-orange-500' },
];

export function SearchTreePage({
  numDisks,
  onNumDisksChange,
  maxStates,
}: SearchTreePageProps) {
  const [algorithm, setAlgorithm] = useState<AlgorithmId>('BFS');
  const [treeDisks, setTreeDisks] = useState<number>(() => Math.min(numDisks, 4));
  const [maxVisibleNodes, setMaxVisibleNodes] = useState<number>(200);
  const [maxDisplayDepth, setMaxDisplayDepth] = useState<number | null>(null);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<SearchResult | null>(null);

  // Playback cursor over search_trace.events (1 .. events.length)
  const [eventCursor, setEventCursor] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(2);

  // IDS iteration viewing
  const [selectedIteration, setSelectedIteration] = useState<number | 'all'>('all');
  const [autoFollowIteration, setAutoFollowIteration] = useState<boolean>(true);

  // Node inspection & view controls
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const [zoom, setZoom] = useState<number>(1);
  const [fitSignal, setFitSignal] = useState<number>(0);

  const events = result?.search_trace?.events ?? [];
  const iterationsSummary = result?.search_trace?.iterations_summary ?? [];
  const solutionNodeSet = useMemo(
    () => new Set(result?.search_trace?.solution_node_ids ?? []),
    [result]
  );

  // Playback timer
  useEffect(() => {
    if (!isPlaying || events.length === 0) return;
    if (eventCursor >= events.length) {
      setIsPlaying(false);
      return;
    }
    const intervalMs = Math.max(45, Math.round(420 / speed));
    const timer = window.setTimeout(() => {
      setEventCursor((prev) => {
        const next = prev + 1;
        if (next >= events.length) {
          setIsPlaying(false);
        }
        return next;
      });
    }, intervalMs);

    return () => window.clearTimeout(timer);
  }, [isPlaying, eventCursor, events.length, speed]);

  // Auto-follow active IDS iteration during playback
  useEffect(() => {
    if (algorithm !== 'IDS' || !autoFollowIteration || eventCursor === 0) return;
    const ev = events[eventCursor - 1];
    if (ev && ev.iteration !== null && ev.iteration !== selectedIteration) {
      setSelectedIteration(ev.iteration);
      setFitSignal((s) => s + 1);
    }
  }, [algorithm, autoFollowIteration, eventCursor, events, selectedIteration]);

  async function handleStartSearch() {
    setIsPlaying(false);
    setLoading(true);
    setErrorMsg(null);
    setCollapsedIds(new Set());
    setSelectedNodeId(null);

    try {
      const response = await fetch('/api/search-tree', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          num_disks: treeDisks,
          algorithm,
          max_states: maxStates,
          max_events: 3500,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to execute AI search.');
      }

      const searchRes = data as SearchResult;
      setResult(searchRes);
      const traceEvents = searchRes.search_trace?.events ?? [];
      if (traceEvents.length > 0) {
        setEventCursor(1);
        setSelectedNodeId(traceEvents[0].node_id);
        if (searchRes.algorithm === 'IDS') {
          setAutoFollowIteration(true);
          setSelectedIteration(0);
        } else {
          setSelectedIteration('all');
        }
        setIsPlaying(true);
        setFitSignal((s) => s + 1);
      } else {
        setEventCursor(0);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unexpected server error.');
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    setIsPlaying(false);
    setResult(null);
    setEventCursor(0);
    setSelectedNodeId(null);
    setCollapsedIds(new Set());
    setErrorMsg(null);
    setSelectedIteration('all');
  }

  function handleToggleCollapse(nodeId: string) {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  }

  // Reconstruct visible tree nodes and live stats up to `eventCursor`
  const {
    nodesMap,
    rootIds,
    activeEvent,
    goalFoundSoFar,
    isBacktracking,
    liveStats,
  } = useMemo(() => {
    const map = new Map<string, TreeNodeData>();
    const roots: string[] = [];
    const slice = events.slice(0, eventCursor);
    const currentEv: SearchEvent | null = slice.length > 0 ? slice[slice.length - 1] : null;
    let discoveredGoal = false;

    for (const ev of slice) {
      if (ev.event_type === 'goal_found') {
        discoveredGoal = true;
      }

      // Filter by selected IDS iteration unless viewing 'all'
      if (
        algorithm === 'IDS' &&
        selectedIteration !== 'all' &&
        ev.iteration !== selectedIteration
      ) {
        continue;
      }

      let existing = map.get(ev.node_id);
      if (!existing) {
        const parentNode = ev.parent_id ? map.get(ev.parent_id) : undefined;
        existing = {
          id: ev.node_id,
          parentId: ev.parent_id,
          parentState: parentNode ? parentNode.state : null,
          state: ev.state,
          depth: ev.depth,
          action: ev.action,
          status: ev.parent_id === null ? 'initial' : 'frontier',
          rawStatusLabel: ev.parent_id === null ? 'INIT' : 'GEN',
          inSolutionPath: false,
          childrenIds: [],
          iteration: ev.iteration,
          isActiveCursor: false,
        };
        map.set(ev.node_id, existing);

        if (ev.parent_id === null) {
          roots.push(ev.node_id);
        } else if (parentNode && !parentNode.childrenIds.includes(ev.node_id)) {
          parentNode.childrenIds.push(ev.node_id);
        }
      }

      // Update node status based on event type
      if (ev.event_type === 'frontier_added') {
        if (existing.parentId !== null) {
          existing.status = 'frontier';
          existing.rawStatusLabel = 'FRONT';
        }
      } else if (ev.event_type === 'expanded') {
        existing.status = existing.parentId === null ? 'initial' : 'explored';
        existing.rawStatusLabel = existing.parentId === null ? 'INIT' : 'EXPL';
      } else if (ev.event_type === 'skipped_duplicate') {
        existing.status = 'pruned';
        existing.rawStatusLabel = 'PRUNED';
      } else if (ev.event_type === 'depth_cutoff') {
        existing.status = 'cutoff';
        existing.rawStatusLabel = 'CUTOFF';
      } else if (ev.event_type === 'goal_found') {
        existing.status = 'goal';
        existing.rawStatusLabel = 'GOAL';
      }
    }

    // Highlight active cursor node
    if (currentEv) {
      const target = map.get(currentEv.node_id);
      if (target) {
        target.isActiveCursor = true;
      }
    }

    // Once goal is discovered in the replay, highlight final solution path nodes
    if (discoveredGoal) {
      for (const nodeId of solutionNodeSet) {
        const node = map.get(nodeId);
        if (node) {
          node.inSolutionPath = true;
          if (node.status !== 'goal') {
            node.status = 'solution';
            node.rawStatusLabel = 'PATH';
          }
        }
      }
    }

    const atEnd = result !== null && eventCursor >= events.length;
    const stats = {
      generatedNodes: atEnd ? result.generated_states : currentEv?.generated_count ?? 0,
      expandedNodes: atEnd ? result.expanded_states : currentEv?.expanded_count ?? 0,
      exploredStates: currentEv?.explored_states_count ?? 0,
      frontierSize: currentEv?.frontier_size ?? 0,
      currentDepth: currentEv?.depth ?? 0,
      maxDepth: atEnd ? result.max_depth_reached : currentEv?.max_depth_so_far ?? 0,
      goalFound: atEnd ? result.solution_found : discoveredGoal,
      executionTimeMs: result?.execution_time_ms ?? 0,
    };

    return {
      nodesMap: map,
      rootIds: roots,
      activeEvent: currentEv,
      goalFoundSoFar: discoveredGoal,
      isBacktracking: currentEv?.event_type === 'backtrack',
      liveStats: stats,
    };
  }, [events, eventCursor, algorithm, selectedIteration, solutionNodeSet, result]);

  const inspectedNode = selectedNodeId ? nodesMap.get(selectedNodeId) ?? null : null;

  const recentEvents = useMemo(() => {
    const start = Math.max(0, eventCursor - 35);
    return events.slice(start, eventCursor).reverse();
  }, [events, eventCursor]);

  return (
    <div className="py-8 sm:py-10 bg-slate-50 min-h-[calc(100vh-64px)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-6">
        {/* Page Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              AI Search Tree Visualizer
            </h1>
            <p className="mt-1 text-sm text-slate-600 max-w-3xl">
              Step-by-step interactive search tree generated from real Python BFS, DFS, and IDS
              executions—showing frontier expansion, duplicate pruning, backtracking, and IDS
              depth cutoffs.
            </p>
          </div>

          {result?.search_trace?.events_truncated && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
              Event recording capped at {result.search_trace.max_events.toLocaleString()} events (
              {result.search_trace.total_events_count.toLocaleString()} total emitted). Summary
              statistics reflect full algorithm execution.
            </div>
          )}
        </div>

        {/* Control Deck */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
            {/* Algorithm Selector */}
            <div className="lg:col-span-3">
              <span className="block text-xs font-semibold text-slate-600 mb-1.5">
                Search Algorithm
              </span>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-1">
                {(['BFS', 'DFS', 'IDS'] as AlgorithmId[]).map((algo) => (
                  <button
                    key={algo}
                    type="button"
                    onClick={() => {
                      setAlgorithm(algo);
                      handleReset();
                    }}
                    className={`rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      algorithm === algo
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    {algo}
                  </button>
                ))}
              </div>
            </div>

            {/* Number of Disks */}
            <div className="lg:col-span-2">
              <label
                htmlFor="tree-disks-select"
                className="block text-xs font-semibold text-slate-600 mb-1.5"
              >
                Number of Disks
              </label>
              <select
                id="tree-disks-select"
                value={treeDisks}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setTreeDisks(val);
                  onNumDisksChange(val);
                  handleReset();
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono font-semibold text-slate-900 cursor-pointer"
              >
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Disk' : 'Disks'} ({Math.pow(3, n)} states)
                  </option>
                ))}
              </select>
            </div>

            {/* Max Displayed Nodes */}
            <div className="lg:col-span-2">
              <label
                htmlFor="tree-max-nodes"
                className="block text-xs font-semibold text-slate-600 mb-1.5"
              >
                Display Node Limit
              </label>
              <select
                id="tree-max-nodes"
                value={maxVisibleNodes}
                onChange={(e) => setMaxVisibleNodes(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 cursor-pointer"
              >
                {DISPLAY_NODE_CAPS.map((cap) => (
                  <option key={cap} value={cap}>
                    {cap} nodes
                  </option>
                ))}
              </select>
            </div>

            {/* Max Display Depth */}
            <div className="lg:col-span-2">
              <label
                htmlFor="tree-max-depth"
                className="block text-xs font-semibold text-slate-600 mb-1.5"
              >
                Display Depth Filter
              </label>
              <select
                id="tree-max-depth"
                value={maxDisplayDepth === null ? 'all' : String(maxDisplayDepth)}
                onChange={(e) =>
                  setMaxDisplayDepth(e.target.value === 'all' ? null : Number(e.target.value))
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 cursor-pointer"
              >
                {DISPLAY_DEPTH_CAPS.map((opt) => (
                  <option key={opt.label} value={opt.value === null ? 'all' : String(opt.value)}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Start & Reset Actions */}
            <div className="lg:col-span-3 flex items-center gap-2">
              <button
                type="button"
                onClick={handleStartSearch}
                disabled={loading}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Running...</span>
                  </>
                ) : (
                  <>
                    <GitFork className="h-4 w-4" aria-hidden="true" />
                    <span>Start Search</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Playback & Viewport Zoom Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {isPlaying ? (
                <button
                  type="button"
                  onClick={() => setIsPlaying(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Pause className="h-4 w-4" aria-hidden="true" />
                  <span>Pause Search</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (eventCursor >= events.length && events.length > 0) {
                      setEventCursor(1);
                    }
                    setIsPlaying(true);
                  }}
                  disabled={events.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-45 cursor-pointer"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>{eventCursor > 0 && eventCursor < events.length ? 'Resume Search' : 'Play Search'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setEventCursor((p) => Math.max(0, p - 1));
                }}
                disabled={events.length === 0 || eventCursor === 0}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
              >
                <SkipBack className="h-4 w-4" aria-hidden="true" />
                <span>Previous Step</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setEventCursor((p) => Math.min(events.length, p + 1));
                }}
                disabled={events.length === 0 || eventCursor >= events.length}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
              >
                <span>Next Step</span>
                <SkipForward className="h-4 w-4" aria-hidden="true" />
              </button>

              <span className="ml-1 font-mono text-xs text-slate-600 tabular-nums">
                Event {eventCursor} / {events.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="tree-speed-slider"
                  className="text-xs font-medium text-slate-700 whitespace-nowrap"
                >
                  Speed:{' '}
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {speed.toFixed(1)}x
                  </span>
                </label>
                <input
                  id="tree-speed-slider"
                  type="range"
                  min={0.5}
                  max={5}
                  step={0.5}
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  className="w-24 accent-indigo-600 cursor-pointer"
                />
              </div>

              <div className="flex items-center gap-1.5 border-l border-slate-200 pl-3">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                  aria-label="Zoom In"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Zoom In</span>
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.2, Number((z - 0.15).toFixed(2))))}
                  aria-label="Zoom Out"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Zoom Out</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFitSignal((s) => s + 1)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Fit Tree to Screen</span>
                </button>
              </div>
            </div>
          </div>

          {/* IDS Iteration Selector */}
          {algorithm === 'IDS' && iterationsSummary.length > 0 && (
            <div className="border-t border-slate-100 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
                <span className="text-xs font-semibold text-slate-700">
                  IDS Depth-Limit Iterations (Separate Runs Without Global Visited Set)
                </span>
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoFollowIteration}
                    onChange={(e) => setAutoFollowIteration(e.target.checked)}
                    className="accent-indigo-600"
                  />
                  <span>Auto-follow active iteration</span>
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAutoFollowIteration(false);
                    setSelectedIteration('all');
                    setFitSignal((s) => s + 1);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    selectedIteration === 'all'
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  All Iterations ({iterationsSummary.length})
                </button>
                {iterationsSummary.map((iter) => {
                  const active = selectedIteration === iter.iteration;
                  return (
                    <button
                      key={iter.iteration}
                      type="button"
                      onClick={() => {
                        setAutoFollowIteration(false);
                        setSelectedIteration(iter.iteration);
                        setFitSignal((s) => s + 1);
                      }}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-mono transition-colors cursor-pointer ${
                        active
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-800 font-semibold'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Iter {iter.iteration} (Limit {iter.depth_limit}) · {iter.status}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-700">
            {LEGEND_ITEMS.map((item) => (
              <div key={item.label} className="flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-sm ${item.dotClass}`} aria-hidden="true" />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <AlertCircle className="h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Main Workspace: SVG Tree + Statistics/Inspector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Tree Viewport */}
          <div className="lg:col-span-8 space-y-3">
            <SearchTreeCanvas
              nodesMap={nodesMap}
              rootIds={rootIds}
              selectedNodeId={selectedNodeId}
              onSelectNode={(id) => setSelectedNodeId(id)}
              collapsedIds={collapsedIds}
              onToggleCollapse={handleToggleCollapse}
              maxVisibleNodes={maxVisibleNodes}
              maxDisplayDepth={maxDisplayDepth}
              zoom={zoom}
              onZoomChange={setZoom}
              fitSignal={fitSignal}
              isBacktracking={isBacktracking}
            />

            {/* Current Event Banner */}
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
              <div className="font-mono text-slate-800">
                {activeEvent ? (
                  <>
                    <span className="font-semibold text-indigo-700">
                      #{activeEvent.event_id} [{activeEvent.event_type}]
                    </span>{' '}
                    · Node <strong>{activeEvent.node_id}</strong> ({activeEvent.state}) ·{' '}
                    {activeEvent.action}
                    {activeEvent.note ? ` — ${activeEvent.note}` : ''}
                  </>
                ) : (
                  <span className="text-slate-500">
                    No active search event. Press Start Search to trace {algorithm}.
                  </span>
                )}
              </div>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                Zoom: {Math.round(zoom * 100)}%
              </span>
            </div>
          </div>

          {/* Right Panel: Live Search Statistics + Node Details + Event Log */}
          <div className="lg:col-span-4 space-y-6">
            {/* Live Search Statistics */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-base font-bold text-slate-900">Live Search Statistics</h2>
                <span className="inline-flex items-center gap-1 text-xs font-semibold">
                  {liveStats.goalFound ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                      <span className="text-emerald-700">Goal Found</span>
                    </>
                  ) : (
                    <span className="text-slate-500">
                      {result ? 'Exploring' : 'Idle'}
                    </span>
                  )}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
                  <div className="text-slate-500">Total Generated Nodes</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
                    {liveStats.generatedNodes.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
                  <div className="text-slate-500">Total Expanded Nodes</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
                    {liveStats.expandedNodes.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
                  <div className="text-slate-500">Total Explored States</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
                    {liveStats.exploredStates.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
                  <div className="text-slate-500">Frontier Size</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
                    {liveStats.frontierSize.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
                  <div className="text-slate-500">Current / Max Depth</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
                    {liveStats.currentDepth} / {liveStats.maxDepth}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 border border-slate-100 p-3">
                  <div className="text-slate-500">Execution Time</div>
                  <div className="mt-0.5 font-mono text-base font-bold text-slate-900 tabular-nums">
                    {liveStats.executionTimeMs} ms
                  </div>
                </div>
              </div>
            </div>

            {/* Node Details Panel */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-bold text-slate-900 mb-3">Node Details Panel</h2>
              {inspectedNode ? (
                <dl className="grid grid-cols-2 gap-y-2.5 gap-x-3 text-xs sm:text-sm">
                  <div>
                    <dt className="text-slate-500 text-xs">Node ID</dt>
                    <dd className="font-mono font-bold text-slate-900">{inspectedNode.id}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 text-xs">Current State</dt>
                    <dd className="font-mono font-bold text-indigo-700">{inspectedNode.state}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 text-xs">Parent State</dt>
                    <dd className="font-mono text-slate-900">
                      {inspectedNode.parentState ?? 'None (Root)'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 text-xs">Search Depth</dt>
                    <dd className="font-mono tabular-nums text-slate-900">{inspectedNode.depth}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-500 text-xs">Action Taken</dt>
                    <dd className="font-medium text-slate-900">{inspectedNode.action}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 text-xs">Node Status</dt>
                    <dd className="font-semibold capitalize text-slate-900">
                      {inspectedNode.status === 'pruned'
                        ? 'Pruned / Repeated'
                        : inspectedNode.status === 'cutoff'
                        ? 'Depth Cutoff'
                        : inspectedNode.status}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 text-xs">Child Count</dt>
                    <dd className="font-mono tabular-nums text-slate-900">
                      {inspectedNode.childrenIds.length}
                    </dd>
                  </div>
                  <div className="col-span-2 pt-1 border-t border-slate-100">
                    <dt className="text-slate-500 text-xs">Belongs to Final Solution Path</dt>
                    <dd
                      className={`font-semibold ${
                        goalFoundSoFar && inspectedNode.inSolutionPath
                          ? 'text-amber-700'
                          : 'text-slate-700'
                      }`}
                    >
                      {goalFoundSoFar && inspectedNode.inSolutionPath
                        ? 'Yes — Optimal/Final Solution Path Node'
                        : 'No'}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="text-xs sm:text-sm text-slate-500">
                  Click any node inside the search tree to inspect its ID, puzzle state, parent
                  state, depth, action, status, and child count.
                </p>
              )}
            </div>

            {/* Search Event Stream */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold text-slate-900">Search Event Stream</h2>
                <span className="text-xs text-slate-500">Click to jump</span>
              </div>
              {recentEvents.length === 0 ? (
                <p className="text-xs text-slate-500">Events appear here during search playback.</p>
              ) : (
                <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                  {recentEvents.map((ev) => (
                    <button
                      key={ev.event_id}
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setEventCursor(ev.event_id);
                        setSelectedNodeId(ev.node_id);
                      }}
                      className={`w-full rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                        ev.event_id === eventCursor
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-950'
                          : 'border-slate-100 bg-slate-50/70 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono">
                        <span className="font-semibold">
                          #{ev.event_id} · {ev.node_id} ({ev.state})
                        </span>
                        <span className="text-[11px] text-slate-500">{ev.event_type}</span>
                      </div>
                      <div className="text-[11px] text-slate-600 truncate mt-0.5">{ev.action}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
