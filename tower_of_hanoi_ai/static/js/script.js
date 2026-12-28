let currentSolution = null;
let currentStepIndex = 0;
let playTimer = null;
let manualMode = false;
let manualState = ["A", "A", "A"];
let selectedRod = null;

function switchPage(pageId) {
  document.querySelectorAll(".page").forEach((sec) => {
    sec.classList.toggle("active", sec.id === `page-${pageId}`);
  });
  document.querySelectorAll("#nav-links a").forEach((a) => {
    a.classList.toggle("active", a.dataset.page === pageId);
  });
}

function getDiskCount() {
  return Math.min(10, Math.max(1, parseInt(document.getElementById("disk-count").value || "3", 10)));
}

function getMaxStates() {
  return parseInt(document.getElementById("max-states-select").value || "250000", 10);
}

function getTopDisk(state, rod) {
  for (let i = 0; i < state.length; i++) {
    if (state[i] === rod) return i;
  }
  return null;
}

function updateStageView() {
  const n = getDiskCount();
  const stage = document.getElementById("hanoi-stage");
  const moveCounter = document.getElementById("move-counter");
  const stateTuple = document.getElementById("state-tuple");
  const optimalFormula = document.getElementById("optimal-formula");

  optimalFormula.textContent = `Optimal (2^${n} - 1): ${Math.pow(2, n) - 1}`;

  if (manualMode) {
    renderHanoiStage(stage, manualState, n, null, selectedRod, handleManualRodClick);
    stateTuple.textContent = `State: (${manualState.map((r) => `'${r}'`).join(", ")})`;
    return;
  }

  if (!currentSolution) {
    const initial = Array(n).fill("A");
    renderHanoiStage(stage, initial, n);
    moveCounter.textContent = "Move: 0 / 0";
    stateTuple.textContent = `State: (${initial.map((r) => `'${r}'`).join(", ")})`;
    return;
  }

  const total = currentSolution.moves.length;
  const state =
    currentStepIndex === 0 ? currentSolution.initial_state : currentSolution.moves[currentStepIndex - 1].state;
  const activeDisk = currentStepIndex === 0 ? null : currentSolution.moves[currentStepIndex - 1].disk;

  renderHanoiStage(stage, state, currentSolution.num_disks, activeDisk);
  moveCounter.textContent = `Move: ${currentStepIndex} / ${total}`;
  stateTuple.textContent = `State: (${state.map((r) => `'${r}'`).join(", ")})`;

  document.querySelectorAll("#steps-tbody tr").forEach((tr, idx) => {
    tr.classList.toggle("active-step", idx === currentStepIndex - 1);
  });
}

function handleManualRodClick(rod) {
  if (!manualMode) return;
  const status = document.getElementById("status-banner");
  if (!selectedRod) {
    if (getTopDisk(manualState, rod) === null) {
      status.textContent = `Rod ${rod} is empty.`;
      return;
    }
    selectedRod = rod;
    status.textContent = `Selected Rod ${rod}. Click destination rod.`;
  } else if (selectedRod === rod) {
    selectedRod = null;
    status.textContent = "Selection cleared.";
  } else {
    const srcDisk = getTopDisk(manualState, selectedRod);
    const dstDisk = getTopDisk(manualState, rod);
    if (dstDisk !== null && srcDisk > dstDisk) {
      status.textContent = `Illegal move: Disk ${srcDisk + 1} cannot sit on Disk ${dstDisk + 1}.`;
    } else {
      manualState[srcDisk] = rod;
      status.textContent = `Moved Disk ${srcDisk + 1} from ${selectedRod} to ${rod}.`;
    }
    selectedRod = null;
  }
  updateStageView();
}

function renderMetricsAndSteps(sol) {
  const grid = document.getElementById("metrics-summary");
  grid.innerHTML = `
    <div class="metric-box"><span>Algorithm</span><strong>${sol.algorithm}</strong></div>
    <div class="metric-box"><span>Total Moves</span><strong>${sol.total_moves}</strong></div>
    <div class="metric-box"><span>Expanded States</span><strong>${sol.expanded_states.toLocaleString()}</strong></div>
    <div class="metric-box"><span>Generated States</span><strong>${sol.generated_states.toLocaleString()}</strong></div>
    <div class="metric-box"><span>Execution Time</span><strong>${sol.execution_time_ms} ms</strong></div>
    <div class="metric-box"><span>Goal Status</span><strong>${sol.solution_found ? "Reached" : "Stopped"}</strong></div>
  `;

  document.getElementById("history-meta").textContent =
    `${sol.algorithm_name} · ${sol.num_disks} Disks · ${sol.total_moves} Moves`;

  const tbody = document.getElementById("steps-tbody");
  tbody.innerHTML = "";
  sol.moves.forEach((m, idx) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${m.step}</td><td>Disk ${m.disk}</td><td>${m.from}</td><td>${m.to}</td><td>(${m.state.map((r) => `'${r}'`).join(", ")})</td>`;
    tr.addEventListener("click", () => {
      currentStepIndex = idx + 1;
      updateStageView();
    });
    tbody.appendChild(tr);
  });
}

function downloadCsv() {
  if (!currentSolution) return;
  const rows = [["Step", "Disk", "From", "To", "Description", "Resulting State"]];
  currentSolution.moves.forEach((m) => {
    rows.push([m.step, m.disk, m.from, m.to, m.description, m.state.join("-")]);
  });
  const csv = rows.map((r) => r.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `hanoi_${currentSolution.algorithm}_${currentSolution.num_disks}disks.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

async function solvePuzzle() {
  stopPlayback();
  manualMode = false;
  const status = document.getElementById("status-banner");
  status.textContent = "Running AI search...";
  const res = await fetch("/api/solve", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      num_disks: getDiskCount(),
      algorithm: document.getElementById("algorithm-select").value,
      max_states: getMaxStates(),
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    status.textContent = data.error || "Failed to solve puzzle.";
    return;
  }
  currentSolution = data;
  currentStepIndex = 0;
  status.textContent = data.status_message;
  document.getElementById("export-csv-btn").disabled = !data.moves.length;
  document.getElementById("history-csv-btn").disabled = !data.moves.length;
  renderMetricsAndSteps(data);
  updateStageView();
}

function stopPlayback() {
  if (playTimer) {
    clearInterval(playTimer);
    playTimer = null;
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  document.querySelectorAll("[data-page]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      switchPage(el.dataset.page);
    });
  });

  updateStageView();

  const algoRes = await fetch("/api/algorithms");
  if (algoRes.ok) {
    const algoData = await algoRes.json();
    const grid = document.getElementById("algorithms-grid");
    algoData.algorithms.forEach((a) => {
      const card = document.createElement("div");
      card.className = "panel";
      card.innerHTML = `<h3>${a.name}</h3><p class="hint">${a.data_structure}</p><p>${a.summary}</p>`;
      grid.appendChild(card);
    });
  }

  document.getElementById("solve-btn").addEventListener("click", solvePuzzle);
  document.getElementById("reset-btn").addEventListener("click", () => {
    if ((currentSolution || currentStepIndex > 0) && !window.confirm("Reset active puzzle?")) return;
    stopPlayback();
    currentSolution = null;
    currentStepIndex = 0;
    manualState = Array(getDiskCount()).fill("A");
    selectedRod = null;
    updateStageView();
  });

  document.getElementById("manual-toggle-btn").addEventListener("click", (e) => {
    manualMode = !manualMode;
    manualState = Array(getDiskCount()).fill("A");
    selectedRod = null;
    e.target.textContent = manualMode ? "Exit Manual Mode" : "Enable Manual Mode";
    updateStageView();
  });

  document.getElementById("play-btn").addEventListener("click", () => {
    if (!currentSolution || !currentSolution.moves.length) return;
    stopPlayback();
    const speed = parseFloat(document.getElementById("speed-slider").value || "1");
    playTimer = setInterval(() => {
      if (currentStepIndex < currentSolution.moves.length) {
        currentStepIndex++;
        updateStageView();
      } else {
        stopPlayback();
      }
    }, Math.round(700 / speed));
  });

  document.getElementById("pause-btn").addEventListener("click", stopPlayback);
  document.getElementById("prev-btn").addEventListener("click", () => {
    stopPlayback();
    if (currentStepIndex > 0) {
      currentStepIndex--;
      updateStageView();
    }
  });
  document.getElementById("next-btn").addEventListener("click", () => {
    stopPlayback();
    if (currentSolution && currentStepIndex < currentSolution.moves.length) {
      currentStepIndex++;
      updateStageView();
    }
  });

  document.getElementById("speed-slider").addEventListener("input", (e) => {
    document.getElementById("speed-value").textContent = `${e.target.value}x`;
  });

  document.getElementById("compare-btn").addEventListener("click", async () => {
    const res = await fetch("/api/compare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ num_disks: getDiskCount(), max_states: getMaxStates() }),
    });
    const payload = await res.json();
    if (res.ok) renderComparisonDashboard(payload);
  });

  document.getElementById("export-csv-btn").addEventListener("click", downloadCsv);
  document.getElementById("history-csv-btn").addEventListener("click", downloadCsv);
});
