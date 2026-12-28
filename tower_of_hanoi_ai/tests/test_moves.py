"""Unit tests for Tower of Hanoi state representation and legal move generation."""

from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from core.moves import apply_move, generate_valid_moves, get_top_disks, is_valid_move
from core.state import (
    create_goal_state,
    create_initial_state,
    is_goal_state,
    optimal_move_count,
)


def verify_solution_sequence(num_disks: int, initial_state, goal_state, moves) -> None:
    """Helper assertion verifying every move is legal and reaches the goal state."""
    current = tuple(initial_state)
    for move in moves:
        valid, reason = is_valid_move(current, move["from"], move["to"])
        if not valid:
            raise AssertionError(f"Illegal move {move}: {reason}")
        current, info = apply_move(current, move["from"], move["to"])
        assert info["disk"] == move["disk"], "Moved disk mismatch"
        assert tuple(move["state"]) == current, "Recorded state mismatch"

        # Ensure invariant: on every rod, disks are strictly ordered smaller on top
        for rod in ("A", "B", "C"):
            disks_on_rod = [i for i, r in enumerate(current) if r == rod]
            assert disks_on_rod == sorted(disks_on_rod)

    assert is_goal_state(current, tuple(goal_state)), (
        f"Final state {current} does not match goal {goal_state}"
    )


class TestMovesAndState(unittest.TestCase):
    def test_initial_and_goal_states(self):
        self.assertEqual(create_initial_state(3), ("A", "A", "A"))
        self.assertEqual(create_goal_state(3), ("C", "C", "C"))
        self.assertEqual(optimal_move_count(3), 7)
        self.assertEqual(optimal_move_count(4), 15)
        self.assertEqual(optimal_move_count(5), 31)

    def test_invalid_disk_counts(self):
        with self.assertRaises(ValueError):
            create_initial_state(0)
        with self.assertRaises(ValueError):
            create_initial_state(11)
        self.assertEqual(len(create_initial_state(10)), 10)

    def test_top_disks_and_legal_moves(self):
        state = ("A", "A", "A")
        self.assertEqual(get_top_disks(state), {"A": 0, "B": None, "C": None})
        successors = generate_valid_moves(state)
        self.assertEqual(len(successors), 2)
        self.assertEqual(successors[0][1], ("B", "A", "A"))
        self.assertEqual(successors[1][1], ("C", "A", "A"))

    def test_disallow_larger_on_smaller(self):
        # Disk 1 on B, Disk 2 and 3 on A -> Disk 2 cannot move onto B
        state = ("B", "A", "A")
        valid, _ = is_valid_move(state, "A", "B")
        self.assertFalse(valid)
        valid_c, _ = is_valid_move(state, "A", "C")
        self.assertTrue(valid_c)
        with self.assertRaises(ValueError):
            apply_move(state, "A", "B")


if __name__ == "__main__":
    unittest.main()
