import { ArrowRight, BookOpen } from 'lucide-react';
import { motion } from 'motion/react';
import type { PageId } from '../../types';
import { HanoiStage } from '../HanoiStage';

interface HomePageProps {
  onNavigate: (page: PageId) => void;
}

export function HomePage({ onNavigate }: HomePageProps) {
  return (
    <section className="min-h-[calc(100vh-64px)] flex items-center bg-gradient-to-br from-slate-950 via-indigo-950 to-blue-900 text-white">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-7 flex flex-col justify-center"
          >
            <p className="text-sm font-medium text-indigo-200 mb-3">
              HANOI AI · Artificial Intelligence Project (BCS515B)
            </p>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-balance leading-tight mb-5">
              Intelligent Tower of Hanoi Puzzle Solver
            </h1>
            <p className="text-base sm:text-lg text-slate-200 leading-relaxed max-w-2xl mb-8">
              Explore Artificial Intelligence Search Algorithms Through Interactive Puzzle Solving.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('solver')}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Start Solving</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('algorithms')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-400/40 bg-slate-900/50 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>Explore Algorithms</span>
              </button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08 }}
            className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-white/15 bg-slate-900/60 p-5 sm:p-6"
          >
            <div className="mb-3 flex items-center justify-between text-xs font-mono text-slate-300">
              <span>Initial: (&apos;A&apos;, &apos;A&apos;, &apos;A&apos;)</span>
              <span>Goal: (&apos;C&apos;, &apos;C&apos;, &apos;C&apos;)</span>
            </div>
            <HanoiStage
              state={['A', 'A', 'A']}
              numDisks={3}
              activeDisk={1}
              activeMoveLabel="State-Space Illustration · 3-Disk Setup"
              compact
            />
            <div className="mt-4 grid grid-cols-3 gap-3 border-t border-white/10 pt-4 text-center">
              <div>
                <div className="text-xs text-slate-300">Min Moves</div>
                <div className="font-mono text-sm font-semibold text-white tabular-nums">
                  2^n - 1
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-300">State Space</div>
                <div className="font-mono text-sm font-semibold text-white tabular-nums">
                  3^n States
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-300">Strategies</div>
                <div className="font-mono text-sm font-semibold text-white">BFS · DFS · IDS</div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
