export type Rod = 'A' | 'B' | 'C';
export type AlgorithmId = 'BFS' | 'DFS' | 'IDS';
export type PageId =
  | 'home'
  | 'solver'
  | 'tree'
  | 'algorithms'
  | 'performance'
  | 'history';

export interface MoveStep {
  step: number;
  disk: number;
  from: Rod;
  to: Rod;
  description: string;
  state: Rod[];
}

export type SearchEventType =
  | 'generated'
  | 'frontier_added'
  | 'expanded'
  | 'goal_found'
  | 'skipped_duplicate'
  | 'depth_cutoff'
  | 'backtrack';

export interface SearchEvent {
  event_id: number;
  node_id: string;
  parent_id: string | null;
  state: string;
  state_tuple: Rod[];
  depth: number;
  action: string;
  event_type: SearchEventType;
  algorithm: AlgorithmId;
  iteration: number | null;
  frontier_size: number;
  expanded_count: number;
  generated_count: number;
  explored_states_count: number;
  max_depth_so_far: number;
  note?: string | null;
}

export interface IdsIterationSummary {
  iteration: number;
  depth_limit: number;
  root_node_id: string;
  expanded_nodes: number;
  generated_nodes: number;
  cutoff_nodes: number;
  status: string;
}

export interface SearchTrace {
  events: SearchEvent[];
  total_events_count: number;
  events_truncated: boolean;
  max_events: number;
  goal_node_id: string | null;
  solution_node_ids: string[];
  iterations_summary?: IdsIterationSummary[];
}

export interface SearchResult {
  algorithm: AlgorithmId;
  algorithm_name: string;
  num_disks: number;
  initial_state: Rod[];
  goal_state: Rod[];
  solution_found: boolean;
  optimal: boolean;
  optimal_moves: number;
  state_space_size: number;
  total_moves: number;
  expanded_states: number;
  generated_states: number;
  execution_time_ms: number;
  peak_frontier_size: number;
  max_depth_reached: number;
  limit_reached: boolean;
  status_message: string;
  iterations_completed?: number;
  moves: MoveStep[];
  search_trace?: SearchTrace;
}

export interface CompareResponse {
  num_disks: number;
  initial_state: Rod[];
  goal_state: Rod[];
  optimal_moves: number;
  max_states: number;
  results: SearchResult[];
}

export interface AlgorithmInfo {
  id: AlgorithmId;
  name: string;
  frontier: string;
  complete: boolean;
  optimal: boolean;
  timeComplexity: string;
  spaceComplexity: string;
  summary: string;
  steps: string[];
}

export interface TeamMember {
  id: number;
  name: string;
  usn: string;
  role: string;
}
