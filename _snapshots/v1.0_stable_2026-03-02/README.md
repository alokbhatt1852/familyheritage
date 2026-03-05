# Family Heritage — Snapshot v1.0 Stable
**Created:** 2026-03-02 00:59 IST

## What's included
This is a complete snapshot of the working application state. It includes:
- All source files (`src/` directory — 13 files)
- Config files (`index.html`, `package.json`, `tailwind.config.js`, `.env`, `postcss.config.js`, `vite.config.js`)

## Features at this checkpoint
- Firebase Auth (email/password login + signup)
- Firestore CRUD for family members
- Bidirectional relationship sync (spouse, auto-linked parents)
- D3.js family tree visualization with spouse dedup
- Google Places autocomplete on all 3 location fields
- Dark mode toggle
- Responsive Tailwind CSS design

## How to restore
To revert to this snapshot, copy the contents of this folder back:
```
xcopy /E /I /Y "_snapshots\v1.0_stable_2026-03-02\src" "src"
copy "_snapshots\v1.0_stable_2026-03-02\index.html" .
copy "_snapshots\v1.0_stable_2026-03-02\package.json" .
copy "_snapshots\v1.0_stable_2026-03-02\tailwind.config.js" .
copy "_snapshots\v1.0_stable_2026-03-02\vite.config.js" .
copy "_snapshots\v1.0_stable_2026-03-02\postcss.config.js" .
```
(Do NOT overwrite `.env` unless your keys have changed.)
