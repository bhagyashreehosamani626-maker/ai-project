"""
Iterative Deepening Search (IDS) solver for the Tower of Hanoi puzzle.

Combines the space efficiency of depth-limited DFS with the completeness and
optimality of BFS (for unit-cost moves) by running depth_limited_search with
increasing depth limits: 0, 1, 2, ...
"""

import sys
import time
from typing import Any, Dict, List, Optional, Set, Tuple

from core.metrics import build_search_result
from core.moves import generate_valid_moves
from core.state import create_goal_state, create_initial_state, is_goal_state
from core.trace import SearchTracer

if sys.getrecursionlimit() < 2500:
    sys.setrecursionlimit(2500)


class _SearchStats:
    """Mutable counters shared across depth-limited search iterations."""

    def __init__(self, max_states: int) -> None:
        self.max_states = max_states
        self.expanded_states = 0
        self.generated_states = 0
        self.max_recursion_depth = 0
        self.limit_reached = False
        self.distinct_explored: Set[Tuple[str, ...]] = set()
        self.goal_node_id: Optional[str] = None


def depth_limited_search(
    state: Tuple[str, ...],
    goal_state: Tuple[str, ...],
    limit: int,
    depth: int,
    path_set: Set[Tuple[str, ...]],
    move_path: List[Dict[str, Any]],
    stats: _SearchStats,
    tracer: Optional[SearchTracer] = None,
    node_id: str = "N0",
    parent_id: Optional[str] = None,
    iteration: int = 0,
    iter_counters: Optional[Dict[str, int]] = None,
) -> Tuple[str, List[Dict[str, Any]]]:
    """
    Perform depth-limited DFS up to `limit`.

    Returns:
      ("found", solution_moves)   if goal is reached
      ("cutoff", [])              if search was cut off by the depth limit
      ("failure", [])             if no goal exists along this branch
      ("limit_reached", [])       if the safety state expansion budget was reached
    """
    stats.expanded_states += 1
    stats.max_recursion_depth = max(stats.max_recursion_depth, depth)
    stats.distinct_explored.add(state)
    if iter_counters is not None:
        iter_counters["expanded"] += 1

    if tracer is not None:
        tracer.emit(
            node_id=node_id,
            parent_id=parent_id,
            state=state,
            depth=depth,
            action="Expand state",
            event_type="expanded",
            iteration=iteration,
            frontier_size=depth + 1,
            expanded_count=stats.expanded_states,
            generated_count=stats.generated_states,
            explored_states_count=len(stats.distinct_explored),
            max_depth_so_far=stats.max_recursion_depth,
        )

    if is_goal_state(state, goal_state):
        stats.goal_node_id = node_id
        if tracer is not None:
            tracer.emit(
                node_id=node_id,
                parent_id=parent_id,
                state=state,
                depth=depth,
                action="Goal State Reached",
                event_type="goal_found",
                iteration=iteration,
                frontier_size=depth + 1,
                expanded_count=stats.expanded_states,
                generated_count=stats.generated_states,
                explored_states_count=len(stats.distinct_explored),
                max_depth_so_far=stats.max_recursion_depth,
            )
        return "found", list(move_path)

    if depth >= limit:
        if iter_counters is not None:
            iter_counters["cutoffs"] += 1
        if tracer is not None:
            tracer.emit(
                node_id=node_id,
                parent_id=parent_id,
                state=state,
                depth=depth,
                action=f"Depth limit {limit} reached",
                event_type="depth_cutoff",
                iteration=iteration,
                frontier_size=depth + 1,
                expanded_count=stats.expanded_states,
                generated_count=stats.generated_states,
                explored_states_count=len(stats.distinct_explored),
                max_depth_so_far=stats.max_recursion_depth,
                note=f"Cutoff at depth {limit}",
            )
        return "cutoff", []

    if stats.expanded_states >= stats.max_states:
        stats.limit_reached = True
        return "limit_reached", []

    cutoff_occurred = False

    for move_info, next_state in generate_valid_moves(state):
        stats.generated_states += 1
        if iter_counters is not None:
            iter_counters["generated"] += 1

        child_id = tracer.next_node_id(parent_id=node_id) if tracer is not None else ""
        action_desc = str(move_info["description"])

        if tracer is not None:
            tracer.emit(
                node_id=child_id,
                parent_id=node_id,
                state=next_state,
                depth=depth + 1,
                action=action_desc,
                event_type="generated",
                iteration=iteration,
                frontier_size=depth + 1,
                expanded_count=stats.expanded_states,
                generated_count=stats.generated_states,
                explored_states_count=len(stats.distinct_explored),
                max_depth_so_far=stats.max_recursion_depth,
            )

        # Prevent cycles along the active recursion path (no global visited set across iterations)
        if next_state in path_set:
            if tracer is not None:
                tracer.emit(
                    node_id=child_id,
                    parent_id=node_id,
                    state=next_state,
                    depth=depth + 1,
                    action=action_desc,
                    event_type="skipped_duplicate",
                    iteration=iteration,
                    frontier_size=depth + 1,
                    expanded_count=stats.expanded_states,
                    generated_count=stats.generated_states,
                    explored_states_count=len(stats.distinct_explored),
                    max_depth_so_far=stats.max_recursion_depth,
                    note="Skipped: cycle on active recursion path",
                )
            continue

        path_set.add(next_state)
        move_path.append(move_info)

        if tracer is not None:
            tracer.emit(
                node_id=child_id,
                parent_id=node_id,
                state=next_state,
                depth=depth + 1,
                action=action_desc,
                event_type="frontier_added",
                iteration=iteration,
                frontier_size=depth + 2,
                expanded_count=stats.expanded_states,
                generated_count=stats.generated_states,
                explored_states_count=len(stats.distinct_explored),
                max_depth_so_far=stats.max_recursion_depth,
            )

        status, result_moves = depth_limited_search(
            state=next_state,
            goal_state=goal_state,
            limit=limit,
            depth=depth + 1,
            path_set=path_set,
            move_path=move_path,
            stats=stats,
            tracer=tracer,
            node_id=child_id,
            parent_id=node_id,
            iteration=iteration,
            iter_counters=iter_counters,
        )

        move_path.pop()
        path_set.remove(next_state)

        if status == "found":
            return "found", result_moves
        if status == "limit_reached":
            return "limit_reached", []
        if status == "cutoff":
            cutoff_occurred = True

        if tracer is not None:
            tracer.emit(
                node_id=node_id,
                parent_id=parent_id,
                state=state,
                depth=depth,
                action=f"Backtrack to depth {depth}",
                event_type="backtrack",
                iteration=iteration,
                frontier_size=depth + 1,
                expanded_count=stats.expanded_states,
                generated_count=stats.generated_states,
                explored_states_count=len(stats.distinct_explored),
                max_depth_so_far=stats.max_recursion_depth,
                note=f"Returned from {child_id} to {node_id}",
            )

    return ("cutoff", []) if cutoff_occurred else ("failure", [])


def solve_ids(
    num_disks: int,
    initial_state: Optional[Tuple[str, ...]] = None,
    goal_state: Optional[Tuple[str, ...]] = None,
    max_states: int = 250_000,
    record_events: bool = False,
    max_events: int = 3000,
) -> Dict[str, Any]:
    """Solve Tower of Hanoi using Iterative Deepening Search (IDS)."""
    start_state = initial_state if initial_state is not None else create_initial_state(num_disks)
    target_state = goal_state if goal_state is not None else create_goal_state(num_disks)

    start_time = time.perf_counter()
    stats = _SearchStats(max_states=max_states)
    tracer = SearchTracer(algorithm="IDS", enabled=record_events, max_events=max_events)

    depth_limit = 0
    solution_found = False
    solution_moves: List[Dict[str, Any]] = []
    iterations_completed = 0
    iterations_summary: List[Dict[str, Any]] = []

    while True:
        stats.generated_states += 1
        path_set = {start_state}
        move_path: List[Dict[str, Any]] = []
        iter_counters = {"expanded": 0, "generated": 1, "cutoffs": 0}

        iter_root_id = tracer.next_node_id(parent_id=None)
        if tracer.enabled:
            tracer.emit(
                node_id=iter_root_id,
                parent_id=None,
                state=start_state,
                depth=0,
                action=f"Iteration {depth_limit} Start (Limit {depth_limit})",
                event_type="generated",
                iteration=depth_limit,
                frontier_size=0,
                expanded_count=stats.expanded_states,
                generated_count=stats.generated_states,
                explored_states_count=len(stats.distinct_explored),
                max_depth_so_far=stats.max_recursion_depth,
            )
            tracer.emit(
                node_id=iter_root_id,
                parent_id=None,
                state=start_state,
                depth=0,
                action=f"Iteration {depth_limit} Start (Limit {depth_limit})",
                event_type="frontier_added",
                iteration=depth_limit,
                frontier_size=1,
                expanded_count=stats.expanded_states,
                generated_count=stats.generated_states,
                explored_states_count=len(stats.distinct_explored),
                max_depth_so_far=stats.max_recursion_depth,
            )

        status, result_moves = depth_limited_search(
            state=start_state,
            goal_state=target_state,
            limit=depth_limit,
            depth=0,
            path_set=path_set,
            move_path=move_path,
            stats=stats,
            tracer=tracer if record_events else None,
            node_id=iter_root_id,
            parent_id=None,
            iteration=depth_limit,
            iter_counters=iter_counters,
        )
        iterations_completed += 1
        iterations_summary.append(
            {
                "iteration": depth_limit,
                "depth_limit": depth_limit,
                "root_node_id": iter_root_id,
                "expanded_nodes": iter_counters["expanded"],
                "generated_nodes": iter_counters["generated"],
                "cutoff_nodes": iter_counters["cutoffs"],
                "status": status,
            }
        )

        if status == "found":
            solution_found = True
            solution_moves = result_moves
            break

        if status == "failure" or status == "limit_reached":
            break

        # Cutoff occurred -> increase depth limit by 1 and repeat
        depth_limit += 1

    elapsed_ms = (time.perf_counter() - start_time) * 1000.0
    peak_memory_depth = stats.max_recursion_depth + 1

    extra: Dict[str, Any] = {"iterations_completed": iterations_completed}
    if record_events:
        tracer.finalize_solution_nodes(stats.goal_node_id)
        extra["search_trace"] = tracer.to_payload(
            extra={"iterations_summary": iterations_summary}
        )

    return build_search_result(
        algorithm="IDS",
        algorithm_name="Iterative Deepening Search (IDS)",
        num_disks=len(start_state),
        initial_state=start_state,
        goal_state=target_state,
        solution_found=solution_found,
        moves=solution_moves,
        expanded_states=stats.expanded_states,
        generated_states=stats.generated_states,
        execution_time_ms=elapsed_ms,
        peak_frontier_size=peak_memory_depth,
        max_depth_reached=stats.max_recursion_depth,
        limit_reached=stats.limit_reached,
        extra=extra,
    )
