"""
State-space representation and validation for the Tower of Hanoi puzzle.

A state is represented as a tuple of rod labels ('A', 'B', 'C'), ordered from
the smallest disk (index 0 -> Disk 1) to the largest disk (index n - 1 -> Disk n).
Example for 3 disks:
  Initial state: ('A', 'A', 'A')
  Goal state:    ('C', 'C', 'C')
"""

from typing import Tuple

RODS: Tuple[str, str, str] = ("A", "B", "C")
MIN_DISKS = 1
MAX_DISKS = 10


def create_initial_state(num_disks: int, start_rod: str = "A") -> Tuple[str, ...]:
    """Generate the initial state with all disks stacked on the source rod."""
    if not isinstance(num_disks, int) or num_disks < MIN_DISKS or num_disks > MAX_DISKS:
        raise ValueError(f"Number of disks must be an integer between {MIN_DISKS} and {MAX_DISKS}.")
    if start_rod not in RODS:
        raise ValueError(f"Invalid start rod '{start_rod}'. Must be one of {RODS}.")
    return tuple(start_rod for _ in range(num_disks))


def create_goal_state(num_disks: int, goal_rod: str = "C") -> Tuple[str, ...]:
    """Generate the goal state with all disks stacked on the destination rod."""
    if not isinstance(num_disks, int) or num_disks < MIN_DISKS or num_disks > MAX_DISKS:
        raise ValueError(f"Number of disks must be an integer between {MIN_DISKS} and {MAX_DISKS}.")
    if goal_rod not in RODS:
        raise ValueError(f"Invalid goal rod '{goal_rod}'. Must be one of {RODS}.")
    return tuple(goal_rod for _ in range(num_disks))


def is_goal_state(state: Tuple[str, ...], goal_state: Tuple[str, ...]) -> bool:
    """Return True if the current state matches the goal state."""
    return state == goal_state


def is_valid_state(state: Tuple[str, ...]) -> bool:
    """Validate that a state tuple contains valid rod labels."""
    return (
        isinstance(state, tuple)
        and len(state) >= MIN_DISKS
        and all(rod in RODS for rod in state)
    )


def optimal_move_count(num_disks: int) -> int:
    """Theoretical minimum number of moves required: 2^n - 1."""
    return (2 ** num_disks) - 1


def total_state_space_size(num_disks: int) -> int:
    """Total reachable legal states in Tower of Hanoi: 3^n."""
    return 3 ** num_disks


def format_state(state: Tuple[str, ...]) -> str:
    """Format state tuple cleanly for human-readable output."""
    return "(" + ", ".join(f"'{r}'" for r in state) + ")"
