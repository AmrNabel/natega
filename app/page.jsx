'use client';

import { useEffect, useRef, useState } from 'react';

// Must match the normalization used when building the DB (scratchpad/extract.mjs).
const norm = (s) => s
  .replace(/[ً-ٰٟـ]/g, '')
  .replace(/[أإآٱ]/g, 'ا')
  .replace(/ى/g, 'ي')
  .replace(/ة/g, 'ه')
  .replace(/ؤ/g, 'و')
  .replace(/ئ/g, 'ي')
  .replace(/\s+/g, ' ')
  .trim();

// Arabic-Indic digits -> ASCII, so ٢٠٠١ works like 2001.
const toAscii = (s) => s.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

// case_desc is stored as a 1-digit code (cc) to keep the DB small.
const CASES = ['ناجح دور أول', 'دور ثان', 'راسب دور أول', 'غياب كلى دور أول'];

export default function Page() {
  const workerRef = useRef(null);
  const seqRef = useRef(0);
  const [ready, setReady] = useState(false);
  const [q, setQ] = useState('');
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Spin up the SQLite-over-HTTP worker once, lazily on the client.
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { createDbWorker } = await import('sql.js-httpvfs');
        const worker = await createDbWorker(
          [{
            from: 'inline',
            config: { serverMode: 'full', url: '/natega.sqlite', requestChunkSize: 4096 },
          }],
          '/sqlite.worker.js',
          '/sql-wasm.wasm',
        );
        if (!alive) return;
        workerRef.current = worker;
        setReady(true);
      } catch (e) {
        setError('تعذر تحميل قاعدة البيانات');
        console.error(e);
      }
    })();
    return () => { alive = false; };
  }, []);

  // Debounced search on every keystroke.
  useEffect(() => {
    const raw = q.trim();
    if (!ready || raw.length < 2) { setRows([]); setBusy(false); return; }
    const t = setTimeout(() => runSearch(raw), 250);
    return () => clearTimeout(t);
  }, [q, ready]);

  async function runSearch(raw) {
    const seq = ++seqRef.current;
    setBusy(true); setError('');
    try {
      const ascii = toAscii(raw);
      let result;
      if (/^\d+$/.test(ascii)) {
        result = await workerRef.current.db.query(
          'SELECT seating_no, name, total, cc FROM students WHERE seating_no = ?',
          [Number(ascii)],
        );
      } else {
        const tokens = norm(raw).split(' ').filter((t) => t.length > 0);
        if (!tokens.length) { if (seq === seqRef.current) { setRows([]); setBusy(false); } return; }
        const match = tokens.map((t) => `"${t.replace(/"/g, '')}"*`).join(' ');
        result = await workerRef.current.db.query(
          `SELECT s.seating_no, s.name, s.total, s.cc
           FROM students_fts f JOIN students s ON s.seating_no = f.rowid
           WHERE students_fts MATCH ? ORDER BY f.rank LIMIT 50`,
          [match],
        );
      }
      if (seq === seqRef.current) setRows(result);
    } catch (e) {
      if (seq === seqRef.current) setError('حدث خطأ أثناء البحث');
      console.error(e);
    } finally {
      if (seq === seqRef.current) setBusy(false);
    }
  }

  return (
    <main className="wrap">
      <h1>نتيجة الثانوية العامة</h1>
      <p className="sub">ابحث بالاسم أو برقم الجلوس</p>

      <div className="search">
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={ready ? 'اكتب الاسم أو رقم الجلوس…' : 'جارٍ التحميل…'}
          disabled={!ready}
          inputMode="search"
        />
        {busy && <span className="spin" aria-label="جار البحث" />}
      </div>

      {error && <p className="msg err">{error}</p>}

      <ul className="results">
        {rows.map((r) => (
          <li key={r.seating_no} className="card">
            <div className="name">{r.name}</div>
            <div className="meta">
              <span className="pill">رقم الجلوس: {r.seating_no}</span>
              <span className="pill total">المجموع: {r.total}</span>
              <span className={'pill state ' + (r.cc === 0 ? 'ok' : 'no')}>
                {CASES[r.cc] ?? '—'}
              </span>
            </div>
          </li>
        ))}
      </ul>

      {ready && !busy && q.trim().length >= 2 && rows.length === 0 && !error && (
        <p className="msg">لا توجد نتائج</p>
      )}
    </main>
  );
}
