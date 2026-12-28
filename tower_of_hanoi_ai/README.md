# AI-Based Tower of Hanoi Puzzle Solver Using BFS, DFS, and IDS

**Course:** Artificial Intelligence (BCS515B) — 3rd Year B.E. Computer Science & Engineering  
**Domain:** Uninformed State-Space Search & Problem-Solving Agents  

---

## 1. Introduction

The **Tower of Hanoi** is a classic mathematical and combinatorial puzzle used extensively in Artificial Intelligence to study state-space representation, problem formulation, legal operator generation, and uninformed search strategies. Rather than relying on a hardcoded recursive formula, this application implements a genuine **goal-based AI search agent** that independently explores legal puzzle states and discovers solution paths using three foundational uninformed search algorithms:

- **Breadth-First Search (BFS)**
- **Depth-First Search (DFS)**
- **Iterative Deepening Search (IDS)**

---

## 2. Problem Statement

Given $n$ disks of distinct sizes stacked initially on **Rod A (Source)** in decreasing size order (largest at the bottom, smallest at the top), move all $n$ disks to **Rod C (Destination)** using **Rod B (Auxiliary)** while obeying the following constraints:

1. Only **one disk** may be moved at a time.
2. Only the **topmost disk** of any rod can be picked up.
3. **No larger disk** may ever be placed on top of a **smaller disk**.

The AI agent must solve the puzzle from scratch using state-space search and measure empirical performance across algorithms.

---

## 3. Objectives

- Formulate the Tower of Hanoi puzzle as an explicit AI state-space search problem.
- Implement **BFS**, **DFS**, and **IDS** independently without predefined Tower of Hanoi move templates.
- Enforce strict legal move generation and state invariant checking.
- Provide an interactive visual simulation with step-by-step playback, manual play validation, and CSV report export.
- Benchmark and compare execution time, expanded states, generated states, solution length, and peak memory/frontier usage using Chart.js.

---

## 4. Artificial Intelligence Concepts Used

| Concept | Implementation in Project |
| :--- | :--- |
| **State-Space Representation** | Tuple of rod positions ordered smallest-to-largest disk, e.g. `('A', 'A', 'A')` |
| **Initial State** | All $n$ disks on Rod A: `('A', ..., 'A')` |
| **Goal State** | All $n$ disks on Rod C: `('C', ..., 'C')` |
| **Operators (Actions)** | Moving the top disk from rod $X$ to rod $Y$ ($X \neq Y$) if $Y$ is empty or top($Y$) > top($X$) |
| **Branching Factor ($b$)** | 2 from initial/goal states, 3 from intermediate states |
| **State-Space Size** | $3^n$ legal reachable states |
| **Optimal Solution Depth ($d$)** | $2^n - 1$ moves |
| **Uninformed Search** | BFS (FIFO queue), DFS (LIFO stack), IDS (repeated depth-limited DFS) |

---

## 5. System Architecture

```
Frontend (HTML5 / CSS3 / JavaScript / Chart.js / React)
        │
        │  REST JSON API (/api/solve, /api/compare, /api/algorithms, /api/health)
        ▼
Backend Server (Flask app.py  /  Express gateway calling Python cli.py)
        │
        ├── core/state.py     (Initial/goal states, validation, 2^n - 1 formula)
        ├── core/moves.py     (Legal move generator, rule checker, state transitions)
        ├── core/metrics.py   (Timing, expanded/generated counts, peak frontier)
        └── algorithms/
            ├── bfs.py        (collections.deque FIFO search)
            ├── dfs.py        (LIFO stack search with visited set)
            └── ids.py        (Repeated depth_limited_search with cutoff handling)
```

---

## 6. Technologies Used

- **Backend & AI Engine:** Python 3.11+, Flask 3.x (`collections.deque`, `time.perf_counter`)
- **Frontend & Visualization:** HTML5, CSS3, JavaScript, Chart.js 4.x (and Vite/React/Tailwind in the live AI Studio runtime)
- **Testing:** Python `unittest`
- **Development Environment:** Visual Studio Code, Python virtual environment (`venv`)

---

## 7. State-Space Representation

Each state is an immutable Python `tuple` of length $n$:

$$\text{State} = (r_1, r_2, \dots, r_n), \quad r_i \in \{\text{'A'}, \text{'B'}, \text{'C'}\}$$

where index $0$ represents **Disk 1 (smallest)** and index $n-1$ represents **Disk $n$ (largest)**.

- **3 Disks Initial State:** `('A', 'A', 'A')`
- **3 Disks Goal State:** `('C', 'C', 'C')`
- **Total Reachable States ($3^3$):** $27$ states
- **Optimal Path Length ($2^3 - 1$):** $7$ moves

Because disk positions are ordered smallest-to-largest, finding the top disk of rod $R$ is simply the **first index $i$** in the tuple where `state[i] == R`.

---

## 8. Search Algorithm Explanations

### Breadth-First Search (BFS)
- **Strategy:** Expands all nodes at depth $d$ before expanding any node at depth $d+1$ using a FIFO queue (`collections.deque`).
- **Cycle Prevention:** Maintains a `visited` set of explored state tuples.
- **Properties:** Complete and **Optimal** (guarantees minimum moves $2^n - 1$).
- **Trade-off:** Requires $O(b^d)$ memory to store the frontier and visited map, which grows rapidly as $n$ increases.

### Depth-First Search (DFS)
- **Strategy:** Expands the deepest unexplored node using a LIFO stack and documented successor order (`A->B, A->C, B->A, B->C, C->A, C->B`).
- **Cycle Prevention:** Maintains a `visited` set to guarantee termination on the finite $3^n$ state space.
- **Properties:** Complete on finite spaces, **Not Optimal** (solution length depends on successor ordering and branch selection).

### Iterative Deepening Search (IDS)
- **Strategy:** Executes a separate `depth_limited_search(state, goal, limit)` repeatedly with limits $0, 1, 2, \dots$.
- **Cycle Prevention:** Tracks the active recursion path (`path_set`) and distinguishes between **cutoff** (branch truncated at limit) and **failure** (no goal exists).
- **Properties:** Complete and **Optimal** for unit-cost moves while maintaining linear $O(b \cdot d)$ active recursion stack memory.

---

## 9. Algorithm Comparison Summary

| Metric | BFS | DFS | IDS |
| :--- | :--- | :--- | :--- |
| **Frontier Structure** | FIFO Queue (`deque`) | LIFO Stack | Recursion Stack |
| **Complete?** | Yes | Yes (finite graph) | Yes |
| **Optimal (Min Moves)?** | Yes ($2^n - 1$) | No | Yes ($2^n - 1$) |
| **Memory Efficiency** | Low ($O(b^d)$) | Moderate ($O(3^n)$ graph / $O(bm)$ tree) | High ($O(bd)$ active path) |
| **Re-explores States?** | No | No | Yes (shallow levels) |

---

## 10. Installation & Running in Visual Studio Code

1. Open the project folder `tower_of_hanoi_ai` in **Visual Studio Code**.
2. Open the VS Code integrated terminal (`Ctrl + \``).
3. Create and activate a Python virtual environment:
   ```bash
   # Windows
   python -m venv venv
   venv\Scripts\activate

   # macOS / Linux
   python3 -m venv venv
   source venv/bin/activate
   ```
4. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
5. Run the unit tests:
   ```bash
   python -m unittest discover -s tests -v
   ```
6. Start the Flask application:
   ```bash
   python app.py
   ```
7. Open `http://127.0.0.1:5000` in your browser.

---

## 11. REST API Documentation

- `GET /api/health` — Returns backend health status (`{"status": "ok"}`).
- `GET /api/algorithms` — Returns metadata and complexity profiles for BFS, DFS, and IDS.
- `POST /api/solve` — Body: `{"num_disks": 3, "algorithm": "BFS", "max_states": 250000}`. Returns solution moves and metrics.
- `POST /api/compare` — Body: `{"num_disks": 3, "max_states": 250000}`. Runs BFS, DFS, and IDS on the identical puzzle and returns comparative metrics.

---

## 12. Testing Results (Verified via `unittest`)

- **3 Disks:** BFS = 7 moves (optimal), IDS = 7 moves (optimal), DFS = valid path ($\ge 7$ moves).
- **4 Disks:** BFS = 15 moves (optimal), IDS = 15 moves (optimal), DFS = 27 moves (valid non-optimal).
- **5 Disks:** BFS = 31 moves (optimal), DFS = valid path ($\ge 31$ moves).
- **Already Solved (`('C','C','C')`):** All three algorithms return `0` moves cleanly.
- **Invalid Inputs (`0`, `8`, invalid rod/algorithm):** Rejected with `400 Bad Request` / `ValueError`.

---

## 13. Screenshots Section

> Add captured screenshots here for your lab submission:
> - `docs/home_hero.png` — Home & State-Space Overview
> - `docs/solver_animation.png` — Live Tower of Hanoi Solver & Step Table
> - `docs/comparison_charts.png` — Chart.js Performance Comparison Dashboard

---

## 14. Conclusion & Future Enhancements

This project proves empirically why **BFS** and **IDS** guarantee shortest paths ($2^n - 1$) while **DFS** trades optimality for deep exploration, and highlights the memory-versus-recomputation trade-off between BFS and IDS.

**Future Enhancements:**
- Informed heuristic search (**A\* Search**) using admissible disk-placement heuristics.
- Bidirectional BFS from initial and goal states simultaneously.
- Support for 4-rod Frame-Stewart Tower of Hanoi variants.

---

## 15. College AI Project Report Outline (BCS515B)

1. **Title Page & Certificate**
2. **Abstract & Keywords**
3. **Chapter 1: Introduction & Motivation**
4. **Chapter 2: Literature Survey & Problem Formulation**
5. **Chapter 3: System Requirements & Architecture**
6. **Chapter 4: Design & Implementation of BFS, DFS, and IDS**
7. **Chapter 5: Experimental Results, Charts & Complexity Analysis**
8. **Chapter 6: Testing & Validation**
9. **Chapter 7: Conclusion & Future Scope**
10. **References & Appendix (Source Code)**
