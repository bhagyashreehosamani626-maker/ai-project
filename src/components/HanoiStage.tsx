import { motion } from 'motion/react';
import type { Rod } from '../types';

interface HanoiStageProps {
  state: Rod[];
  numDisks: number;
  activeDisk: number | null;
  activeMoveLabel?: string | null;
  manualMode?: boolean;
  selectedSourceRod?: Rod | null;
  onRodClick?: (rod: Rod) => void;
  compact?: boolean;
}

const ROD_META: { id: Rod; title: string; role: string }[] = [
  { id: 'A', title: 'Rod A', role: 'Source' },
  { id: 'B', title: 'Rod B', role: 'Auxiliary' },
  { id: 'C', title: 'Rod C', role: 'Destination' },
];

const DISK_PALETTE = [
  'bg-sky-400 text-slate-950 border-sky-300',
  'bg-blue-500 text-white border-blue-400',
  'bg-indigo-500 text-white border-indigo-400',
  'bg-violet-500 text-white border-violet-400',
  'bg-purple-500 text-white border-purple-400',
  'bg-fuchsia-500 text-white border-fuchsia-400',
  'bg-teal-400 text-slate-950 border-teal-300',
  'bg-emerald-500 text-white border-emerald-400',
  'bg-amber-400 text-slate-950 border-amber-300',
  'bg-rose-500 text-white border-rose-400',
];

export function HanoiStage({
  state,
  numDisks,
  activeDisk,
  activeMoveLabel,
  manualMode = false,
  selectedSourceRod = null,
  onRodClick,
  compact = false,
}: HanoiStageProps) {
  // Scale disk thickness smoothly so up to 10 disks always fit cleanly inside the rod pole
  const diskHeightClass =
    numDisks >= 9
      ? 'h-3.5 sm:h-4 text-[10px]'
      : numDisks >= 7
      ? 'h-4 sm:h-[18px] text-[10px] sm:text-[11px]'
      : 'h-5 sm:h-6 text-[11px] sm:text-xs';

  const gapClass = numDisks >= 8 ? 'gap-1' : 'gap-1.5';
  const stageHeightClass = compact
    ? 'h-48 sm:h-52'
    : numDisks >= 8
    ? 'h-60 sm:h-72'
    : 'h-56 sm:h-64';
  const poleHeightClass = compact
    ? 'h-36 sm:h-40'
    : numDisks >= 8
    ? 'h-44 sm:h-56'
    : 'h-40 sm:h-48';

  return (
    <div className="rounded-xl bg-gradient-to-b from-slate-950 to-slate-900 p-4 sm:p-6 text-white shadow-sm">
      <div className="mb-3 flex min-h-6 items-center justify-between gap-4 text-xs text-slate-300">
        <span className="truncate">
          {manualMode
            ? selectedSourceRod
              ? `Source Rod ${selectedSourceRod} selected — click a destination rod`
              : 'Manual mode active — click a rod to pick up its top disk'
            : activeMoveLabel || 'Ready to animate AI solution'}
        </span>
        {activeDisk !== null && (
          <span className="font-mono font-semibold text-amber-300 whitespace-nowrap shrink-0">
            Moving Disk {activeDisk}
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-6 items-end pt-3">
        {ROD_META.map((rod) => {
          const disksOnRod: number[] = [];
          for (let i = state.length - 1; i >= 0; i--) {
            if (state[i] === rod.id) {
              disksOnRod.push(i + 1);
            }
          }

          const isSelected = selectedSourceRod === rod.id;

          return (
            <button
              key={rod.id}
              type="button"
              onClick={() => onRodClick?.(rod.id)}
              disabled={!manualMode}
              aria-label={`${rod.title} (${rod.role})`}
              className={`group relative flex flex-col items-center justify-end ${stageHeightClass} rounded-lg pt-4 pb-2 px-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 ${
                manualMode ? 'cursor-pointer hover:bg-slate-800/70' : 'cursor-default'
              } ${isSelected ? 'bg-indigo-950/80 ring-1 ring-indigo-400' : ''}`}
            >
              {/* Vertical pole */}
              <div
                aria-hidden="true"
                className={`absolute bottom-11 w-2 sm:w-2.5 ${poleHeightClass} rounded-t-md bg-slate-600`}
              />

              {/* Disk stack (bottom-up) */}
              <div className={`relative z-10 flex w-full flex-col-reverse items-center ${gapClass} mb-1`}>
                {disksOnRod.map((diskNum) => {
                  const widthPct = 28 + (diskNum / Math.max(numDisks, 1)) * 66;
                  const isActive = activeDisk === diskNum;
                  const colorClass = DISK_PALETTE[(diskNum - 1) % DISK_PALETTE.length];

                  return (
                    <motion.div
                      key={diskNum}
                      layout
                      transition={{
                        type: 'spring',
                        stiffness: 400,
                        damping: 30,
                      }}
                      style={{ width: `${widthPct}%` }}
                      className={`${diskHeightClass} rounded-md border flex items-center justify-center font-mono font-semibold shadow-sm select-none ${colorClass} ${
                        isActive
                          ? 'ring-2 ring-amber-300 -translate-y-1 shadow-lg shadow-amber-500/20'
                          : ''
                      }`}
                    >
                      D{diskNum}
                    </motion.div>
                  );
                })}
              </div>

              {/* Base plate */}
              <div
                aria-hidden="true"
                className={`relative z-10 h-2.5 w-11/12 rounded-sm transition-colors ${
                  isSelected ? 'bg-indigo-400' : 'bg-slate-500'
                }`}
              />

              {/* Rod label */}
              <div className="mt-2 text-center">
                <div className="text-xs sm:text-sm font-semibold text-slate-100 whitespace-nowrap">
                  {rod.title}
                </div>
                <div className="text-[11px] text-slate-400 whitespace-nowrap">{rod.role}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
