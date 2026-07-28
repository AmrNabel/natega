import Database from 'better-sqlite3';
import path from 'path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Must match the normalization used when building the DB (data/extract.mjs).
const norm = (s) => s
  .replace(/[ً-ٰٟـ]/g, '')
  .replace(/[أإآٱ]/g, 'ا')
  .replace(/ى/g, 'ي')
  .replace(/ة/g, 'ه')
  .replace(/ؤ/g, 'و')
  .replace(/ئ/g, 'ي')
  .replace(/\s+/g, ' ')
  .trim();

const toAscii = (s) => s.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

// Opened once per warm serverless instance (mmap read-only — cheap).
const db = new Database(path.join(process.cwd(), 'db', 'natega.sqlite'), { readonly: true, fileMustExist: true });
db.pragma('query_only = true');
const bySeating = db.prepare('SELECT seating_no, name, total, cc FROM students WHERE seating_no = ?');
const byName = db.prepare(
  `SELECT s.seating_no, s.name, s.total, s.cc
   FROM students_fts f JOIN students s ON s.seating_no = f.rowid
   WHERE students_fts MATCH ? ORDER BY f.rank LIMIT 50`,
);

export function GET(req) {
  const q = (new URL(req.url).searchParams.get('q') || '').trim();
  if (q.length < 2) return Response.json([]);

  const ascii = toAscii(q);
  let rows;
  if (/^\d+$/.test(ascii)) {
    rows = bySeating.all(Number(ascii));
  } else {
    const tokens = norm(q).split(' ').filter(Boolean);
    if (!tokens.length) return Response.json([]);
    const match = tokens.map((t) => `"${t.replace(/"/g, '')}"*`).join(' ');
    rows = byName.all(match);
  }
  // Cache identical queries at the edge for a day; results never change.
  return Response.json(rows, {
    headers: { 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' },
  });
}
