# natega — نتيجة الثانوية العامة

Result search over ~919k students. One page, search by name or seating number.

## How it works

The data lives in a single **SQLite** file (`db/natega.sqlite`, ~85 MB —
contentless FTS index + status stored as a 1-digit code). Queries run **on the
server** in a tiny Next.js API route (`/api/search`) using `better-sqlite3`
(mmap, read-only). The browser just fetches small JSON.

- Seating number → integer primary key lookup.
- Name → FTS5 word-prefix match on an Arabic-normalized column (hamza/alef/ya/ta
  folded so `أحمد` == `احمد`). Both indexed → millisecond queries over ~1M rows.

### Why server-side (not a pure-frontend SQLite fetch)

The original design read the SQLite directly in the browser via HTTP Range
requests (`sql.js-httpvfs`). That works on plain static hosts (nginx) but
**not on Vercel**: Vercel force-compresses static assets with Brotli and offers
no opt-out (`Cache-Control: no-transform` is ignored), which breaks byte-serving
(the file length and byte offsets no longer line up). Querying on the server
sidesteps compression/Range entirely — it's Vercel's happy path.

## Dev

```bash
npm run dev
```

## Deploy

Push to Vercel (or any Node host). No config needed — `next.config.mjs` bundles
`db/natega.sqlite` into the `/api/search` function via `outputFileTracingIncludes`.

## Rebuild the DB (next year's file)

```bash
./data/build-db.sh "/path/to/result.xlsx"   # writes db/natega.sqlite
```

Expects columns in order: `seating_no, arabic_name, total_degree, student_case_desc`.
Keep `CASES[]` in `app/page.jsx` and the `CASE` mapping in `data/build-db.sh` in sync.
