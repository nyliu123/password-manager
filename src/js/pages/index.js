import { getAccounts, setAccounts, STORAGE_KEY, SALT_KEY, VERIFY_KEY, KEY_CACHE } from "../state.js";
import { ensureKey, loadAccounts, saveAccounts } from "../storage.js";
import { showConfirm } from "../ui.js";

export function initIndexPage() {
  if (sessionStorage.getItem("pm-corrupt")) {
    sessionStorage.removeItem("pm-corrupt");
    const el = document.querySelector("#landingCount");
    if (el) {
      el.textContent = "⚠";
      el.style.color = "#c94b4b";
    }
    const msg = document.querySelector("#corruptMessage");
    if (msg) msg.classList.remove("hidden");
    return;
  }

  ensureKey().then(() => loadAccounts()).then(() => {
    const el = document.querySelector("#landingCount");
    if (el) el.textContent = getAccounts().length;
  });

  const resetBtn = document.querySelector("#resetBtn");
  if (resetBtn) {
    resetBtn.addEventListener("click", async () => {
      const yes = await showConfirm({
        title: "Reset vault?",
        message: `This will permanently delete all ${getAccounts().length} accounts. This action cannot be undone.`,
        confirmLabel: "Yes, delete everything"
      });
      if (!yes) return;
      setAccounts([]);
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(SALT_KEY);
      localStorage.removeItem(VERIFY_KEY);
      sessionStorage.removeItem(KEY_CACHE);
      await saveAccounts();
      location.reload();
    });
  }
}
