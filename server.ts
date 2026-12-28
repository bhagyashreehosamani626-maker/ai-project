import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import express from 'express';

const execFileAsync = promisify(execFile);

const PORT = 3000;
const ROOT_DIR = process.cwd();
const CLI_PATH = path.join(ROOT_DIR, 'tower_of_hanoi_ai', 'cli.py');

const ALGORITHM_METADATA = [
  {
    id: 'BFS',
    name: 'Breadth-First Search (BFS)',
    frontier: 'FIFO Queue (collections.deque) + Visited Set',
    complete: true,
    optimal: true,
    timeComplexity: 'O(b^d)',
    spaceComplexity: 'O(b^d)',
    summary:
      'Explores the state-space graph level by level starting from the initial configuration. Guarantees a shortest solution (2^n - 1 moves) for equal-cost transitions, though frontier and visited memory grow exponentially with depth.',
    steps: [
      'Enqueue the initial state tuple into a FIFO collections.deque and mark it visited.',
      'Dequeue the oldest frontier state and verify whether it matches the goal state.',
      'Generate all legal successor states obeying Tower of Hanoi disk ordering rules.',
      'Enqueue each unexplored successor, record its parent pointer, and repeat until goal is found.',
    ],
  },
  {
    id: 'DFS',
    name: 'Depth-First Search (DFS)',
    frontier: 'LIFO Stack + Visited Set',
    complete: true,
    optimal: false,
    timeComplexity: 'O(3^n) in finite state space',
    spaceComplexity: 'O(3^n) with visited set',
    summary:
      'Pushes legal successors onto a LIFO stack in documented rod order (A->B, A->C, B->A, B->C, C->A, C->B) and explores one branch deeply before backtracking. Terminates reliably on the finite puzzle graph, but does not guarantee minimum moves.',
    steps: [
      'Push the initial state onto the LIFO stack and add it to the visited set.',
      'Pop the most recently added state and test the goal condition.',
      'Generate legal successors in documented order and push unexplored states onto the stack.',
      'Backtrack automatically when a branch has no unvisited successors until goal is found.',
    ],
  },
  {
    id: 'IDS',
    name: 'Iterative Deepening Search (IDS)',
    frontier: 'Repeated Depth-Limited DFS + Active Path Set',
    complete: true,
    optimal: true,
    timeComplexity: 'O(b^d)',
    spaceComplexity: 'O(b * d)',
    summary:
      'Executes a dedicated depth-limited DFS repeatedly with depth limits 0, 1, 2, ... while tracking the active path to prevent cycles. Achieves BFS-level optimality (2^n - 1 moves) using only linear recursion stack memory.',
    steps: [
      'Initialize depth limit L = 0 and invoke depth_limited_search from the initial state.',
      'Track the current recursion branch in path_set to prevent cycles without storing all visited states.',
      'Distinguish between depth cutoff (branch truncated at L) and failure (no goal in subtree).',
      'If cutoff occurs, increment L by 1 and re-explore until the shortest goal path is discovered.',
    ],
  },
];

function validateDisksAndLimit(body: unknown): { numDisks: number; maxStates: number } {
  if (!body || typeof body !== 'object') {
    throw new Error('Request body must be a JSON object.');
  }
  const payload = body as Record<string, unknown>;
  const rawDisks = Number(payload.num_disks);
  if (!Number.isInteger(rawDisks) || rawDisks < 1 || rawDisks > 10) {
    throw new Error('Number of disks must be an integer between 1 and 10.');
  }

  const rawMaxStates = payload.max_states === undefined ? 250000 : Number(payload.max_states);
  if (!Number.isInteger(rawMaxStates) || rawMaxStates < 100 || rawMaxStates > 1000000) {
    throw new Error('Search state limit must be an integer between 100 and 1,000,000.');
  }

  return { numDisks: rawDisks, maxStates: rawMaxStates };
}

async function runPythonCli(args: string[]): Promise<unknown> {
  const { stdout, stderr } = await execFileAsync('python', [CLI_PATH, ...args], {
    cwd: ROOT_DIR,
    timeout: 15000,
    maxBuffer: 10 * 1024 * 1024,
  });
  if (stderr && stderr.trim().length > 0 && !stdout.trim()) {
    throw new Error(stderr.trim());
  }
  return JSON.parse(stdout);
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', async (_req, res) => {
    try {
      const { stdout } = await execFileAsync('python', ['--version'], { timeout: 3000 });
      res.json({
        status: 'ok',
        engine: 'python3',
        python_version: stdout.trim(),
      });
    } catch (error) {
      res.status(500).json({
        status: 'error',
        error: error instanceof Error ? error.message : 'Python engine unavailable',
      });
    }
  });

  app.get('/api/algorithms', (_req, res) => {
    res.json({ algorithms: ALGORITHM_METADATA });
  });

  app.post('/api/solve', async (req, res) => {
    try {
      const { numDisks, maxStates } = validateDisksAndLimit(req.body);
      const body = req.body as Record<string, unknown>;
      const rawAlgo = String(body.algorithm ?? '')
        .trim()
        .toUpperCase();
      if (!['BFS', 'DFS', 'IDS'].includes(rawAlgo)) {
        res.status(400).json({ error: 'Algorithm must be BFS, DFS, or IDS.' });
        return;
      }

      const cliArgs = [
        'solve',
        '--disks',
        String(numDisks),
        '--algorithm',
        rawAlgo,
        '--max-states',
        String(maxStates),
      ];
      if (body.record_events === true) {
        cliArgs.push('--record-events');
        const maxEvents = Math.max(100, Math.min(10000, Number(body.max_events ?? 3000) || 3000));
        cliArgs.push('--max-events', String(maxEvents));
      }

      const result = await runPythonCli(cliArgs);
      res.json(result);
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Failed to execute AI search solver.',
      });
    }
  });

  app.post('/api/search-tree', async (req, res) => {
    try {
      const { numDisks, maxStates } = validateDisksAndLimit(req.body);
      const body = req.body as Record<string, unknown>;
      const rawAlgo = String(body.algorithm ?? '')
        .trim()
        .toUpperCase();
      if (!['BFS', 'DFS', 'IDS'].includes(rawAlgo)) {
        res.status(400).json({ error: 'Algorithm must be BFS, DFS, or IDS.' });
        return;
      }

      const maxEvents = Math.max(100, Math.min(10000, Number(body.max_events ?? 3000) || 3000));
      const result = await runPythonCli([
        'solve',
        '--disks',
        String(numDisks),
        '--algorithm',
        rawAlgo,
        '--max-states',
        String(maxStates),
        '--record-events',
        '--max-events',
        String(maxEvents),
      ]);
      res.json(result);
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Failed to generate AI search tree.',
      });
    }
  });

  app.post('/api/compare', async (req, res) => {
    try {
      const { numDisks, maxStates } = validateDisksAndLimit(req.body);
      const result = await runPythonCli([
        'compare',
        '--disks',
        String(numDisks),
        '--max-states',
        String(maxStates),
      ]);
      res.json(result);
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : 'Failed to compare search algorithms.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI Tower of Hanoi server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
