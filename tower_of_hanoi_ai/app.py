"""
Flask REST API and web server for AI-Based Tower of Hanoi Puzzle Solver.
Run locally in VS Code via: python app.py
"""

from pathlib import Path
import sys
from flask import Flask, jsonify, render_template, request

ROOT_DIR = Path(__file__).resolve().parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from algorithms.bfs import solve_bfs
from algorithms.dfs import solve_dfs
from algorithms.ids import solve_ids
from core.state import MAX_DISKS, MIN_DISKS, create_goal_state, create_initial_state, optimal_move_count

app = Flask(__name__)

SOLVERS = {
    "BFS": solve_bfs,
    "DFS": solve_dfs,
    "IDS": solve_ids,
}

ALGORITHM_METADATA = [
    {
        "id": "BFS",
        "name": "Breadth-First Search (BFS)",
        "data_structure": "FIFO Queue (collections.deque) + Visited Set",
        "complete": True,
        "optimal": True,
        "time_complexity": "O(b^d)",
        "space_complexity": "O(b^d)",
        "summary": (
            "Explores all states at depth d before moving to depth d+1. "
            "Always returns a shortest solution for unit-cost moves, at the cost of high memory growth."
        ),
    },
    {
        "id": "DFS",
        "name": "Depth-First Search (DFS)",
        "data_structure": "LIFO Stack + Visited Set",
        "complete": True,
        "optimal": False,
        "time_complexity": "O(3^n) in finite state space",
        "space_complexity": "O(3^n) with visited set / O(bm) tree",
        "summary": (
            "Explores a single branch deeply using documented successor ordering (A->B->C) "
            "before backtracking. Finds a valid path quickly but does not guarantee minimum moves."
        ),
    },
    {
        "id": "IDS",
        "name": "Iterative Deepening Search (IDS)",
        "data_structure": "Repeated Depth-Limited DFS + Active Path Set",
        "complete": True,
        "optimal": True,
        "time_complexity": "O(b^d)",
        "space_complexity": "O(b * d)",
        "summary": (
            "Runs depth-limited DFS repeatedly with limits 0, 1, 2, ... "
            "Combines linear memory with guaranteed optimal paths for equal-cost moves."
        ),
    },
]


def _parse_disks_and_limit(data: dict) -> tuple[int, int]:
    if not isinstance(data, dict):
        raise ValueError("Request body must be a JSON object.")

    raw_disks = data.get("num_disks")
    if raw_disks is None or isinstance(raw_disks, bool):
        raise ValueError("Field 'num_disks' is required.")

    try:
        num_disks = int(raw_disks)
    except (TypeError, ValueError) as exc:
        raise ValueError("'num_disks' must be an integer.") from exc

    if num_disks < MIN_DISKS or num_disks > MAX_DISKS:
        raise ValueError(f"'num_disks' must be between {MIN_DISKS} and {MAX_DISKS}.")

    raw_limit = data.get("max_states", 250_000)
    try:
        max_states = int(raw_limit)
    except (TypeError, ValueError) as exc:
        raise ValueError("'max_states' must be an integer.") from exc

    if max_states < 100 or max_states > 1_000_000:
        raise ValueError("'max_states' must be between 100 and 1,000,000.")

    return num_disks, max_states


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "service": "tower-of-hanoi-ai-flask"})


@app.route("/api/algorithms", methods=["GET"])
def get_algorithms():
    return jsonify({"algorithms": ALGORITHM_METADATA})


@app.route("/api/solve", methods=["POST"])
def api_solve():
    data = request.get_json(silent=True)
    try:
        num_disks, max_states = _parse_disks_and_limit(data)
        algorithm = str(data.get("algorithm", "")).strip().upper()
        if algorithm not in SOLVERS:
            return (
                jsonify({"error": "Invalid 'algorithm'. Must be one of: BFS, DFS, IDS."}),
                400,
            )
        record_events = bool(data.get("record_events", False))
        raw_max_events = data.get("max_events", 3000)
        try:
            max_events = max(100, min(10000, int(raw_max_events)))
        except (TypeError, ValueError):
            max_events = 3000

        result = SOLVERS[algorithm](
            num_disks=num_disks,
            max_states=max_states,
            record_events=record_events,
            max_events=max_events,
        )
        return jsonify(result)
    except ValueError as err:
        return jsonify({"error": str(err)}), 400


@app.route("/api/search-tree", methods=["POST"])
def api_search_tree():
    data = request.get_json(silent=True)
    try:
        num_disks, max_states = _parse_disks_and_limit(data)
        algorithm = str(data.get("algorithm", "")).strip().upper()
        if algorithm not in SOLVERS:
            return (
                jsonify({"error": "Invalid 'algorithm'. Must be one of: BFS, DFS, IDS."}),
                400,
            )
        raw_max_events = data.get("max_events", 3000)
        try:
            max_events = max(100, min(10000, int(raw_max_events)))
        except (TypeError, ValueError):
            max_events = 3000

        result = SOLVERS[algorithm](
            num_disks=num_disks,
            max_states=max_states,
            record_events=True,
            max_events=max_events,
        )
        return jsonify(result)
    except ValueError as err:
        return jsonify({"error": str(err)}), 400


@app.route("/api/compare", methods=["POST"])
def api_compare():
    data = request.get_json(silent=True)
    try:
        num_disks, max_states = _parse_disks_and_limit(data)
        initial_state = create_initial_state(num_disks)
        goal_state = create_goal_state(num_disks)

        results = [
            SOLVERS[key](
                num_disks=num_disks,
                initial_state=initial_state,
                goal_state=goal_state,
                max_states=max_states,
            )
            for key in ("BFS", "DFS", "IDS")
        ]
        return jsonify(
            {
                "num_disks": num_disks,
                "initial_state": list(initial_state),
                "goal_state": list(goal_state),
                "optimal_moves": optimal_move_count(num_disks),
                "max_states": max_states,
                "results": results,
            }
        )
    except ValueError as err:
        return jsonify({"error": str(err)}), 400


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
