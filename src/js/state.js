export const STORAGE_KEY = "password-manager-accounts";
export const SALT_KEY = "pm-salt";
export const VERIFY_KEY = "pm-verify";
export const KEY_CACHE = "pm-key";

let accounts = [];
let settings = null;
let cryptoKey = null;

export function getAccounts() {
  return accounts;
}

export function setAccounts(nextAccounts) {
  accounts = nextAccounts;
}

export function getMaxPerPage() {
  return settings.maxPerPage;
}

export function getResultCardHeight() {
  return settings.resultCardHeight;
}

export function getResultCardGap() {
  return settings.resultCardGap;
}

export function getMessageDisplayTime() {
  return settings?.messageDisplayTime ?? 3000;
}

export function setSettings(nextSettings) {
  if (!Number.isInteger(nextSettings?.max_per_page) || nextSettings.max_per_page <= 0) {
    throw new Error("settings.json must define a positive integer max_per_page.");
  }

  if (!nextSettings.result_card_height || !nextSettings.result_card_gap) {
    throw new Error("settings.json must define result_card_height and result_card_gap.");
  }

  if (!Number.isInteger(nextSettings.message_display_time_ms) || nextSettings.message_display_time_ms <= 0) {
    throw new Error("settings.json must define a positive integer message_display_time_ms.");
  }

  settings = {
    maxPerPage: nextSettings.max_per_page,
    resultCardHeight: nextSettings.result_card_height,
    resultCardGap: nextSettings.result_card_gap,
    messageDisplayTime: nextSettings.message_display_time_ms
  };
}

export function getCryptoKey() {
  return cryptoKey;
}

export function setCryptoKey(nextKey) {
  cryptoKey = nextKey;
}
