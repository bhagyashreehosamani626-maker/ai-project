const DISK_COLORS = [
  "#0284c7",
  "#4f46e5",
  "#7c3aed",
  "#db2777",
  "#ea580c",
  "#059669",
  "#d97706",
];

function renderHanoiStage(container, stateArray, numDisks, activeDisk = null, selectedSource = null, onRodClick = null) {
  container.innerHTML = "";
  const rods = ["A", "B", "C"];

  rods.forEach((rod) => {
    const col = document.createElement("div");
    col.className = "rod-col" + (selectedSource === rod ? " selected-source" : "");
    if (onRodClick) {
      col.addEventListener("click", () => onRodClick(rod));
    }

    const pole = document.createElement("div");
    pole.className = "rod-pole";
    col.appendChild(pole);

    const stack = document.createElement("div");
    stack.className = "rod-stack";

    // stateArray is ordered smallest (0) to largest (n-1); stack uses column-reverse so push largest first
    for (let i = stateArray.length - 1; i >= 0; i--) {
      if (stateArray[i] === rod) {
        const diskNum = i + 1;
        const diskEl = document.createElement("div");
        diskEl.className = "stage-disk" + (activeDisk === diskNum ? " active" : "");
        const widthPct = 34 + (diskNum / Math.max(numDisks, 1)) * 56;
        diskEl.style.width = `${widthPct}%`;
        diskEl.style.background = DISK_COLORS[(diskNum - 1) % DISK_COLORS.length];
        diskEl.textContent = `D${diskNum}`;
        stack.appendChild(diskEl);
      }
    }

    const base = document.createElement("div");
    base.className = "rod-base";

    const label = document.createElement("div");
    label.className = "rod-label";
    label.textContent =
      rod === "A" ? "Rod A - Source" : rod === "B" ? "Rod B - Auxiliary" : "Rod C - Destination";

    col.appendChild(stack);
    col.appendChild(base);
    col.appendChild(label);
    container.appendChild(col);
  });
}
