"""
Legal move generation and state transition logic for Tower of Hanoi.

Rules enforced:
1. Only one disk can be moved at a time.
2. Only the top (smallest) disk on a rod can be moved.
3. A larger disk can never be placed on top of a smaller disk.
4. A disk can be moved onto an empty rod or onto a larger disk.

Consistent Successor Ordering:
We iterate source rods in ('A', 'B', 'C') and destination rods in ('A', 'B', 'C'),
yielding legal transitions in deterministic lexicographical order:
A->B, A->C, B->A, B->C, C->A, C->B.
"""

from typing import Dict, List, Optional, Tuple
from core.state import RODS

MoveRecord = Dict[str, object]


def get_top_disks(state: Tuple[str, ...]) -> Dict[str, Optional[int]]:
    """
    Find the top disk (0-based index, where 0 is Disk 1 / smallest) on each rod.
    Returns None for empty rods.
    """
    top: Dict[str, Optional[int]] = {rod: None for rod in RODS}
    for disk_idx, rod in enumerate(state):
        if top[rod] is None:
            # Because disks are ordered smallest-to-largest (0..n-1),
            # the first disk encountered on a rod is guaranteed to be the smallest (top).
            top[rod] = disk_idx
    return top


def is_valid_move(
    state: Tuple[str, ...], source: str, destination: str
) -> Tuple[bool, str]:
    """
    Validate whether moving the top disk from `source` to `destination` is legal.
    Returns (is_valid, reason_or_description).
    """
    if source not in RODS or destination not in RODS:
        return False, f"Rods must be one of {RODS}."
    if source == destination:
        return False, "Source and destination rods must be different."

    top_disks = get_top_disks(state)
    src_disk = top_disks[source]
    dst_disk = top_disks[destination]

    if src_disk is None:
        return False, f"Rod {source} is empty; no disk available to move."

    if dst_disk is not None and src_disk > dst_disk:
        return (
            False,
            f"Illegal move: Disk {src_disk + 1} cannot be placed on smaller Disk {dst_disk + 1}.",
        )

    return True, f"Move Disk {src_disk + 1} from {source} to {destination}"


def apply_move(
    state: Tuple[str, ...], source: str, destination: str
) -> Tuple[Tuple[str, ...], MoveRecord]:
    """
    Execute a legal move on `state` and return (next_state, move_metadata).
    Raises ValueError if the move violates Tower of Hanoi rules.
    """
    valid, message = is_valid_move(state, source, destination)
    if not valid:
        raise ValueError(message)

    top_disks = get_top_disks(state)
    disk_idx = top_disks[source]
    assert disk_idx is not None

    next_list = list(state)
    next_list[disk_idx] = destination
    next_state = tuple(next_list)

    move_info: MoveRecord = {
        "disk": disk_idx + 1,
        "from": source,
        "to": destination,
        "description": message,
        "state": list(next_state),
    }
    return next_state, move_info


def generate_valid_moves(
    state: Tuple[str, ...]
) -> List[Tuple[MoveRecord, Tuple[str, ...]]]:
    """
    Generate all legal successor states from `state` in documented rod order:
    source in ('A', 'B', 'C'), destination in ('A', 'B', 'C').
    """
    top_disks = get_top_disks(state)
    successors: List[Tuple[MoveRecord, Tuple[str, ...]]] = []

    for source in RODS:
        src_disk = top_disks[source]
        if src_disk is None:
            continue

        for destination in RODS:
            if source == destination:
                continue
            dst_disk = top_disks[destination]
            if dst_disk is None or src_disk < dst_disk:
                next_list = list(state)
                next_list[src_disk] = destination
                next_state = tuple(next_list)
                move_info: MoveRecord = {
                    "disk": src_disk + 1,
                    "from": source,
                    "to": destination,
                    "description": f"Move Disk {src_disk + 1} from {source} to {destination}",
                    "state": list(next_state),
                }
                successors.append((move_info, next_state))

    return successors
