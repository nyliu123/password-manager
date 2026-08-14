import { getMessageDisplayTime } from "./state.js";

const messageTimers = new WeakMap();

export function clearTemporaryMessage(element, { hideWhenEmpty = false } = {}) {
  if (!element) return;
  const timer = messageTimers.get(element);
  if (timer) clearTimeout(timer);
  messageTimers.delete(element);
  element.textContent = "";
  element.classList.remove("success", "error");
  element.classList.toggle("hidden", hideWhenEmpty);
}

export function showTemporaryMessage(element, message, { variant = "", hideWhenEmpty = false } = {}) {
  if (!element) return;
  clearTemporaryMessage(element, { hideWhenEmpty });
  element.textContent = message;
  element.classList.remove("hidden");
  if (variant) element.classList.add(variant);

  const timer = setTimeout(() => {
    clearTemporaryMessage(element, { hideWhenEmpty });
  }, getMessageDisplayTime());
  messageTimers.set(element, timer);
}

export function showConfirm({ title, message, confirmLabel, danger = true }) {
  const overlay = document.createElement("div");
  overlay.className = "confirm-overlay";
  overlay.innerHTML = `
    <div class="confirm-card">
      <h3>${title}</h3>
      <p>${message}</p>
      <div class="confirm-actions">
        <button class="confirm-yes${danger ? "" : " confirm-neutral"}">${confirmLabel}</button>
        <button class="confirm-no">Cancel</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  return new Promise((resolve) => {
    const remove = () => { overlay.remove(); resolve(false); };
    overlay.querySelector(".confirm-no").addEventListener("click", remove);
    overlay.addEventListener("click", (e) => { if (e.target === overlay) remove(); });
    overlay.querySelector(".confirm-yes").addEventListener("click", () => {
      overlay.remove();
      resolve(true);
    });
  });
}

export function buildLockOverlay(mode) {
  const existing = document.querySelector("#lockOverlay");
  if (existing) existing.remove();

  const overlay = document.createElement("div");
  overlay.id = "lockOverlay";
  overlay.className = "lock-overlay";
  const eyeSvg = `
    <span class="asset-icon eye-off" aria-hidden="true"></span>
    <span class="asset-icon eye-on hidden" aria-hidden="true"></span>`;

  overlay.innerHTML = `
    <div class="lock-card">
      <span class="lock-icon" id="lockIcon">🔒</span>
      <h2 id="lockTitle">${mode === "create" ? "Create Vault" : "Unlock Vault"}</h2>
      <p class="lock-subtitle" id="lockSubtitle">${mode === "create" ? "Choose a master password to encrypt your accounts" : "Enter your master password"}</p>
      <form id="lockForm">
        <div class="password-wrap">
          <input id="lockPassword" type="password" placeholder="Master password" autocomplete="off" spellcheck="false">
          <span class="eye-toggle">${eyeSvg}</span>
        </div>
        <div class="password-wrap ${mode === "create" ? "" : "hidden"}">
          <input id="lockConfirm" type="password" placeholder="Confirm password" autocomplete="off" spellcheck="false">
          <span class="eye-toggle">${eyeSvg}</span>
        </div>
        <p id="lockError" class="lock-error hidden"></p>
        <button type="submit" id="lockSubmit">${mode === "create" ? "Create vault" : "Unlock"}</button>
      </form>
    </div>`;
  return overlay;
}

export async function animateUnlock(overlay) {
  const icon = overlay.querySelector("#lockIcon");
  icon.textContent = "🔓";
  icon.classList.add("unlocked");
  await new Promise(r => setTimeout(r, 700));
  overlay.classList.add("fade-out");
  await new Promise(r => setTimeout(r, 500));
  overlay.remove();
}

export function setupEyeToggles() {
  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".eye-toggle");
    if (!btn) return;
    const wrap = btn.closest(".password-wrap");
    const input = wrap.querySelector("input");
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    btn.querySelector(".eye-off").classList.toggle("hidden", show);
    btn.querySelector(".eye-on").classList.toggle("hidden", !show);
  });
}

const FALLBACK_ICON = "../assets/fallback-lock.svg";

function createIconUrl(account) {
  try {
    const origin = new URL(account.url).origin;
    return `${origin}/favicon.ico`;
  } catch {
    return null;
  }
}

export function setSiteIcon(img, account) {
  img.src = FALLBACK_ICON;
  img.alt = `${account.name} icon`;
  const faviconUrl = createIconUrl(account);
  if (!faviconUrl) return;
  const probe = new Image();
  probe.onload = () => { img.src = faviconUrl; };
  probe.src = faviconUrl;
}
