# AGENTS.md

This file provides guidance to Codex when working with code in this repository.

## Project overview

A multi-page password manager built with vanilla HTML, CSS, and JavaScript. It runs as an Electron desktop app or through its Node.js server in a browser. The server persists changes to `src/json/data.json`, with localStorage as a fallback when the server is unavailable.

## Requirements

- Node.js 22.12 or newer
- pnpm 10 or newer

## Running the app

Install dependencies and start the Electron app:

```bash
pnpm install
pnpm start
```

Run in browser mode:

```bash
pnpm serve
# Open http://localhost:3000
```

Without the server, pages can be opened directly from `src/html/` (e.g., `file://.../src/html/index.html`), but mutations (add/edit/delete) won't persist to `src/json/data.json` — they'll only hit localStorage and be lost on the next page load.

## File structure

- `package.json` — pnpm scripts and Electron Builder configuration
- `electron/main.js` — Electron main process; starts the local server and opens the app window
- `server.js` — Node.js static file server + `POST /api/accounts` endpoint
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
- `src/json/data.json` — browser-mode vault seed/data file; intentionally ignored by Git
- `src/json/default-data.json` — empty vault seed bundled with desktop releases
- `src/json/settings.json` — application settings

## Checks and packaging

```bash
pnpm check
pnpm build:win
```

The Windows build uses Electron Builder's NSIS target and writes the installer to `dist/Password Manager Setup <version>.exe`. Build artifacts under `dist/` are intentionally ignored by Git and should be attached to the matching GitHub release instead of committed.

The installed desktop app copies `src/json/default-data.json` into Electron's per-user application data directory on first launch. The private development vault at `src/json/data.json` is excluded from desktop packages. Subsequent desktop edits are written to the per-user copy rather than the installation directory.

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

## Key modules and functions

- `src/js/storage.js`: `ensureKey()`, `loadAccounts()`, and `saveAccounts()` manage vault unlock and encrypted persistence.
- `src/js/crypto.js`: `deriveKey()`, `encryptText()`, and `decryptText()` implement PBKDF2 and AES-256-GCM operations.
- `src/js/validation.js`: `validateAccount()` validates account input.
- `src/js/vault-transfer.js`: exports and parses decoded vault backups.
- `src/js/main.js` routes initialization using `body[data-page]`.
- Details page passes account ID via URL query param (`?id=uuid`)

## Repository safety

- Treat the current working-tree files as the source of truth and preserve user edits.
- Keep `src/json/data.json` out of commits and release source archives because it may contain private vault data.
- Make only task-scoped changes and avoid unrelated refactors or style normalization.
- After code changes, prefer `pnpm check`; run `pnpm build:win` when packaging behavior changes or a Windows installer is requested.
