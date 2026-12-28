let timeChartInstance = null;
let expandedChartInstance = null;
let generatedChartInstance = null;
let movesChartInstance = null;

function renderComparisonDashboard(payload) {
  const tbody = document.getElementById("compare-tbody");
  tbody.innerHTML = "";

  payload.results.forEach((item) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${item.algorithm}</strong></td>
      <td>${item.status_message}</td>
      <td>${item.total_moves}</td>
      <td>${item.execution_time_ms}</td>
      <td>${item.expanded_states.toLocaleString()}</td>
      <td>${item.generated_states.toLocaleString()}</td>
      <td>${item.peak_frontier_size}</td>
    `;
    tbody.appendChild(tr);
  });

  const labels = payload.results.map((r) => r.algorithm);
  const colors = ["#2563eb", "#7c3aed", "#0f172a"];

  if (timeChartInstance) timeChartInstance.destroy();
  if (expandedChartInstance) expandedChartInstance.destroy();
  if (generatedChartInstance) generatedChartInstance.destroy();
  if (movesChartInstance) movesChartInstance.destroy();

  timeChartInstance = new Chart(document.getElementById("timeChart"), {
    type: "bar",
    data: {
      labels,
      datasets: [{ label: "Execution Time (ms)", data: payload.results.map((r) => r.execution_time_ms), backgroundColor: colors }],
    },
    options: { responsive: true, plugins: { title: { display: true, text: "Execution Time (ms)" } } },
  });

  expandedChartInstance = new Chart(document.getElementById("expandedChart"), {
    type: "bar",
    data: {
      labels,
      datasets: [{ label: "Expanded States", data: payload.results.map((r) => r.expanded_states), backgroundColor: colors }],
    },
    options: { responsive: true, plugins: { title: { display: true, text: "Expanded States" } } },
  });

  generatedChartInstance = new Chart(document.getElementById("generatedChart"), {
    type: "bar",
    data: {
      labels,
      datasets: [{ label: "Generated States", data: payload.results.map((r) => r.generated_states), backgroundColor: colors }],
    },
    options: { responsive: true, plugins: { title: { display: true, text: "Generated States" } } },
  });

  movesChartInstance = new Chart(document.getElementById("movesChart"), {
    type: "bar",
    data: {
      labels,
      datasets: [{ label: "Solution Moves", data: payload.results.map((r) => r.total_moves), backgroundColor: colors }],
    },
    options: { responsive: true, plugins: { title: { display: true, text: "Total Solution Moves" } } },
  });
}
