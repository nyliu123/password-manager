import { getAccounts, setAccounts } from "../state.js";
import { ensureKey, loadAccounts, loadSettings, saveAccounts } from "../storage.js";
import { getSelectedLabels, renderLabelCheckboxes } from "../labels.js";
import { normalize, normalizeUrl, sortAccounts, validateAccount } from "../validation.js";
import { clearTemporaryMessage, showTemporaryMessage } from "../ui.js";

export function initNewPage() {
  const form = document.querySelector("#accountForm");
  const formError = document.querySelector("#formError");

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const data = new FormData(form);
    const account = {
      id: crypto.randomUUID(),
      name: normalize(data.get("name")),
      url: normalizeUrl(data.get("url")),
      username: normalize(data.get("username")),
      email: normalize(data.get("email")),
      password: normalize(data.get("password")),
      note: normalize(data.get("note")),
      labels: getSelectedLabels("labelCheckboxes", "customLabel")
    };

    const error = validateAccount(account);
    if (error) {
      showTemporaryMessage(formError, error);
      return;
    }

    clearTemporaryMessage(formError);
    setAccounts(sortAccounts([...getAccounts(), account]));
    await saveAccounts();
    form.reset();
    document.querySelector("#customLabel").value = "";
    renderLabelCheckboxes("labelCheckboxes", []);
    showTemporaryMessage(formError, "Account added.", { variant: "success" });
  });

  ensureKey().then(() => loadSettings()).then(() => loadAccounts()).then(() => renderLabelCheckboxes("labelCheckboxes", []));
}
