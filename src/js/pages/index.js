import { getAccounts, setAccounts, STORAGE_KEY, SALT_KEY, VERIFY_KEY, KEY_CACHE } from "../state.js";
import { ensureKey, loadAccounts, loadSettings, saveAccounts } from "../storage.js";
import { showConfirm, showTemporaryMessage } from "../ui.js";
import { downloadDecodedVault, parseDecodedVault } from "../vault-transfer.js";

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
    document.body.classList.remove("vault-auth-pending");
    return;
  }

  const vaultReady = ensureKey().then(() => loadSettings()).then(() => loadAccounts()).then(() => {
    const el = document.querySelector("#landingCount");
    if (el) el.textContent = getAccounts().length;
  });

  const importBtn = document.querySelector("#importVaultBtn");
  const exportBtn = document.querySelector("#exportVaultBtn");
  const fileInput = document.querySelector("#vaultFileInput");
  const transferStatus = document.querySelector("#vaultTransferStatus");

  function showTransferStatus(message, isError = false) {
    showTemporaryMessage(transferStatus, message, { variant: isError ? "error" : "" });
  }

  exportBtn.addEventListener("click", async () => {
    try {
      await vaultReady;
      downloadDecodedVault(getAccounts());
      showTransferStatus("Decoded vault exported. Keep the file secure.");
    } catch {
      showTransferStatus("The vault could not be exported.", true);
    }
  });

  importBtn.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;

    try {
      await vaultReady;
      const importedAccounts = parseDecodedVault(await file.text());
      const yes = await showConfirm({
        title: "Import decoded vault?",
        message: `This will replace all ${getAccounts().length} existing accounts with ${importedAccounts.length} imported accounts.`,
        confirmLabel: "Replace vault"
      });
      if (!yes) return;

      setAccounts(importedAccounts);
      await saveAccounts();
      document.querySelector("#landingCount").textContent = importedAccounts.length;
      showTransferStatus(`${importedAccounts.length} accounts imported and encrypted.`);
    } catch (error) {
      showTransferStatus(error instanceof Error ? error.message : "The vault could not be imported.", true);
    } finally {
      fileInput.value = "";
    }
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
