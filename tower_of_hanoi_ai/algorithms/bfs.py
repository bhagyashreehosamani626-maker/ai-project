"""
Breadth-First Search (BFS) solver for the Tower of Hanoi puzzle.

Uses a FIFO queue (collections.deque) and a visited set to explore the
state space level by level. Guarantees the shortest path (minimum moves)
when every transition has unit cost.
"""

from collections import deque
import time
from typing import Any, Dict, List, Optional, Tuple

from core.metrics import build_search_result
from core.moves import generate_valid_moves
from core.state import create_goal_state, create_initial_state, is_goal_state
from core.trace import SearchTracer


def _reconstruct_path(
    parent: Dict[Tuple[str, ...], Tuple[Optional[Tuple[str, ...]], Optional[Dict[str, Any]]]],
    goal_state: Tuple[str, ...],
) -> List[Dict[str, Any]]:
    """Reconstruct the move sequence from initial state to goal state."""
    path: List[Dict[str, Any]] = []
    current: Optional[Tuple[str, ...]] = goal_state

    while current is not None:
        prev_state, move_info = parent[current]
        if move_info is not None:
            path.append(move_info)
        current = prev_state

    path.reverse()
    return path


def solve_bfs(
    num_disks: int,
    initial_state: Optional[Tuple[str, ...]] = None,
    goal_state: Optional[Tuple[str, ...]] = None,
    max_states: int = 250_000,
    record_events: bool = False,
    max_events: int = 3000,
) -> Dict[str, Any]:
    """Solve Tower of Hanoi using Breadth-First Search (BFS)."""
    start_state = initial_state if initial_state is not None else create_initial_state(num_disks)
    target_state = goal_state if goal_state is not None else create_goal_state(num_disks)

    start_time = time.perf_counter()
    tracer = SearchTracer(algorithm="BFS", enabled=record_events, max_events=max_events)

    root_id = tracer.next_node_id(parent_id=None)

    # 1. Initialize FIFO queue with initial state, depth 0, and node ID
    queue: deque[Tuple[Tuple[str, ...], int, str]] = deque([(start_state, 0, root_id)])
    # 2. Mark initial state as visited
    visited = {start_state}
    # Parent map stores state -> (parent_state, move_dict)
    parent: Dict[Tuple[str, ...], Tuple[Optional[Tuple[str, ...]], Optional[Dict[str, Any]]]] = {
        start_state: (None, None)
    }

    expanded_states = 0
    generated_states = 1  # Initial state generated
    peak_frontier_size = 1
    max_depth_reached = 0
    limit_reached = False
    solution_found = False
    goal_node_id: Optional[str] = None

    tracer.emit(
        node_id=root_id,
        parent_id=None,
        state=start_state,
        depth=0,
        action="Initial State",
        event_type="generated",
        frontier_size=0,
        expanded_count=0,
        generated_count=1,
        explored_states_count=0,
        max_depth_so_far=0,
    )
    tracer.emit(
        node_id=root_id,
        parent_id=None,
        state=start_state,
        depth=0,
        action="Initial State",
        event_type="frontier_added",
        frontier_size=1,
        expanded_count=0,
        generated_count=1,
        explored_states_count=0,
        max_depth_so_far=0,
    )

    while queue:
        peak_frontier_size = max(peak_frontier_size, len(queue))

        # 3. Pop first state from FIFO queue
        current_state, depth, current_node_id = queue.popleft()
        expanded_states += 1
        max_depth_reached = max(max_depth_reached, depth)

        tracer.emit(
            node_id=current_node_id,
            parent_id=tracer.parent_map.get(current_node_id),
            state=current_state,
            depth=depth,
            action="Expand state",
            event_type="expanded",
            frontier_size=len(queue),
            expanded_count=expanded_states,
            generated_count=generated_states,
            explored_states_count=expanded_states,
            max_depth_so_far=max_depth_reached,
        )

        # 4. Check goal condition
        if is_goal_state(current_state, target_state):
            solution_found = True
            goal_node_id = current_node_id
            tracer.emit(
                node_id=current_node_id,
                parent_id=tracer.parent_map.get(current_node_id),
                state=current_state,
                depth=depth,
                action="Goal State Reached",
                event_type="goal_found",
                frontier_size=len(queue),
                expanded_count=expanded_states,
                generated_count=generated_states,
                explored_states_count=expanded_states,
                max_depth_so_far=max_depth_reached,
            )
            break

        if expanded_states >= max_states:
            limit_reached = True
            break

        # 5. Generate all valid successor states
        for move_info, next_state in generate_valid_moves(current_state):
            generated_states += 1
            child_id = tracer.next_node_id(parent_id=current_node_id)
            action_desc = str(move_info["description"])

            tracer.emit(
                node_id=child_id,
                parent_id=current_node_id,
                state=next_state,
                depth=depth + 1,
                action=action_desc,
                event_type="generated",
                frontier_size=len(queue),
                expanded_count=expanded_states,
                generated_count=generated_states,
                explored_states_count=expanded_states,
                max_depth_so_far=max_depth_reached,
            )

            # 6. Add unexplored states to queue and record parent
            if next_state not in visited:
                visited.add(next_state)
                parent[next_state] = (current_state, move_info)
                queue.append((next_state, depth + 1, child_id))
                tracer.emit(
                    node_id=child_id,
                    parent_id=current_node_id,
                    state=next_state,
                    depth=depth + 1,
                    action=action_desc,
                    event_type="frontier_added",
                    frontier_size=len(queue),
                    expanded_count=expanded_states,
                    generated_count=generated_states,
                    explored_states_count=expanded_states,
                    max_depth_so_far=max_depth_reached,
                )
            else:
                tracer.emit(
                    node_id=child_id,
                    parent_id=current_node_id,
                    state=next_state,
                    depth=depth + 1,
                    action=action_desc,
                    event_type="skipped_duplicate",
                    frontier_size=len(queue),
                    expanded_count=expanded_states,
                    generated_states_count=generated_states,
                    generated_count=generated_states,
                    explored_states_count=expanded_states,
                    max_depth_so_far=max_depth_reached,
                    note="Skipped: state already visited",
                ) if False else tracer.emit(
                    node_id=child_id,
                    parent_id=current_node_id,
                    state=next_state,
                    depth=depth + 1,
                    action=action_desc,
                    event_type="skipped_duplicate",
                    frontier_size=len(queue),
                    expanded_count=expanded_states,
                    generated_count=generated_states,
                    explored_states_count=expanded_states,
                    max_depth_so_far=max_depth_reached,
                    note="Skipped: state already visited",
                )

        peak_frontier_size = max(peak_frontier_size, len(queue))

    elapsed_ms = (time.perf_counter() - start_time) * 1000.0
    moves = _reconstruct_path(parent, target_state) if solution_found else []

    extra: Optional[Dict[str, Any]] = None
    if record_events:
        tracer.finalize_solution_nodes(goal_node_id)
        extra = {"search_trace": tracer.to_payload()}

    return build_search_result(
        algorithm="BFS",
        algorithm_name="Breadth-First Search (BFS)",
        num_disks=len(start_state),
        initial_state=start_state,
        goal_state=target_state,
        solution_found=solution_found,
        moves=moves,
        expanded_states=expanded_states,
        generated_states=generated_states,
        execution_time_ms=elapsed_ms,
        peak_frontier_size=peak_frontier_size,
        max_depth_reached=max_depth_reached,
        limit_reached=limit_reached,
        extra=extra,
    )
