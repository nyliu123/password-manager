# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

A multi-page password manager built with vanilla HTML, CSS, and JS. Uses a Node.js server to persist changes to `src/json/data.json` (the canonical data store), with localStorage as a fallback when the server isn't running.

## Running the app

```bash
node server.js
# Open http://localhost:3000
```

Without the server, pages can be opened directly from `src/html/` (e.g., `file://.../src/html/index.html`), but mutations (add/edit/delete) won't persist to `src/json/data.json` — they'll only hit localStorage and be lost on the next page load.

## File structure

- `server.js` — Node.js static file server + `POST /api/accounts` endpoint that writes `src/json/data.json`
- `src/html/index.html` — landing page with "Open vault" (→ search.html) and "New account" (→ new.html)
- `src/html/search.html` — search with magnifying glass button, results shown as overview cards, click navigates to details.html?id=xxx
- `src/html/new.html` — add account form
- `src/html/details.html` — view single account (copy buttons on all fields, eye toggle for password), edit mode (inline form), delete with confirmation
- `src/js/main.js` — module entrypoint + page router
- `src/js/storage.js` — vault unlock, load/save, and encryption persistence wiring
- `src/js/pages/` — page-specific logic modules
- `src/css/styles.css` — stylesheet entrypoint importing smaller CSS files grouped by UI area
- `src/css/pages/` — page-specific styles
- `src/assets/` — SVG icons and favicon
- `src/json/data.json` — canonical data store: `{ "total": N, "accounts": [...] }`

## Data model

```json
{
  "total": 2,
  "total_encrypted": 2,
  "salt": "master-password-salt-hex",
  "verify": "encrypted-verification-token-base64",
  "accounts": [
    {
      "id": "uuid",
      "name": "Website name",
      "url": "https://example.com",
      "username": "encrypted-or-plaintext-username",
      "email": "encrypted-or-plaintext-email@example.com",
      "password": "encrypted-or-plaintext-password",
      "labels": ["work", "banking"],
      "encryption_salt": "per-account-salt-hex",
      "encrypted": true
    }
  ]
}
```

Top-level fields:
- `total` — number of account records.
- `total_encrypted` — number of account records marked with `encrypted: true`.
- `salt` — optional vault-level PBKDF2 salt synced from localStorage once a vault exists.
- `verify` — optional AES-GCM encrypted verification token used to validate the master password.
- `accounts` — account record array.

Account fields:
- `id` — UUID string.
- `name` — website/service display name.
- `url` — website URL, may be empty.
- `username`, `email`, `password` — plaintext in memory; encrypted base64 strings in `src/json/data.json` when `encrypted` is `true`. Empty strings are allowed for username/email.
- `labels` — array of label strings.
- `encryption_salt` — per-account salt used to derive an account-specific AES-GCM key from the vault key.
- `encrypted` — whether sensitive account fields are stored encrypted at rest.

Passwords are encrypted at rest using **AES-256-GCM**. A master password (set on first vault access) is derived into a 256-bit key via **PBKDF2** (600,000 iterations, SHA-256). A random 16-byte salt and a verification token are stored in localStorage. The index page loads without prompting — it only shows the account count. All other pages prompt for the master password, derive the key, then decrypt passwords into memory. Plaintext passwords from before encryption was enabled are migrated on first save (the decrypt attempt silently falls back).

`loadAccounts()` fetches `src/json/data.json` on every page load, then decrypts passwords if `cryptoKey` is set. `saveAccounts()` encrypts passwords before POSTing to `/api/accounts` (which writes `src/json/data.json`) and also writes to localStorage as a fallback. The in-memory `accounts` array always holds plaintext passwords.

## Key functions in app.js

- `ensureKey()` — prompts for master password (create or unlock), derives AES-256-GCM key, caches it
- `deriveKey(password, salt)` — PBKDF2 with 600k iterations → AES-256-GCM CryptoKey
- `encryptText(key, plaintext)` / `decryptText(key, base64)` — AES-256-GCM with random 12-byte IV, returns base64
- `loadAccounts()` / `saveAccounts()` — async, read/write with encryption layer
- `validateAccount(account)` — name or URL required; username or email required; password required; email must be valid if provided
- Pages self-initialize via `body[data-page]`: `initIndexPage()`, `initSearchPage()`, `initNewPage()`, `initDetailsPage()`
- Details page passes account ID via URL query param (`?id=uuid`)
