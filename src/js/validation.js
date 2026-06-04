export const normalize = value => String(value || "").trim();
export const normalizeLower = value => normalize(value).toLowerCase();

export const normalizeUrl = value => {
  const trimmed = normalize(value);
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

export const sortAccounts = items => [...items].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));

export function validateAccount(account) {
  if (!account.name && !account.url) return "Website name or URL must not be empty.";
  if (account.url && !/^https?:\/\/.+\..+/.test(account.url)) return "URL must be a valid address (e.g. https://example.com).";
  if (!account.password) return "Password must not be empty.";
  if (!account.username && !account.email) return "Username or email must not be empty.";
  if (account.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(account.email)) return "Email address is not valid.";
  const badLabel = (account.labels || []).find(l => !/^[A-Za-z]+$/.test(l));
  if (badLabel) return `Label "${badLabel}" must contain only letters.`;
  return "";
}
