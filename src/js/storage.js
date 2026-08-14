import { deriveAccountKey, deriveKey, encryptText, decryptText, exportKey, importKey, generateAccountSalt, generateSalt, clearCryptoKey } from "./crypto.js";
import { animateUnlock, buildLockOverlay, showTemporaryMessage } from "./ui.js";
import { sortAccounts } from "./validation.js";
import { getAccounts, getCryptoKey, setAccounts, setCryptoKey, setSettings, STORAGE_KEY, SALT_KEY, VERIFY_KEY, KEY_CACHE } from "./state.js";

const DATA_URL = "../json/data.json";
const SETTINGS_URL = "../json/settings.json";
const ENCRYPTED_ACCOUNT_FIELDS = ["username", "email", "password", "note"];
let settingsPromise = null;

function revealVaultContent() {
  document.body.classList.remove("vault-auth-pending");
}

export function loadSettings() {
  if (!settingsPromise) {
    settingsPromise = fetch(SETTINGS_URL).then(async response => {
      if (!response.ok) throw new Error("Could not load settings.json.");
      setSettings(await response.json());
    });
  }
  return settingsPromise;
}

export async function ensureKey() {
  const settingsReady = loadSettings().catch(() => {});

  if (getCryptoKey()) {
    revealVaultContent();
    return getCryptoKey();
  }

  const cachedKey = sessionStorage.getItem(KEY_CACHE);
  if (cachedKey) {
    try {
      const key = await importKey(cachedKey);
      setCryptoKey(key);
      revealVaultContent();
      return key;
    } catch {
      sessionStorage.removeItem(KEY_CACHE);
    }
  }

  let salt = localStorage.getItem(SALT_KEY);
  let verifyToken = localStorage.getItem(VERIFY_KEY);

  if (!salt || !verifyToken) {
    try {
      const resp = await fetch(DATA_URL);
      const cfg = await resp.json();
      if (cfg.salt) {
        localStorage.setItem(SALT_KEY, cfg.salt);
        salt = cfg.salt;
      }
      if (cfg.verify) {
        localStorage.setItem(VERIFY_KEY, cfg.verify);
        verifyToken = cfg.verify;
      }
    } catch {}
  }

  const mode = salt ? "unlock" : "create";
  const overlay = buildLockOverlay(mode);
  document.body.prepend(overlay);

  const form = overlay.querySelector("#lockForm");
  const passwordInput = overlay.querySelector("#lockPassword");
  const confirmInput = overlay.querySelector("#lockConfirm");
  const errorEl = overlay.querySelector("#lockError");
  const lockIcon = overlay.querySelector("#lockIcon");

  passwordInput.focus();

  return new Promise((resolve) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const pw = passwordInput.value;
      if (!pw) return;

      if (mode === "create") {
        const confirm = confirmInput.value;
        if (pw !== confirm) {
          await settingsReady;
          showTemporaryMessage(errorEl, "Passwords do not match.", { hideWhenEmpty: true });
          return;
        }

        const newSalt = generateSalt();
        localStorage.setItem(SALT_KEY, newSalt);
        const key = await deriveKey(pw, newSalt);
        setCryptoKey(key);
        const token = await encryptText(key, "ok");
        localStorage.setItem(VERIFY_KEY, token);
        sessionStorage.setItem(KEY_CACHE, await exportKey(key));
        revealVaultContent();
        await animateUnlock(overlay);
        resolve(key);
        return;
      }

      const key = await deriveKey(pw, salt);
      let token = localStorage.getItem(VERIFY_KEY);

      if (!token) {
        try {
          const resp = await fetch(DATA_URL);
          const cfg = await resp.json();
          if (cfg.verify) {
            localStorage.setItem(VERIFY_KEY, cfg.verify);
            token = cfg.verify;
          }
        } catch {}
      }

      if (token) {
        let ok = false;
        try {
          const result = await decryptText(key, token);
          if (result === "ok") ok = true;
        } catch {}

        if (ok) {
          setCryptoKey(key);
          sessionStorage.setItem(KEY_CACHE, await exportKey(key));
          revealVaultContent();
          await animateUnlock(overlay);
          resolve(key);
          return;
        }
      } else {
        setCryptoKey(key);
        const newToken = await encryptText(key, "ok");
        localStorage.setItem(VERIFY_KEY, newToken);
        sessionStorage.setItem(KEY_CACHE, await exportKey(key));
        revealVaultContent();
        await animateUnlock(overlay);
        resolve(key);
        return;
      }

      await settingsReady;
      showTemporaryMessage(errorEl, "Incorrect master password.", { hideWhenEmpty: true });
      passwordInput.value = "";
      passwordInput.focus();
      lockIcon.classList.add("shake");
      setTimeout(() => lockIcon.classList.remove("shake"), 400);
    });
  });
}

export async function loadAccounts() {
  let needsMigration = false;

  try {
    const response = await fetch(DATA_URL);
    const data = await response.json();
    setAccounts(data.accounts || data);

    if (data.salt && !localStorage.getItem(SALT_KEY)) localStorage.setItem(SALT_KEY, data.salt);
    if (data.verify && !localStorage.getItem(VERIFY_KEY)) localStorage.setItem(VERIFY_KEY, data.verify);
  } catch {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const data = JSON.parse(stored);
        setAccounts(data.accounts || data);
        if (data.salt && !localStorage.getItem(SALT_KEY)) localStorage.setItem(SALT_KEY, data.salt);
        if (data.verify && !localStorage.getItem(VERIFY_KEY)) localStorage.setItem(VERIFY_KEY, data.verify);
      } catch {
        setAccounts([]);
      }
    } else {
      setAccounts([]);
    }
  }

  const cryptoKey = getCryptoKey();
  if (cryptoKey) {
    let attempted = 0;
    let failed = 0;

    for (const account of getAccounts()) {
      if (account.encrypted === true) {
        const decryptKey = account.encryption_salt
          ? await deriveAccountKey(cryptoKey, account.encryption_salt)
          : cryptoKey;
        for (const field of ENCRYPTED_ACCOUNT_FIELDS) {
          if (account[field]) {
            attempted++;
            try {
              account[field] = await decryptText(decryptKey, account[field]);
            } catch {
              failed++;
            }
          }
        }
      } else {
        needsMigration = true;
      }
    }

    if (attempted > 0 && failed === attempted) {
      clearCryptoKey();
      sessionStorage.removeItem(KEY_CACHE);
      sessionStorage.setItem("pm-corrupt", "1");
      localStorage.removeItem(SALT_KEY);
      localStorage.removeItem(VERIFY_KEY);
      setAccounts([]);
      location.href = "index.html";
      return;
    }

    if (needsMigration) await saveAccounts();
  }
}

export async function saveAccounts() {
  const sorted = sortAccounts(getAccounts());

  const toSave = sorted.map(account => ({ ...account }));
  const cryptoKey = getCryptoKey();
  if (cryptoKey) {
    for (const account of toSave) {
      if (!account.encryption_salt) account.encryption_salt = generateAccountSalt();
      const accountKey = await deriveAccountKey(cryptoKey, account.encryption_salt);
      for (const field of ENCRYPTED_ACCOUNT_FIELDS) {
        if (account[field]) account[field] = await encryptText(accountKey, account[field]);
      }
      account.encrypted = true;
    }
  } else {
    for (const account of toSave) account.encrypted = account.encrypted === true;
  }

  const payload = {
    total: toSave.length,
    total_encrypted: toSave.filter(a => a.encrypted).length,
    accounts: toSave
  };

  const salt = localStorage.getItem(SALT_KEY);
  const verify = localStorage.getItem(VERIFY_KEY);
  if (salt) payload.salt = salt;
  if (verify) payload.verify = verify;

  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));

  try {
    await fetch("/api/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
  } catch {}
}
