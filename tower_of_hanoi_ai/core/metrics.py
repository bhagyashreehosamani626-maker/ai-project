"""Performance measurement and structured result formatting for AI search algorithms."""

from typing import Any, Dict, List, Optional, Tuple
from core.state import optimal_move_count, total_state_space_size


def build_search_result(
    *,
    algorithm: str,
    algorithm_name: str,
    num_disks: int,
    initial_state: Tuple[str, ...],
    goal_state: Tuple[str, ...],
    solution_found: bool,
    moves: List[Dict[str, Any]],
    expanded_states: int,
    generated_states: int,
    execution_time_ms: float,
    peak_frontier_size: int,
    max_depth_reached: int = 0,
    limit_reached: bool = False,
    status_message: str = "",
    extra: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Build a standardized JSON-serializable result dictionary for an AI search run."""
    opt_moves = optimal_move_count(num_disks)
    total_moves = len(moves)
    is_optimal = solution_found and (total_moves == opt_moves)

    numbered_moves = []
    for idx, move in enumerate(moves, start=1):
        numbered_moves.append(
            {
                "step": idx,
                "disk": move["disk"],
                "from": move["from"],
                "to": move["to"],
                "description": move["description"],
                "state": move["state"],
            }
        )

    if not status_message:
        if solution_found:
            status_message = (
                "Optimal solution found"
                if is_optimal
                else f"Valid non-optimal solution found ({total_moves} vs {opt_moves} optimal)"
            )
        elif limit_reached:
            status_message = "Search state limit reached before finding goal"
        else:
            status_message = "Goal state unreachable"

    payload: Dict[str, Any] = {
        "algorithm": algorithm,
        "algorithm_name": algorithm_name,
        "num_disks": num_disks,
        "initial_state": list(initial_state),
        "goal_state": list(goal_state),
        "solution_found": solution_found,
        "optimal": is_optimal,
        "optimal_moves": opt_moves,
        "state_space_size": total_state_space_size(num_disks),
        "total_moves": total_moves,
        "expanded_states": expanded_states,
        "generated_states": generated_states,
        "execution_time_ms": round(execution_time_ms, 3),
        "peak_frontier_size": peak_frontier_size,
        "max_depth_reached": max_depth_reached,
        "limit_reached": limit_reached,
        "status_message": status_message,
        "moves": numbered_moves,
    }
    if extra:
        payload.update(extra)
    return payload
