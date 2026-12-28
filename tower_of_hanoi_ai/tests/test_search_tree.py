"""Unit tests for search tree event recording across BFS, DFS, and IDS."""

from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from algorithms.bfs import solve_bfs
from algorithms.dfs import solve_dfs
from algorithms.ids import solve_ids


class TestSearchTreeTrace(unittest.TestCase):
    def test_bfs_trace_events_and_solution_nodes(self):
        res = solve_bfs(3, record_events=True)
        self.assertTrue(res["solution_found"])
        self.assertEqual(res["total_moves"], 7)
        trace = res["search_trace"]
        self.assertGreater(len(trace["events"]), 0)
        self.assertEqual(len(trace["solution_node_ids"]), 8)  # root + 7 moves
        event_types = {ev["event_type"] for ev in trace["events"]}
        self.assertIn("generated", event_types)
        self.assertIn("frontier_added", event_types)
        self.assertIn("expanded", event_types)
        self.assertIn("goal_found", event_types)
        self.assertIn("skipped_duplicate", event_types)

    def test_dfs_trace_events_include_backtrack_or_duplicates(self):
        res = solve_dfs(3, record_events=True)
        self.assertTrue(res["solution_found"])
        trace = res["search_trace"]
        self.assertGreater(len(trace["events"]), 0)
        self.assertGreaterEqual(len(trace["solution_node_ids"]), 8)
        event_types = {ev["event_type"] for ev in trace["events"]}
        self.assertIn("generated", event_types)
        self.assertIn("expanded", event_types)
        self.assertIn("goal_found", event_types)
        self.assertIn("skipped_duplicate", event_types)

    def test_ids_trace_has_separate_iterations_and_cutoffs(self):
        res = solve_ids(2, record_events=True)
        self.assertTrue(res["solution_found"])
        self.assertEqual(res["total_moves"], 3)
        trace = res["search_trace"]
        iterations = trace["iterations_summary"]
        # 2 disks needs 3 moves -> iterations 0, 1, 2 (cutoff), 3 (found)
        self.assertEqual(len(iterations), 4)
        self.assertEqual(iterations[0]["status"], "cutoff")
        self.assertEqual(iterations[-1]["status"], "found")
        event_types = {ev["event_type"] for ev in trace["events"]}
        self.assertIn("depth_cutoff", event_types)
        self.assertIn("goal_found", event_types)
        self.assertEqual(len(trace["solution_node_ids"]), 4)


if __name__ == "__main__":
    unittest.main()
