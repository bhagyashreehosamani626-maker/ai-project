"""
Depth-First Search (DFS) solver for the Tower of Hanoi puzzle.

Uses an explicit LIFO stack with a visited set to explore one branch deeply
before backtracking. Guarantees termination on the finite 3^n state space,
though the returned path is not guaranteed to be the shortest.

Successor Ordering:
`generate_valid_moves` emits successors in rod order (A->B, A->C, B->A, B->C, C->A, C->B).
Successors are pushed onto the stack in reverse order so that the earliest
lexicographical move is popped and explored first.
"""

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


def solve_dfs(
    num_disks: int,
    initial_state: Optional[Tuple[str, ...]] = None,
    goal_state: Optional[Tuple[str, ...]] = None,
    max_states: int = 250_000,
    record_events: bool = False,
    max_events: int = 3000,
) -> Dict[str, Any]:
    """Solve Tower of Hanoi using iterative stack-based Depth-First Search (DFS)."""
    start_state = initial_state if initial_state is not None else create_initial_state(num_disks)
    target_state = goal_state if goal_state is not None else create_goal_state(num_disks)

    start_time = time.perf_counter()
    tracer = SearchTracer(algorithm="DFS", enabled=record_events, max_events=max_events)

    root_id = tracer.next_node_id(parent_id=None)

    # 1. Push initial state onto the LIFO stack
    stack: List[Tuple[Tuple[str, ...], int, str]] = [(start_state, 0, root_id)]
    visited = {start_state}
    parent: Dict[Tuple[str, ...], Tuple[Optional[Tuple[str, ...]], Optional[Dict[str, Any]]]] = {
        start_state: (None, None)
    }

    expanded_states = 0
    generated_states = 1
    peak_frontier_size = 1
    max_depth_reached = 0
    limit_reached = False
    solution_found = False
    goal_node_id: Optional[str] = None
    prev_expanded_depth = -1
    prev_expanded_node_id: Optional[str] = None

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

    while stack:
        peak_frontier_size = max(peak_frontier_size, len(stack))

        # 2. Pop the deepest frontier state
        current_state, depth, current_node_id = stack.pop()

        # Detect backtracking when stack unwinds to a sibling or shallower ancestor branch
        if prev_expanded_node_id is not None and depth <= prev_expanded_depth:
            tracer.emit(
                node_id=prev_expanded_node_id,
                parent_id=tracer.parent_map.get(prev_expanded_node_id),
                state=current_state,
                depth=depth,
                action=f"Backtrack to depth {depth}",
                event_type="backtrack",
                frontier_size=len(stack),
                expanded_count=expanded_states,
                generated_count=generated_states,
                explored_states_count=expanded_states,
                max_depth_so_far=max_depth_reached,
                note=f"Backtracking to node {current_node_id} at depth {depth}",
            )

        expanded_states += 1
        max_depth_reached = max(max_depth_reached, depth)
        prev_expanded_depth = depth
        prev_expanded_node_id = current_node_id

        tracer.emit(
            node_id=current_node_id,
            parent_id=tracer.parent_map.get(current_node_id),
            state=current_state,
            depth=depth,
            action="Expand state",
            event_type="expanded",
            frontier_size=len(stack),
            expanded_count=expanded_states,
            generated_count=generated_states,
            explored_states_count=expanded_states,
            max_depth_so_far=max_depth_reached,
        )

        # 3. Check whether current state is the goal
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
                frontier_size=len(stack),
                expanded_count=expanded_states,
                generated_count=generated_states,
                explored_states_count=expanded_states,
                max_depth_so_far=max_depth_reached,
            )
            break

        if expanded_states >= max_states:
            limit_reached = True
            break

        # 4. Generate legal successor states in documented order
        successors = generate_valid_moves(current_state)
        unvisited_to_push: List[Tuple[Tuple[str, ...], int, str, Dict[str, Any]]] = []

        for move_info, next_state in successors:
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
                frontier_size=len(stack),
                expanded_count=expanded_states,
                generated_count=generated_states,
                explored_states_count=expanded_states,
                max_depth_so_far=max_depth_reached,
            )

            if next_state not in visited:
                visited.add(next_state)
                parent[next_state] = (current_state, move_info)
                unvisited_to_push.append((next_state, depth + 1, child_id, move_info))
            else:
                tracer.emit(
                    node_id=child_id,
                    parent_id=current_node_id,
                    state=next_state,
                    depth=depth + 1,
                    action=action_desc,
                    event_type="skipped_duplicate",
                    frontier_size=len(stack),
                    expanded_count=expanded_states,
                    generated_count=generated_states,
                    explored_states_count=expanded_states,
                    max_depth_so_far=max_depth_reached,
                    note="Skipped: state already visited",
                )

        # Push in reverse order so the earliest documented unvisited successor is popped first
        for next_state, next_depth, child_id, move_info in reversed(unvisited_to_push):
            stack.append((next_state, next_depth, child_id))
            tracer.emit(
                node_id=child_id,
                parent_id=current_node_id,
                state=next_state,
                depth=next_depth,
                action=str(move_info["description"]),
                event_type="frontier_added",
                frontier_size=len(stack),
                expanded_count=expanded_states,
                generated_count=generated_states,
                explored_states_count=expanded_states,
                max_depth_so_far=max_depth_reached,
            )

        peak_frontier_size = max(peak_frontier_size, len(stack))

    elapsed_ms = (time.perf_counter() - start_time) * 1000.0
    moves = _reconstruct_path(parent, target_state) if solution_found else []

    extra: Optional[Dict[str, Any]] = None
    if record_events:
        tracer.finalize_solution_nodes(goal_node_id)
        extra = {"search_trace": tracer.to_payload()}

    return build_search_result(
        algorithm="DFS",
        algorithm_name="Depth-First Search (DFS)",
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
