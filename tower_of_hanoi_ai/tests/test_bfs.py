"""Unit tests for Breadth-First Search (BFS) Tower of Hanoi solver."""

from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from algorithms.bfs import solve_bfs
from tests.test_moves import verify_solution_sequence


class TestBFS(unittest.TestCase):
    def test_bfs_3_disks_optimal(self):
        result = solve_bfs(3)
        self.assertTrue(result["solution_found"])
        self.assertTrue(result["optimal"])
        self.assertEqual(result["total_moves"], 7)
        self.assertGreater(result["expanded_states"], 0)
        self.assertGreater(result["generated_states"], 0)
        self.assertGreaterEqual(result["peak_frontier_size"], 1)
        verify_solution_sequence(3, result["initial_state"], result["goal_state"], result["moves"])

    def test_bfs_4_disks_optimal(self):
        result = solve_bfs(4)
        self.assertTrue(result["solution_found"])
        self.assertTrue(result["optimal"])
        self.assertEqual(result["total_moves"], 15)
        verify_solution_sequence(4, result["initial_state"], result["goal_state"], result["moves"])

    def test_bfs_5_disks_optimal(self):
        result = solve_bfs(5)
        self.assertTrue(result["solution_found"])
        self.assertTrue(result["optimal"])
        self.assertEqual(result["total_moves"], 31)
        verify_solution_sequence(5, result["initial_state"], result["goal_state"], result["moves"])

    def test_bfs_already_solved(self):
        result = solve_bfs(3, initial_state=("C", "C", "C"), goal_state=("C", "C", "C"))
        self.assertTrue(result["solution_found"])
        self.assertEqual(result["total_moves"], 0)
        self.assertEqual(result["moves"], [])
        self.assertEqual(result["expanded_states"], 1)


if __name__ == "__main__":
    unittest.main()
