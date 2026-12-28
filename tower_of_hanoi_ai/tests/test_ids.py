"""Unit tests for Iterative Deepening Search (IDS) Tower of Hanoi solver."""

from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from algorithms.ids import solve_ids
from tests.test_moves import verify_solution_sequence


class TestIDS(unittest.TestCase):
    def test_ids_3_disks_optimal(self):
        result = solve_ids(3)
        self.assertTrue(result["solution_found"])
        self.assertTrue(result["optimal"])
        self.assertEqual(result["total_moves"], 7)
        self.assertEqual(result["max_depth_reached"], 7)
        self.assertGreater(result["expanded_states"], 0)
        verify_solution_sequence(3, result["initial_state"], result["goal_state"], result["moves"])

    def test_ids_4_disks_optimal(self):
        result = solve_ids(4)
        self.assertTrue(result["solution_found"])
        self.assertTrue(result["optimal"])
        self.assertEqual(result["total_moves"], 15)
        self.assertEqual(result["max_depth_reached"], 15)
        verify_solution_sequence(4, result["initial_state"], result["goal_state"], result["moves"])

    def test_ids_already_solved(self):
        result = solve_ids(3, initial_state=("C", "C", "C"), goal_state=("C", "C", "C"))
        self.assertTrue(result["solution_found"])
        self.assertEqual(result["total_moves"], 0)
        self.assertEqual(result["moves"], [])
        self.assertEqual(result["max_depth_reached"], 0)


if __name__ == "__main__":
    unittest.main()
