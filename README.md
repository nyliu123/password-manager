# Password Manager

A local Electron password manager built with vanilla HTML, CSS, JavaScript, and a small embedded Node.js server. It can also run in a regular browser for development.

## Features

- Local password vault with a master password
- AES-256-GCM encryption for sensitive account fields
- PBKDF2 key derivation with 600,000 SHA-256 iterations
- Add, search, view, edit, and delete account records
- Label filtering and paginated search results
- Copy buttons for account details
- Password visibility toggles
- Site favicon loading with a local fallback icon
- No frontend framework or database required

## Requirements

- Node.js 22.12 or newer
- pnpm 10 or newer

## Run the desktop app

```bash
pnpm install
pnpm start
```

Electron copies the existing `src/json/data.json` into its per-user application data directory the first time it starts. Desktop edits are saved to that copy, so an installed application never needs to write into its own program files.

## Run in a browser

```bash
pnpm serve
```

Then open:

```text
http://localhost:3000
```

## Important storage note

For persistent browser-mode edits, run the Node.js server. When served by `server.js`, add/edit/delete operations are written to:

```text
src/json/data.json
```

If you open the HTML files directly from `src/html/`, the app can still run, but mutations only use `localStorage` and will not persist back to `src/json/data.json`.

## Project structure

```text
password-manager/
├── electron/main.js       # Electron main process and desktop window
├── package.json           # pnpm and Electron scripts
├── launch.bat             # Windows desktop launcher
├── CLAUDE.md              # Developer notes for Claude Code
└── src/
    ├── assets/            # SVG icons and favicon
    ├── css/               # Stylesheets
    │   └── pages/         # Page-specific styles
    ├── html/              # App pages
    ├── js/                # JavaScript modules
    │   └── pages/         # Page-specific logic
    └── json/              # Data and settings JSON
```

## Pages

- `src/html/index.html` — landing page and vault entry
- `src/html/search.html` — search, label filters, and results
- `src/html/new.html` — add a new account
- `src/html/details.html` — view, copy, edit, and delete an account

## Data model

The canonical data file is `src/json/data.json`.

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
      "note": "encrypted-or-plaintext account note",
      "labels": ["work", "banking"],
      "encryption_salt": "per-account-salt-hex",
      "encrypted": true
    }
  ]
}
```

Sensitive fields (`username`, `email`, `password`, and `note`) are plaintext only in memory after unlocking the vault. When `encrypted` is `true`, those fields are stored encrypted in `src/json/data.json`.

## Encryption behavior

- The master password is set on first vault access.
- A vault key is derived with PBKDF2 using 600,000 SHA-256 iterations.
- Sensitive account fields are encrypted with AES-256-GCM.
- Each account can use a per-account `encryption_salt`.
- A verification token is used to confirm the master password on unlock.
- Plaintext account records are migrated on the next save after unlocking.

## API

The server exposes one write endpoint:

```http
POST /api/accounts
Content-Type: application/json
```

Expected payload:

```json
{
  "total": 1,
  "accounts": []
}
```

The server validates that `total` is a number and `accounts` is an array, then writes the payload to `src/json/data.json`.

## Development

There is no frontend build step. Edit the files under `src/` and restart or refresh the app.

Run the desktop/server syntax checks with:

```bash
pnpm check
```

## Security notes

This project is intended as a local password manager demo/app. Keep `src/json/data.json` private, especially if it contains real accounts. Even though sensitive fields are encrypted at rest, avoid committing personal vault data to public repositories.
