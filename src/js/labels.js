import { getAccounts } from "./state.js";
import { normalize } from "./validation.js";

export function getAllLabels() {
  return [...new Set(getAccounts().flatMap(a => a.labels || []).map(normalize).filter(Boolean))].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
}

export function renderLabelCheckboxes(containerId, selectedLabels) {
  const container = document.querySelector("#" + containerId);
  if (!container) return;
  container.innerHTML = "";
  const allLabels = getAllLabels();
  allLabels.forEach(label => {
    const id = `${containerId}_${label.replace(/\s+/g, "_")}`;
    const input = document.createElement("input");
    input.type = "checkbox";
    input.id = id;
    input.className = "label-checkbox";
    input.value = label;
    if (selectedLabels.includes(label)) input.checked = true;

    const chip = document.createElement("label");
    chip.className = "label-chip";
    chip.htmlFor = id;
    chip.textContent = label;

    container.append(input, chip);
  });
}

export function getSelectedLabels(containerId, customInputId) {
  const checked = [];
  document.querySelectorAll("#" + containerId + " .label-checkbox:checked").forEach(cb => {
    checked.push(cb.value);
  });
  const custom = normalize(document.querySelector("#" + customInputId)?.value || "");
  if (custom) checked.push(custom);
  return [...new Set(checked)];
}
