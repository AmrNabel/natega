'use client';

import { useEffect, useRef, useState } from 'react';

// case_desc is stored as a 1-digit code (cc) to keep the DB small.
const CASES = ['ناجح دور أول', 'دور ثان', 'راسب دور أول', 'غياب كلى دور أول'];

export default function Page() {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef(null);

  // Debounced search: fetch /api/search on every keystroke, cancel stale requests.
  useEffect(() => {
    const raw = q.trim();
    if (raw.length < 2) { setRows([]); setBusy(false); setError(''); return; }
    const t = setTimeout(async () => {
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      setBusy(true); setError('');
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(raw)}`, { signal: ac.signal });
        if (!res.ok) throw new Error(res.status);
        setRows(await res.json());
      } catch (e) {
        if (e.name !== 'AbortError') { setError('حدث خطأ أثناء البحث'); console.error(e); }
      } finally {
        if (abortRef.current === ac) setBusy(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <main className="wrap">
      <h1>نتيجة الثانوية العامة</h1>
      <p className="sub">ابحث بالاسم أو برقم الجلوس</p>

      <div className="search">
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="اكتب الاسم أو رقم الجلوس…"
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
              <span className="pill total">المجموع: {r.total} / 320</span>
              <span className="pill total">النسبة: {(r.total / 320 * 100).toFixed(1)}%</span>
              <span className={'pill state ' + (r.cc === 0 ? 'ok' : 'no')}>
                {CASES[r.cc] ?? '—'}
              </span>
            </div>
          </li>
        ))}
      </ul>

      {!busy && q.trim().length >= 2 && rows.length === 0 && !error && (
        <p className="msg">لا توجد نتائج</p>
      )}
    </main>
  );
}
