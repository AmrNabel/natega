# natega — نتيجة الثانوية العامة

Frontend-only result search over ~919k students. One page, search by name or
seating number. No backend.

## How it works

The data lives in a single **SQLite** file (`public/natega.sqlite`, ~85 MB —
contentless FTS index + status stored as a 1-digit code, small enough to ship in
the repo and serve from the app's own origin).
The browser queries it in place with [`sql.js-httpvfs`](https://github.com/phiresky/sql.js-httpvfs):
WASM SQLite reads the file over **HTTP Range requests**, fetching only the few
KB of B-tree pages each query touches. So the whole 161 MB is never downloaded —
lookups are indexed and land in milliseconds.

- Seating number → integer primary key lookup.
- Name → FTS5 word-prefix match on an Arabic-normalized column (hamza/alef/ya/ta
  folded so `أحمد` == `احمد`). The client normalizes the query the same way.

## Dev

```bash
npm run dev
```

## Deploy (static)

```bash
npm run build      # -> out/
```

Host `out/` on any static server. **The only requirement: it must support HTTP
Range requests** (nginx does by default; so do Vercel/Cloudflare Pages).

The DB is committed to the repo, so Vercel's Git deploy serves it same-origin at
`/natega.sqlite` — no separate host, no CORS. It's 85 MB, over GitHub's 50 MB
*recommended* size but under the 100 MB hard limit, so a plain `git push` works.

## Rebuild the DB (next year's file)

```bash
./data/build-db.sh "/path/to/result.xlsx"   # regenerates public/natega.sqlite
```

Expects columns in order: `seating_no, arabic_name, total_degree, student_case_desc`.
