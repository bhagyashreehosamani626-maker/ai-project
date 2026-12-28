import { ArrowRight, CheckCircle2, ChevronLeft, ChevronRight, XCircle } from 'lucide-react';
import { useState } from 'react';
import type { AlgorithmId, PageId } from '../../types';

interface AlgorithmsPageProps {
  onNavigate: (page: PageId) => void;
}

interface TraceStep {
  step: number;
  current: string;
  action: string;
  frontierLabel: string;
  frontierItems: string[];
  note: string;
}

const ALGO_GUIDES: Record<
  AlgorithmId,
  {
    name: string;
    definition: string;
    workingPrinciple: string;
    implementationDetail: string;
    explorationDetail: string;
    advantages: string[];
    disadvantages: string[];
    timeComplexity: string;
    spaceComplexity: string;
    flowchartSteps: string[];
    traceTitle: string;
    trace: TraceStep[];
  }
> = {
  BFS: {
    name: 'Breadth-First Search (BFS)',
    definition:
      'Breadth-First Search is an uninformed level-order graph search strategy that expands the shallowest unexpanded node first.',
    workingPrinciple:
      'Starting from the root state, BFS visits all states at distance 1 move, then all states at distance 2 moves, and continues level by level until the goal state is reached.',
    implementationDetail:
      'Implemented in Python using a First-In First-Out (FIFO) collections.deque frontier paired with a visited set and parent dictionary for shortest-path reconstruction.',
    explorationDetail:
      'Explores every legal move from each depth layer uniformly, preventing cycles by checking membership in the visited set before enqueueing successors.',
    advantages: [
      'Complete: Always finds a solution if one exists in a finite state space.',
      'Optimal: Guaranteed to return the shortest path (2^n - 1 moves) when all moves have equal cost.',
      'Never gets trapped in infinite loops when paired with a visited set.',
    ],
    disadvantages: [
      'High memory consumption: stores every visited state and entire depth frontier in RAM.',
      'Slower on deep puzzles as disk count increases because O(b^d) states must be buffered.',
    ],
    timeComplexity: 'O(b^d) — bounded by O(3^n) in the Tower of Hanoi graph',
    spaceComplexity: 'O(b^d) — stores frontier queue + visited state map',
    flowchartSteps: [
      'Start: Enqueue Initial State (A,A)',
      'Mark Initial State as Visited',
      'Dequeue Front State from FIFO Queue',
      'Is Current State == Goal (C,C)?',
      'Yes → Reconstruct Path via Parent Map',
      'No → Generate Legal Moves & Enqueue Unvisited States',
    ],
    traceTitle: '2-Disk BFS Queue Trace (Goal: (\'C\', \'C\'))',
    trace: [
      {
        step: 1,
        current: "('A', 'A')",
        action: 'Initialize FIFO Queue & Visited Set',
        frontierLabel: 'Queue (FIFO)',
        frontierItems: ["('A', 'A')"],
        note: 'Root depth 0 placed at front of queue.',
      },
      {
        step: 2,
        current: "('A', 'A')",
        action: "Pop ('A','A') → Enqueue legal depth-1 successors",
        frontierLabel: 'Queue (FIFO)',
        frontierItems: ["('B', 'A')", "('C', 'A')"],
        note: "Disk 1 can move to B or C; both added at depth 1.",
      },
      {
        step: 3,
        current: "('B', 'A')",
        action: "Pop ('B','A') → Enqueue ('B','C') at depth 2",
        frontierLabel: 'Queue (FIFO)',
        frontierItems: ["('C', 'A')", "('B', 'C')"],
        note: "Disk 2 moves A→C yielding ('B','C').",
      },
      {
        step: 4,
        current: "('B', 'C')",
        action: "Later at depth 3 → Goal ('C','C') discovered",
        frontierLabel: 'Optimal Path',
        frontierItems: ["('A','A') → ('B','A') → ('B','C') → ('C','C')"],
        note: 'Found in 3 moves = 2^2 - 1 (Optimal).',
      },
    ],
  },
  DFS: {
    name: 'Depth-First Search (DFS)',
    definition:
      'Depth-First Search is an uninformed graph search strategy that always expands the deepest unexpanded node on the current frontier.',
    workingPrinciple:
      'DFS commits down a single move sequence as far as legal moves allow before backtracking to explore alternative branches.',
    implementationDetail:
      'Implemented using an explicit Last-In First-Out (LIFO) Python list stack and a visited set, pushing successors in reverse documented rod order (A→B, A→C, B→A, B→C, C→A, C→B).',
    explorationDetail:
      'Follows one branch deep into the state graph and backtracks automatically when all successors of the current state have already been visited.',
    advantages: [
      'Can reach a goal quickly when a solution lies along an early explored branch.',
      'Guaranteed to terminate on finite Tower of Hanoi graphs when a visited set is maintained.',
      'Tree-based DFS requires only O(b · m) memory along a single path.',
    ],
    disadvantages: [
      'Not Optimal: The first solution discovered can be significantly longer than 2^n - 1 moves.',
      'Solution length depends directly on successor ordering.',
    ],
    timeComplexity: 'O(3^n) worst-case across finite reachable states',
    spaceComplexity: 'O(3^n) with visited set · O(b · m) for tree search',
    flowchartSteps: [
      'Start: Push Initial State onto LIFO Stack',
      'Mark Initial State as Visited',
      'Pop Top State from LIFO Stack',
      'Is Current State == Goal?',
      'Yes → Reconstruct Path via Parent Map',
      'No → Push Unvisited Legal Successors (Reverse Order)',
    ],
    traceTitle: '2-Disk DFS Stack Trace (Documented Order)',
    trace: [
      {
        step: 1,
        current: "('A', 'A')",
        action: 'Push initial state onto LIFO Stack',
        frontierLabel: 'Stack (Top Left)',
        frontierItems: ["('A', 'A')"],
        note: 'Start with root state on stack.',
      },
      {
        step: 2,
        current: "('A', 'A')",
        action: "Pop ('A','A') → Push ('C','A') then ('B','A')",
        frontierLabel: 'Stack (Top Left)',
        frontierItems: ["('B', 'A')", "('C', 'A')"],
        note: "('B','A') sits on top so it will be explored deeply first.",
      },
      {
        step: 3,
        current: "('B', 'A')",
        action: "Pop ('B','A') → Push ('B','C') & ('C','A')",
        frontierLabel: 'Stack (Top Left)',
        frontierItems: ["('B', 'C')", "('C', 'A')"],
        note: 'Continues down the A→B branch immediately.',
      },
      {
        step: 4,
        current: "('B', 'C')",
        action: "Explore ('B','C') → Reaches ('C','C') or longer detour",
        frontierLabel: 'Result Status',
        frontierItems: ['Valid solution returned (not guaranteed shortest)'],
        note: 'For 4 disks, DFS returns 27 moves vs 15 optimal.',
      },
    ],
  },
  IDS: {
    name: 'Iterative Deepening Search (IDS)',
    definition:
      'Iterative Deepening Search repeatedly runs Depth-Limited Search (DLS) with increasing depth limits L = 0, 1, 2, ... until the goal is found.',
    workingPrinciple:
      'By enforcing a maximum depth cutoff at each iteration, IDS explores the search space in level-like phases while retaining DFS’s linear memory footprint.',
    implementationDetail:
      'Implemented with a dedicated recursive depth_limited_search(state, goal, limit) function tracking active branch states in path_set to avoid cycles and distinguishing cutoff from failure.',
    explorationDetail:
      'Re-explores shallow states across successive depth limits; although nodes near the root are visited multiple times, most work happens at the deepest frontier layer.',
    advantages: [
      'Complete & Optimal: Finds the shortest solution (2^n - 1 moves) for equal-cost transitions.',
      'Memory Efficient: Uses only O(b · d) space along the active recursion path.',
      'Combines the best theoretical strengths of BFS and DFS.',
    ],
    disadvantages: [
      'Re-expands shallow states on each iteration, increasing CPU time compared to graph BFS.',
      'Becomes computationally expensive on high disk counts (n >= 5) without transposition tables.',
    ],
    timeComplexity: 'O(b^d) — asymptotically same order as BFS',
    spaceComplexity: 'O(b · d) — linear in solution depth d',
    flowchartSteps: [
      'Initialize Depth Limit L = 0',
      'Run depth_limited_search(Initial, Goal, L)',
      'Goal Found inside Limit L?',
      'Yes → Return Optimal Solution Path',
      'Cutoff Occurred? → Increment L = L + 1 & Repeat',
      'Pure Failure (No Cutoff) → Goal Unreachable',
    ],
    traceTitle: '2-Disk IDS Depth-Limit Progression',
    trace: [
      {
        step: 1,
        current: 'Limit L = 0',
        action: "DLS checks ('A','A') at depth 0",
        frontierLabel: 'DLS Status',
        frontierItems: ['CUTOFF (depth 0 reached)'],
        note: 'Not goal; increment depth limit to 1.',
      },
      {
        step: 2,
        current: 'Limit L = 1',
        action: "DLS explores ('B','A') and ('C','A')",
        frontierLabel: 'DLS Status',
        frontierItems: ['CUTOFF (depth 1 reached)'],
        note: 'Goal not at depth 1; increment limit to 2.',
      },
      {
        step: 3,
        current: 'Limit L = 2',
        action: "DLS explores up to depth 2 (e.g. ('B','C'))",
        frontierLabel: 'DLS Status',
        frontierItems: ['CUTOFF (depth 2 reached)'],
        note: 'Goal not yet at depth 2; increment limit to 3.',
      },
      {
        step: 4,
        current: 'Limit L = 3',
        action: "DLS reaches ('C','C') at depth 3",
        frontierLabel: 'DLS Status',
        frontierItems: ['FOUND · Optimal 3 Moves'],
        note: 'Linear O(bd) active stack memory used throughout.',
      },
    ],
  },
};

function AlgorithmFlowchart({ steps }: { steps: string[] }) {
  return (
    <div className="rounded-xl bg-slate-900 p-5 text-white">
      <div className="text-xs font-semibold text-indigo-300 mb-4">Algorithm Flowchart</div>
      <div className="flex flex-col items-center gap-2">
        {steps.map((label, idx) => (
          <div key={idx} className="w-full flex flex-col items-center">
            <div className="w-full rounded-lg border border-slate-700 bg-slate-800/90 px-3.5 py-2.5 text-center text-xs sm:text-sm font-medium text-slate-100">
              {label}
            </div>
            {idx < steps.length - 1 && (
              <div className="h-4 w-0.5 bg-indigo-400 my-0.5" aria-hidden="true" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function AlgorithmsPage({ onNavigate }: AlgorithmsPageProps) {
  const [traceStepIdx, setTraceStepIdx] = useState<Record<AlgorithmId, number>>({
    BFS: 0,
    DFS: 0,
    IDS: 0,
  });

  function stepTrace(algo: AlgorithmId, delta: number, maxLen: number) {
    setTraceStepIdx((prev) => ({
      ...prev,
      [algo]: Math.max(0, Math.min(maxLen - 1, prev[algo] + delta)),
    }));
  }

  return (
    <div className="py-10 bg-slate-50 min-h-[calc(100vh-64px)]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              AI Algorithms Explorer
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-slate-600 max-w-3xl">
              Detailed academic reference covering definitions, queue/stack/depth-limited
              mechanics, complexity bounds, flowcharts, and interactive step-by-step traces for
              BFS, DFS, and IDS.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('solver')}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Open Live Solver</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Three Separate Algorithm Sections */}
        {(['BFS', 'DFS', 'IDS'] as AlgorithmId[]).map((algoId) => {
          const guide = ALGO_GUIDES[algoId];
          const currentTraceIdx = traceStepIdx[algoId];
          const activeTrace = guide.trace[currentTraceIdx];

          return (
            <section
              key={algoId}
              className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{guide.name}</h2>
                  <p className="mt-1 text-sm text-slate-600">{guide.definition}</p>
                </div>
                <div className="flex flex-col sm:items-end text-xs font-mono text-slate-700">
                  <span>Time: {guide.timeComplexity}</span>
                  <span className="mt-0.5">Space: {guide.spaceComplexity}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Theory + Pros/Cons */}
                <div className="lg:col-span-7 space-y-5 text-sm text-slate-700 leading-relaxed">
                  <div>
                    <h3 className="font-semibold text-slate-900 mb-1">Working Principle</h3>
                    <p>{guide.workingPrinciple}</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-lg bg-slate-50 border border-slate-200 p-4">
                      <h4 className="font-semibold text-slate-900 mb-1 text-xs uppercase tracking-wide">
                        Implementation Structure
                      </h4>
                      <p className="text-xs sm:text-sm text-slate-700">{guide.implementationDetail}</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 border border-slate-200 p-4">
                      <h4 className="font-semibold text-slate-900 mb-1 text-xs uppercase tracking-wide">
                        Exploration Strategy
                      </h4>
                      <p className="text-xs sm:text-sm text-slate-700">{guide.explorationDetail}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <h4 className="font-semibold text-slate-900 mb-2">Advantages</h4>
                      <ul className="space-y-2 text-xs sm:text-sm">
                        {guide.advantages.map((adv, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <CheckCircle2
                              className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{adv}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h4 className="font-semibold text-slate-900 mb-2">Disadvantages</h4>
                      <ul className="space-y-2 text-xs sm:text-sm">
                        {guide.disadvantages.map((dis, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <XCircle
                              className="h-4 w-4 text-rose-600 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{dis}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Flowchart + Interactive Example */}
                <div className="lg:col-span-5 space-y-5">
                  <AlgorithmFlowchart steps={guide.flowchartSteps} />

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h4 className="text-xs sm:text-sm font-semibold text-slate-900">
                        {guide.traceTitle}
                      </h4>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        Step {activeTrace.step}/{guide.trace.length}
                      </span>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2 text-xs">
                      <div className="font-mono text-indigo-700 font-semibold">
                        Current: {activeTrace.current}
                      </div>
                      <div className="text-slate-800 font-medium">{activeTrace.action}</div>
                      <div className="pt-1 border-t border-slate-100">
                        <span className="text-slate-500">{activeTrace.frontierLabel}: </span>
                        <span className="font-mono text-slate-900">
                          {activeTrace.frontierItems.join(' , ')}
                        </span>
                      </div>
                      <p className="text-slate-600">{activeTrace.note}</p>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => stepTrace(algoId, -1, guide.trace.length)}
                        disabled={currentTraceIdx === 0}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 cursor-pointer"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Prev</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => stepTrace(algoId, 1, guide.trace.length)}
                        disabled={currentTraceIdx >= guide.trace.length - 1}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 cursor-pointer"
                      >
                        <span>Next</span>
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
