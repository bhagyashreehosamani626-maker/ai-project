import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type TreeNodeStatus =
  | 'initial'
  | 'frontier'
  | 'explored'
  | 'goal'
  | 'solution'
  | 'pruned'
  | 'cutoff';

export interface TreeNodeData {
  id: string;
  parentId: string | null;
  parentState: string | null;
  state: string;
  depth: number;
  action: string;
  status: TreeNodeStatus;
  rawStatusLabel: string;
  inSolutionPath: boolean;
  childrenIds: string[];
  iteration: number | null;
  isActiveCursor: boolean;
}

interface PositionedNode extends TreeNodeData {
  x: number;
  y: number;
  visibleChildren: PositionedNode[];
  hiddenChildCount: number;
}

interface SearchTreeCanvasProps {
  nodesMap: Map<string, TreeNodeData>;
  rootIds: string[];
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  collapsedIds: Set<string>;
  onToggleCollapse: (nodeId: string) => void;
  maxVisibleNodes: number;
  maxDisplayDepth: number | null;
  zoom: number;
  onZoomChange: (nextZoom: number) => void;
  fitSignal: number;
  isBacktracking?: boolean;
}

const NODE_WIDTH = 120;
const NODE_HEIGHT = 60;
const H_GAP = 24;
const V_GAP = 96;

const STATUS_STYLES: Record<
  TreeNodeStatus,
  { fill: string; stroke: string; text: string; sub: string; badgeBg: string; badgeText: string }
> = {
  initial: {
    fill: '#eef2ff',
    stroke: '#4f46e5',
    text: '#0f172a',
    sub: '#4338ca',
    badgeBg: '#4f46e5',
    badgeText: '#ffffff',
  },
  frontier: {
    fill: '#eff6ff',
    stroke: '#2563eb',
    text: '#0f172a',
    sub: '#1d4ed8',
    badgeBg: '#2563eb',
    badgeText: '#ffffff',
  },
  explored: {
    fill: '#f5f3ff',
    stroke: '#7c3aed',
    text: '#0f172a',
    sub: '#6d28d9',
    badgeBg: '#7c3aed',
    badgeText: '#ffffff',
  },
  goal: {
    fill: '#ecfdf5',
    stroke: '#059669',
    text: '#064e3b',
    sub: '#047857',
    badgeBg: '#059669',
    badgeText: '#ffffff',
  },
  solution: {
    fill: '#fffbeb',
    stroke: '#d97706',
    text: '#78350f',
    sub: '#b45309',
    badgeBg: '#d97706',
    badgeText: '#ffffff',
  },
  pruned: {
    fill: '#fff1f2',
    stroke: '#e11d48',
    text: '#881337',
    sub: '#be123c',
    badgeBg: '#e11d48',
    badgeText: '#ffffff',
  },
  cutoff: {
    fill: '#fff7ed',
    stroke: '#ea580c',
    text: '#7c2d12',
    sub: '#c2410c',
    badgeBg: '#ea580c',
    badgeText: '#ffffff',
  },
};

export function SearchTreeCanvas({
  nodesMap,
  rootIds,
  selectedNodeId,
  onSelectNode,
  collapsedIds,
  onToggleCollapse,
  maxVisibleNodes,
  maxDisplayDepth,
  zoom,
  onZoomChange,
  fitSignal,
  isBacktracking = false,
}: SearchTreeCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pan, setPan] = useState({ x: 40, y: 36 });
  const [dragging, setDragging] = useState(false);
  const dragOrigin = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  // Build visible hierarchy respecting maxVisibleNodes, maxDisplayDepth, and collapsedIds
  const { laidOutNodes, edges, bounds, totalNodeCount, truncatedByDisplayLimit } = useMemo(() => {
    if (rootIds.length === 0) {
      return {
        laidOutNodes: [] as PositionedNode[],
        edges: [] as {
          from: PositionedNode;
          to: PositionedNode;
          isSolution: boolean;
          isActive: boolean;
          isPruned: boolean;
        }[],
        bounds: { minX: 0, maxX: 400, minY: 0, maxY: 200 },
        totalNodeCount: nodesMap.size,
        truncatedByDisplayLimit: false,
      };
    }

    // BFS order selection of visible node IDs so truncation always preserves upper levels & active roots cleanly
    const includedIds = new Set<string>();
    const queue: string[] = [...rootIds];
    let truncated = false;

    while (queue.length > 0) {
      const id = queue.shift()!;
      const node = nodesMap.get(id);
      if (!node) continue;
      if (maxDisplayDepth !== null && node.depth > maxDisplayDepth) {
        truncated = true;
        continue;
      }
      if (includedIds.size >= maxVisibleNodes) {
        truncated = true;
        continue;
      }
      includedIds.add(id);

      if (!collapsedIds.has(id)) {
        for (const childId of node.childrenIds) {
          if (nodesMap.has(childId)) {
            queue.push(childId);
          }
        }
      }
    }

    // Recursive subtree width & coordinate layout
    const widthCache = new Map<string, number>();

    function measureWidth(nodeId: string): number {
      const node = nodesMap.get(nodeId);
      if (!node || !includedIds.has(nodeId)) return 0;
      const visibleChildren = collapsedIds.has(nodeId)
        ? []
        : node.childrenIds.filter((cid) => includedIds.has(cid));
      if (visibleChildren.length === 0) {
        widthCache.set(nodeId, NODE_WIDTH);
        return NODE_WIDTH;
      }
      const childrenTotal =
        visibleChildren.reduce((sum, cid) => sum + measureWidth(cid), 0) +
        H_GAP * (visibleChildren.length - 1);
      const w = Math.max(NODE_WIDTH, childrenTotal);
      widthCache.set(nodeId, w);
      return w;
    }

    const positionedList: PositionedNode[] = [];
    const positionedById = new Map<string, PositionedNode>();

    function placeSubtree(nodeId: string, centerX: number, depthLevel: number): PositionedNode | null {
      const node = nodesMap.get(nodeId);
      if (!node || !includedIds.has(nodeId)) return null;

      const visibleChildIds = collapsedIds.has(nodeId)
        ? []
        : node.childrenIds.filter((cid) => includedIds.has(cid));

      const hiddenChildCount = node.childrenIds.length - visibleChildIds.length;
      const positionedChildren: PositionedNode[] = [];

      if (visibleChildIds.length > 0) {
        const totalW =
          visibleChildIds.reduce((sum, cid) => sum + (widthCache.get(cid) ?? NODE_WIDTH), 0) +
          H_GAP * (visibleChildIds.length - 1);
        let cursorX = centerX - totalW / 2;

        for (const cid of visibleChildIds) {
          const cw = widthCache.get(cid) ?? NODE_WIDTH;
          const childPos = placeSubtree(cid, cursorX + cw / 2, depthLevel + 1);
          if (childPos) positionedChildren.push(childPos);
          cursorX += cw + H_GAP;
        }
      }

      const placed: PositionedNode = {
        ...node,
        x: centerX,
        y: depthLevel * (NODE_HEIGHT + V_GAP),
        visibleChildren: positionedChildren,
        hiddenChildCount,
      };
      positionedList.push(placed);
      positionedById.set(node.id, placed);
      return placed;
    }

    // Place each root (multiple roots appear side by side when viewing "All Iterations" in IDS)
    let forestX = 0;
    for (const rootId of rootIds) {
      if (!includedIds.has(rootId)) continue;
      const rw = measureWidth(rootId);
      placeSubtree(rootId, forestX + rw / 2, 0);
      forestX += rw + H_GAP * 3;
    }

    const edgeList: {
      from: PositionedNode;
      to: PositionedNode;
      isSolution: boolean;
      isActive: boolean;
      isPruned: boolean;
    }[] = [];

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const node of positionedList) {
      minX = Math.min(minX, node.x - NODE_WIDTH / 2);
      maxX = Math.max(maxX, node.x + NODE_WIDTH / 2);
      minY = Math.min(minY, node.y);
      maxY = Math.max(maxY, node.y + NODE_HEIGHT);

      for (const child of node.visibleChildren) {
        edgeList.push({
          from: node,
          to: child,
          isSolution: node.inSolutionPath && child.inSolutionPath,
          isActive: child.isActiveCursor || node.isActiveCursor,
          isPruned: child.status === 'pruned' || child.status === 'cutoff',
        });
      }
    }

    if (!Number.isFinite(minX)) {
      minX = 0;
      maxX = 400;
      minY = 0;
      maxY = 200;
    }

    return {
      laidOutNodes: positionedList,
      edges: edgeList,
      bounds: { minX, maxX, minY, maxY },
      totalNodeCount: nodesMap.size,
      truncatedByDisplayLimit: truncated,
    };
  }, [nodesMap, rootIds, collapsedIds, maxVisibleNodes, maxDisplayDepth]);

  const fitTreeToScreen = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const treeW = Math.max(180, bounds.maxX - bounds.minX + 80);
    const treeH = Math.max(140, bounds.maxY - bounds.minY + 80);
    const nextZoom = Math.max(0.25, Math.min(1.25, Math.min(rect.width / treeW, rect.height / treeH)));

    const centeredX = (rect.width - (bounds.maxX - bounds.minX) * nextZoom) / 2 - bounds.minX * nextZoom;
    const centeredY = 32 - bounds.minY * nextZoom;

    onZoomChange(Number(nextZoom.toFixed(2)));
    setPan({ x: centeredX, y: centeredY });
  }, [bounds, onZoomChange]);

  useEffect(() => {
    fitTreeToScreen();
  }, [fitSignal, fitTreeToScreen]);

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if ((e.target as HTMLElement).closest('[data-tree-interactive="true"]')) return;
    setDragging(true);
    dragOrigin.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!dragging) return;
    setPan({
      x: dragOrigin.current.panX + (e.clientX - dragOrigin.current.x),
      y: dragOrigin.current.panY + (e.clientY - dragOrigin.current.y),
    });
  }

  function handlePointerUp() {
    setDragging(false);
  }

  function handleWheel(e: React.WheelEvent<SVGSVGElement>) {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    const next = Math.max(0.2, Math.min(2.2, Number((zoom * factor).toFixed(2))));
    onZoomChange(next);
  }

  return (
    <div
      ref={containerRef}
      className="relative h-[500px] sm:h-[580px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-950 select-none"
    >
      {/* Subtle architectural grid backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(148, 163, 184, 0.45) 1px, transparent 0)',
          backgroundSize: '24px 24px',
        }}
      />

      {truncatedByDisplayLimit && (
        <div className="absolute top-3 left-3 z-20 rounded-lg border border-amber-400/40 bg-amber-950/90 px-3 py-1.5 text-xs text-amber-100">
          Displaying {laidOutNodes.length} of {totalNodeCount} generated nodes for readability.
          Adjust display limit or click nodes to collapse/expand branches.
        </div>
      )}

      {isBacktracking && (
        <div className="absolute top-3 right-3 z-20 rounded-lg border border-violet-400/50 bg-violet-950/90 px-3 py-1.5 text-xs font-semibold text-violet-100">
          Backtracking to ancestor branch
        </div>
      )}

      {laidOutNodes.length === 0 ? (
        <div className="flex h-full items-center justify-center p-6 text-center text-sm text-slate-400">
          Click <strong className="mx-1 text-white">Start Search</strong> to generate and animate
          the real Python search tree.
        </div>
      ) : (
        <svg
          className={`h-full w-full ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onWheel={handleWheel}
        >
          <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
            {/* Edges */}
            {edges.map((edge) => {
              const x1 = edge.from.x;
              const y1 = edge.from.y + NODE_HEIGHT;
              const x2 = edge.to.x;
              const y2 = edge.to.y;
              const midY = (y1 + y2) / 2;
              const d = `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;

              const stroke = edge.isSolution
                ? '#f59e0b'
                : edge.isActive
                ? '#38bdf8'
                : edge.isPruned
                ? '#fb7185'
                : '#475569';

              const strokeWidth = edge.isSolution ? 3 : edge.isActive ? 2.5 : 1.5;

              return (
                <g key={`${edge.from.id}-${edge.to.id}`}>
                  <path
                    d={d}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    strokeDasharray={edge.isPruned ? '4 4' : undefined}
                    className="transition-colors duration-200"
                  />
                  {zoom >= 0.65 && edge.to.action && edge.to.action !== 'Initial State' && (
                    <text
                      x={(x1 + x2) / 2}
                      y={midY - 4}
                      textAnchor="middle"
                      fontSize="9"
                      fill="#94a3b8"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {edge.to.action.replace('Move Disk ', 'D').replace(' from ', ':').replace(' to ', '→')}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Nodes */}
            {laidOutNodes.map((node) => {
              const style = STATUS_STYLES[node.status];
              const isSelected = selectedNodeId === node.id;
              const x = node.x - NODE_WIDTH / 2;
              const y = node.y;
              const hasChildren = node.childrenIds.length > 0;
              const isCollapsed = collapsedIds.has(node.id);

              return (
                <g
                  key={node.id}
                  data-tree-interactive="true"
                  transform={`translate(${x}, ${y})`}
                  onClick={() => onSelectNode(node.id)}
                  className="cursor-pointer"
                >
                  {/* Active cursor outer ring */}
                  {node.isActiveCursor && (
                    <rect
                      x={-4}
                      y={-4}
                      width={NODE_WIDTH + 8}
                      height={NODE_HEIGHT + 8}
                      rx={12}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth={2.5}
                    />
                  )}

                  {/* Selected ring */}
                  {isSelected && (
                    <rect
                      x={-3}
                      y={-3}
                      width={NODE_WIDTH + 6}
                      height={NODE_HEIGHT + 6}
                      rx={11}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                  )}

                  <rect
                    width={NODE_WIDTH}
                    height={NODE_HEIGHT}
                    rx={8}
                    fill={style.fill}
                    stroke={style.stroke}
                    strokeWidth={node.inSolutionPath || node.status === 'goal' ? 2.5 : 1.5}
                  />

                  {/* Node ID + Depth */}
                  <text
                    x={8}
                    y={15}
                    fontSize="10"
                    fontWeight="700"
                    fill={style.sub}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {node.id} · d={node.depth}
                  </text>

                  {/* Status dot/pill label inside node */}
                  <rect
                    x={NODE_WIDTH - 46}
                    y={5}
                    width={40}
                    height={14}
                    rx={4}
                    fill={style.badgeBg}
                  />
                  <text
                    x={NODE_WIDTH - 26}
                    y={15}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="700"
                    fill={style.badgeText}
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {node.rawStatusLabel}
                  </text>

                  {/* State tuple text */}
                  <text
                    x={NODE_WIDTH / 2}
                    y={38}
                    textAnchor="middle"
                    fontSize="14"
                    fontWeight="700"
                    fill={style.text}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {node.state}
                  </text>

                  {/* Short Action footer */}
                  <text
                    x={NODE_WIDTH / 2}
                    y={52}
                    textAnchor="middle"
                    fontSize="9"
                    fill="#475569"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {node.action.length > 20 ? `${node.action.slice(0, 18)}…` : node.action}
                  </text>

                  {/* Expand / Collapse branch handle */}
                  {hasChildren && (
                    <g
                      transform={`translate(${NODE_WIDTH / 2}, ${NODE_HEIGHT})`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleCollapse(node.id);
                      }}
                    >
                      <circle r={9} fill="#0f172a" stroke="#94a3b8" strokeWidth={1.2} />
                      <text
                        y={3.5}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="700"
                        fill="#ffffff"
                      >
                        {isCollapsed ? '+' : '−'}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        </svg>
      )}
    </div>
  );
}
