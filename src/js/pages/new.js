import { getAccounts, setAccounts } from "../state.js";
import { ensureKey, loadAccounts, saveAccounts } from "../storage.js";
import { getSelectedLabels, renderLabelCheckboxes } from "../labels.js";
import { normalize, normalizeUrl, sortAccounts, validateAccount } from "../validation.js";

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
      labels: getSelectedLabels("labelCheckboxes", "customLabel")
    };

    const error = validateAccount(account);
    if (error) {
      formError.textContent = error;
      setTimeout(() => { formError.textContent = ""; }, 1000);
      return;
    }

    formError.textContent = "";
    setAccounts(sortAccounts([...getAccounts(), account]));
    await saveAccounts();
    form.reset();
    document.querySelector("#customLabel").value = "";
    renderLabelCheckboxes("labelCheckboxes", []);
    formError.textContent = "Account added.";
    formError.classList.add("success");
    setTimeout(() => { formError.textContent = ""; formError.classList.remove("success"); }, 3000);
  });

  ensureKey().then(() => loadAccounts()).then(() => renderLabelCheckboxes("labelCheckboxes", []));
}
