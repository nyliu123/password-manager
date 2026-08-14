import { getAccounts, getMessageDisplayTime, setAccounts } from "../state.js";
import { ensureKey, loadAccounts, loadSettings, saveAccounts } from "../storage.js";
import { getSelectedLabels, renderLabelCheckboxes } from "../labels.js";
import { normalize, normalizeUrl, sortAccounts, validateAccount } from "../validation.js";
import { clearTemporaryMessage, setSiteIcon, showConfirm, showTemporaryMessage } from "../ui.js";

export function initDetailsPage() {
  const params = new URLSearchParams(window.location.search);
  const accountId = params.get("id");

  const detailContent = document.querySelector("#detailContent");
  const editContent = document.querySelector("#editContent");
  const detailTitle = document.querySelector("#detailTitle");

  let account = null;

  function renderDetail() {
    if (!account) {
      detailContent.innerHTML = '<div class="empty-state">Account not found.</div>';
      return;
    }

    detailTitle.textContent = account.name;

    const icon = document.querySelector("#detailIcon");
    setSiteIcon(icon, account);

    document.querySelector("#detailName").textContent = account.name;

    const urlLink = document.querySelector("#detailUrl");
    urlLink.textContent = account.url || "No URL provided";
    if (account.url) urlLink.href = account.url;
    else urlLink.removeAttribute("href");

    const labelsRow = document.querySelector("#detailLabels");
    labelsRow.innerHTML = "";
    (account.labels || []).forEach(label => {
      const chip = document.createElement("span");
      chip.className = "label-chip";
      chip.textContent = label;
      labelsRow.append(chip);
    });
    if (!account.labels?.length) labelsRow.remove();

    document.querySelector("#fieldName").textContent = account.name;
    document.querySelector("#fieldUrl").textContent = account.url || "—";
    document.querySelector("#fieldUsername").textContent = account.username || "—";
    document.querySelector("#fieldEmail").textContent = account.email || "—";
    document.querySelector("#fieldLabels").textContent = (account.labels || []).join(", ") || "—";
    document.querySelector("#fieldNote").textContent = account.note || "—";

    const passwordSpan = document.querySelector("#fieldPassword");
    passwordSpan.textContent = account.password ? "•".repeat(Math.min(Math.max(account.password.length, 8), 18)) : "—";
    passwordSpan.dataset.password = account.password || "";
    passwordSpan.classList.add("masked");

    document.querySelector("#eyeOffIcon").classList.remove("hidden");
    document.querySelector("#eyeOnIcon").classList.add("hidden");
  }

  function populateEditForm() {
    document.querySelector("#editId").value = account.id;
    document.querySelector("#editName").value = account.name;
    document.querySelector("#editUrl").value = account.url || "";
    document.querySelector("#editUsername").value = account.username || "";
    document.querySelector("#editEmail").value = account.email || "";
    document.querySelector("#editPassword").value = account.password || "";
    document.querySelector("#editNote").value = account.note || "";
    document.querySelector("#editCustomLabel").value = "";
    renderLabelCheckboxes("editLabelCheckboxes", account.labels || []);
  }

  document.querySelector("#eyeBtn").addEventListener("click", () => {
    const passwordSpan = document.querySelector("#fieldPassword");
    const eyeOffIcon = document.querySelector("#eyeOffIcon");
    const eyeOnIcon = document.querySelector("#eyeOnIcon");
    const isMasked = passwordSpan.classList.contains("masked");

    if (isMasked) {
      passwordSpan.textContent = passwordSpan.dataset.password || "—";
      passwordSpan.classList.remove("masked");
      eyeOffIcon.classList.add("hidden");
      eyeOnIcon.classList.remove("hidden");
    } else {
      const pw = passwordSpan.dataset.password || "";
      passwordSpan.textContent = pw ? "•".repeat(Math.min(Math.max(pw.length, 8), 18)) : "—";
      passwordSpan.classList.add("masked");
      eyeOffIcon.classList.remove("hidden");
      eyeOnIcon.classList.add("hidden");
    }
  });

  function createCopyIcon(copied = false) {
    const icon = document.createElement("span");
    icon.className = `asset-icon ${copied ? "check-icon" : "copy-icon"}`;
    icon.setAttribute("aria-hidden", "true");
    return icon;
  }

  document.querySelectorAll(".copy-btn[data-copy]").forEach(btn => {
    btn.classList.add("icon-btn");
    btn.setAttribute("type", "button");
    btn.setAttribute("aria-label", `Copy ${btn.dataset.copy}`);
    btn.replaceChildren(createCopyIcon());

    btn.addEventListener("click", async () => {
      const field = btn.dataset.copy;
      let value;
      if (field === "password") value = document.querySelector("#fieldPassword").dataset.password;
      else if (field === "labels") value = (account.labels || []).join(", ");
      else value = account[field] || "";
      if (!value) return;
      await navigator.clipboard.writeText(value);
      btn.replaceChildren(createCopyIcon(true));
      setTimeout(() => { btn.replaceChildren(createCopyIcon()); }, getMessageDisplayTime());
    });
  });

  document.querySelector("#editBtn").addEventListener("click", () => {
    populateEditForm();
    detailContent.classList.add("hidden");
    editContent.classList.remove("hidden");
  });

  document.querySelector("#cancelEditBtn").addEventListener("click", () => {
    detailContent.classList.remove("hidden");
    editContent.classList.add("hidden");
    clearTemporaryMessage(document.querySelector("#editError"));
  });

  document.querySelector("#editForm").addEventListener("submit", async e => {
    e.preventDefault();
    const data = new FormData(e.target);
    const updated = {
      id: data.get("id"),
      name: normalize(data.get("name")),
      url: normalizeUrl(data.get("url")),
      username: normalize(data.get("username")),
      email: normalize(data.get("email")),
      password: normalize(data.get("password")),
      note: normalize(data.get("note")),
      labels: getSelectedLabels("editLabelCheckboxes", "editCustomLabel")
    };

    const error = validateAccount(updated);
    if (error) {
      showTemporaryMessage(document.querySelector("#editError"), error);
      return;
    }

    const nextAccounts = getAccounts();
    const idx = nextAccounts.findIndex(a => a.id === updated.id);
    if (idx !== -1) nextAccounts[idx] = updated;
    setAccounts(sortAccounts(nextAccounts));
    await saveAccounts();

    account = updated;
    renderDetail();
    detailContent.classList.remove("hidden");
    editContent.classList.add("hidden");
    clearTemporaryMessage(document.querySelector("#editError"));
  });

  document.querySelector("#deleteBtn").addEventListener("click", async () => {
    const yes = await showConfirm({
      title: "Delete this account?",
      message: `"${account.name}" will be permanently removed. This action cannot be undone.`,
      confirmLabel: "Delete"
    });
    if (!yes) return;
    setAccounts(getAccounts().filter(a => a.id !== account.id));
    await saveAccounts();
    window.location.href = "search.html";
  });

  ensureKey().then(() => loadSettings()).then(() => loadAccounts()).then(() => {
    account = getAccounts().find(a => a.id === accountId);
    renderDetail();
  });
}
