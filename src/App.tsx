import { useEffect, useState } from 'react';
import { TopNav } from './components/TopNav';
import { AlgorithmsPage } from './components/pages/AlgorithmsPage';
import { HistoryPage } from './components/pages/HistoryPage';
import { HomePage } from './components/pages/HomePage';
import { PerformancePage } from './components/pages/PerformancePage';
import { SearchTreePage } from './components/pages/SearchTreePage';
import { SolverPage } from './components/pages/SolverPage';
import type { PageId, SearchResult } from './types';

const VALID_PAGES: PageId[] = [
  'home',
  'solver',
  'tree',
  'algorithms',
  'performance',
  'history',
];
const SOLUTION_SESSION_KEY = 'hanoi_ai_latest_solution_v1';

function getPageFromHash(): PageId {
  const hash = window.location.hash.replace('#', '').toLowerCase() as PageId;
  return VALID_PAGES.includes(hash) ? hash : 'home';
}

export default function App() {
  const [activePage, setActivePage] = useState<PageId>(() => getPageFromHash());
  const [numDisks, setNumDisks] = useState(3);
  const [maxStates, setMaxStates] = useState(250000);
  const [latestSolution, setLatestSolution] = useState<SearchResult | null>(() => {
    try {
      const saved = sessionStorage.getItem(SOLUTION_SESSION_KEY);
      return saved ? (JSON.parse(saved) as SearchResult) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    function handleHashChange() {
      setActivePage(getPageFromHash());
    }
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  function navigateTo(page: PageId) {
    setActivePage(page);
    if (window.location.hash !== `#${page}`) {
      window.location.hash = page;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSolutionGenerated(solution: SearchResult | null) {
    setLatestSolution(solution);
    try {
      if (solution) {
        sessionStorage.setItem(SOLUTION_SESSION_KEY, JSON.stringify(solution));
      } else {
        sessionStorage.removeItem(SOLUTION_SESSION_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopNav activePage={activePage} onNavigate={navigateTo} />
      <main className="flex-1">
        {activePage === 'home' && <HomePage onNavigate={navigateTo} />}
        {activePage === 'solver' && (
          <SolverPage
            numDisks={numDisks}
            onNumDisksChange={setNumDisks}
            maxStates={maxStates}
            onMaxStatesChange={setMaxStates}
            latestSolution={latestSolution}
            onSolutionGenerated={handleSolutionGenerated}
            onNavigate={navigateTo}
          />
        )}
        {activePage === 'tree' && (
          <SearchTreePage
            numDisks={numDisks}
            onNumDisksChange={setNumDisks}
            maxStates={maxStates}
          />
        )}
        {activePage === 'algorithms' && <AlgorithmsPage onNavigate={navigateTo} />}
        {activePage === 'performance' && (
          <PerformancePage
            numDisks={numDisks}
            onNumDisksChange={setNumDisks}
            maxStates={maxStates}
          />
        )}
        {activePage === 'history' && (
          <HistoryPage latestSolution={latestSolution} onNavigate={navigateTo} />
        )}
      </main>
    </div>
  );
}
