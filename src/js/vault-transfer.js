import { normalize, normalizeUrl, sortAccounts, validateAccount } from "./validation.js";

const EXPORT_FORMAT = "password-manager-decoded-vault";
const EXPORT_VERSION = 1;

function decodedAccount(account) {
  return {
    id: account.id,
    name: account.name || "",
    url: account.url || "",
    username: account.username || "",
    email: account.email || "",
    password: account.password || "",
    note: account.note || "",
    labels: Array.isArray(account.labels) ? account.labels : []
  };
}

export function serializeDecodedVault(accounts) {
  const decodedAccounts = sortAccounts(accounts).map(decodedAccount);
  const payload = {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    decoded: true,
    exported_at: new Date().toISOString(),
    total: decodedAccounts.length,
    accounts: decodedAccounts
  };
  return `${JSON.stringify(payload, null, 2)}\n`;
}

export function downloadDecodedVault(accounts) {
  const exportedVault = serializeDecodedVault(accounts);
  const date = new Date().toISOString().slice(0, 10);
  const blob = new Blob([exportedVault], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `password-vault-decoded-${date}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function parseDecodedVault(source) {
  let payload;
  try {
    payload = JSON.parse(source);
  } catch {
    throw new Error("The selected file is not valid JSON.");
  }

  const importedAccounts = Array.isArray(payload) ? payload : payload?.accounts;
  if (!Array.isArray(importedAccounts)) {
    throw new Error("The selected file does not contain an accounts array.");
  }

  const usedIds = new Set();
  const accounts = importedAccounts.map((account, index) => {
    if (!account || typeof account !== "object" || Array.isArray(account)) {
      throw new Error(`Account ${index + 1} is not a valid account object.`);
    }
    if (account.encrypted === true) {
      throw new Error("Encrypted vault files cannot be imported. Select a decoded vault export.");
    }

    let id = normalize(account.id);
    if (!id || usedIds.has(id)) id = crypto.randomUUID();
    usedIds.add(id);

    const labels = Array.isArray(account.labels)
      ? [...new Set(account.labels.map(normalize).filter(Boolean))]
      : [];
    const normalizedAccount = {
      id,
      name: normalize(account.name),
      url: normalizeUrl(account.url),
      username: normalize(account.username),
      email: normalize(account.email),
      password: normalize(account.password),
      note: normalize(account.note),
      labels
    };
    const error = validateAccount(normalizedAccount);
    if (error) throw new Error(`Account ${index + 1}: ${error}`);
    return normalizedAccount;
  });

  return sortAccounts(accounts);
}
