"""
CLI JSON bridge for executing the Python Tower of Hanoi AI search algorithms.
Used by the Node/Express API gateway and command-line testing.
"""

import argparse
import json
import sys
from pathlib import Path

# Ensure tower_of_hanoi_ai root is on sys.path
ROOT_DIR = Path(__file__).resolve().parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from algorithms.bfs import solve_bfs
from algorithms.dfs import solve_dfs
from algorithms.ids import solve_ids
from core.state import MAX_DISKS, MIN_DISKS, create_goal_state, create_initial_state, optimal_move_count

ALGO_MAP = {
    "BFS": solve_bfs,
    "DFS": solve_dfs,
    "IDS": solve_ids,
}


def run_solve(
    num_disks: int,
    algorithm: str,
    max_states: int,
    record_events: bool = False,
    max_events: int = 3000,
) -> dict:
    algo_key = algorithm.strip().upper()
    if algo_key not in ALGO_MAP:
        raise ValueError(f"Unsupported algorithm '{algorithm}'. Choose BFS, DFS, or IDS.")
    solver = ALGO_MAP[algo_key]
    return solver(
        num_disks=num_disks,
        max_states=max_states,
        record_events=record_events,
        max_events=max_events,
    )


def run_compare(num_disks: int, max_states: int) -> dict:
    initial_state = create_initial_state(num_disks)
    goal_state = create_goal_state(num_disks)

    results = []
    for algo_key in ("BFS", "DFS", "IDS"):
        res = ALGO_MAP[algo_key](
            num_disks=num_disks,
            initial_state=initial_state,
            goal_state=goal_state,
            max_states=max_states,
        )
        results.append(res)

    return {
        "num_disks": num_disks,
        "initial_state": list(initial_state),
        "goal_state": list(goal_state),
        "optimal_moves": optimal_move_count(num_disks),
        "max_states": max_states,
        "results": results,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Tower of Hanoi AI Solver CLI")
    parser.add_argument("action", choices=["solve", "compare"])
    parser.add_argument("--disks", type=int, required=True)
    parser.add_argument("--algorithm", type=str, default="BFS")
    parser.add_argument("--max-states", type=int, default=250_000)
    parser.add_argument("--record-events", action="store_true")
    parser.add_argument("--max-events", type=int, default=3000)

    args = parser.parse_args()

    if args.disks < MIN_DISKS or args.disks > MAX_DISKS:
        print(
            json.dumps({"error": f"Number of disks must be between {MIN_DISKS} and {MAX_DISKS}."})
        )
        sys.exit(1)

    try:
        if args.action == "solve":
            output = run_solve(
                args.disks,
                args.algorithm,
                args.max_states,
                record_events=args.record_events,
                max_events=args.max_events,
            )
        else:
            output = run_compare(args.disks, args.max_states)
        print(json.dumps(output))
    except Exception as exc:
        print(json.dumps({"error": str(exc)}))
        sys.exit(1)


if __name__ == "__main__":
    main()
