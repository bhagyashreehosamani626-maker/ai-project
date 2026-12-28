"""
Search event tracer for capturing step-by-step AI search tree exploration.
Used strictly when `record_events=True` without altering search behavior.
"""

from typing import Any, Dict, List, Optional, Tuple


class SearchTracer:
    """Captures structured search tree events up to `max_events`."""

    def __init__(
        self,
        algorithm: str,
        enabled: bool = False,
        max_events: int = 3000,
    ) -> None:
        self.algorithm = algorithm
        self.enabled = enabled
        self.max_events = max_events
        self._node_counter = 0
        self._event_counter = 0
        self.total_events_emitted = 0
        self.truncated = False
        self.events: List[Dict[str, Any]] = []
        self.parent_map: Dict[str, Optional[str]] = {}
        self.goal_node_id: Optional[str] = None
        self.solution_node_ids: List[str] = []

    def next_node_id(self, parent_id: Optional[str] = None) -> str:
        """Allocate a sequential unique Node ID (N0, N1, ...) and track its parent."""
        node_id = f"N{self._node_counter}"
        self._node_counter += 1
        if self.enabled:
            self.parent_map[node_id] = parent_id
        return node_id

    def emit(
        self,
        *,
        node_id: str,
        parent_id: Optional[str],
        state: Tuple[str, ...],
        depth: int,
        action: str,
        event_type: str,
        iteration: Optional[int] = None,
        frontier_size: int = 0,
        expanded_count: int = 0,
        generated_count: int = 0,
        explored_states_count: int = 0,
        max_depth_so_far: int = 0,
        note: Optional[str] = None,
    ) -> None:
        if not self.enabled:
            return

        self.total_events_emitted += 1
        if len(self.events) >= self.max_events:
            self.truncated = True
            return

        self._event_counter += 1
        self.events.append(
            {
                "event_id": self._event_counter,
                "node_id": node_id,
                "parent_id": parent_id,
                "state": "".join(state),
                "state_tuple": list(state),
                "depth": depth,
                "action": action,
                "event_type": event_type,
                "algorithm": self.algorithm,
                "iteration": iteration,
                "frontier_size": frontier_size,
                "expanded_count": expanded_count,
                "generated_count": generated_count,
                "explored_states_count": explored_states_count,
                "max_depth_so_far": max_depth_so_far,
                "note": note,
            }
        )

    def finalize_solution_nodes(self, goal_node_id: Optional[str]) -> List[str]:
        """Reconstruct the ordered list of Node IDs along the solution path."""
        if not self.enabled or goal_node_id is None:
            return []
        self.goal_node_id = goal_node_id
        chain: List[str] = []
        current: Optional[str] = goal_node_id
        while current is not None:
            chain.append(current)
            current = self.parent_map.get(current)
        chain.reverse()
        self.solution_node_ids = chain
        return chain

    def to_payload(self, extra: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """Serialize captured trace metadata and events."""
        payload: Dict[str, Any] = {
            "events": self.events,
            "total_events_count": self.total_events_emitted,
            "events_truncated": self.truncated,
            "max_events": self.max_events,
            "goal_node_id": self.goal_node_id,
            "solution_node_ids": self.solution_node_ids,
        }
        if extra:
            payload.update(extra)
        return payload
