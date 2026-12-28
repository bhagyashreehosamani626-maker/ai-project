"""Unit tests for Depth-First Search (DFS) Tower of Hanoi solver."""

from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from algorithms.dfs import solve_dfs
from tests.test_moves import verify_solution_sequence


class TestDFS(unittest.TestCase):
    def test_dfs_3_disks_valid(self):
        result = solve_dfs(3)
        self.assertTrue(result["solution_found"])
        self.assertGreaterEqual(result["total_moves"], 7)
        self.assertGreater(result["expanded_states"], 0)
        self.assertGreaterEqual(result["peak_frontier_size"], 1)
        verify_solution_sequence(3, result["initial_state"], result["goal_state"], result["moves"])

    def test_dfs_4_disks_valid(self):
        result = solve_dfs(4)
        self.assertTrue(result["solution_found"])
        self.assertGreaterEqual(result["total_moves"], 15)
        verify_solution_sequence(4, result["initial_state"], result["goal_state"], result["moves"])

    def test_dfs_5_disks_valid(self):
        result = solve_dfs(5)
        self.assertTrue(result["solution_found"])
        self.assertGreaterEqual(result["total_moves"], 31)
        verify_solution_sequence(5, result["initial_state"], result["goal_state"], result["moves"])

    def test_dfs_already_solved(self):
        result = solve_dfs(3, initial_state=("C", "C", "C"), goal_state=("C", "C", "C"))
        self.assertTrue(result["solution_found"])
        self.assertEqual(result["total_moves"], 0)
        self.assertEqual(result["moves"], [])


if __name__ == "__main__":
    unittest.main()
