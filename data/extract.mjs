import fs from 'fs';

const X = process.env.X || './x';       // unzipped .xlsx dir (contains xl/…)
const OUT = process.env.OUT || './data.tsv';

// Arabic normalization: fold hamza/alef/ya/ta variants, strip tashkeel + tatweel, collapse spaces.
const norm = (s) => s
  .replace(/[ً-ٰٟـ]/g, '')
  .replace(/[أإآٱ]/g, 'ا')
  .replace(/ى/g, 'ي')
  .replace(/ة/g, 'ه')
  .replace(/ؤ/g, 'و')
  .replace(/ئ/g, 'ي')
  .replace(/\s+/g, ' ')
  .trim();

const unesc = (s) => s.includes('&')
  ? s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
  : s;

// --- shared strings -> array ---
console.error('reading sharedStrings...');
const ss = fs.readFileSync(X + '/xl/sharedStrings.xml', 'utf8');
const strings = [];
{
  const re = /<si>(.*?)<\/si>/gs;
  let m;
  while ((m = re.exec(ss)) !== null) {
    // handle <t>..</t> possibly with attrs, or run-split <r><t>..</t></r>
    const inner = m[1];
    const tRe = /<t[^>]*>(.*?)<\/t>/gs;
    let t, buf = '';
    while ((t = tRe.exec(inner)) !== null) buf += t[1];
    strings.push(unesc(buf));
  }
}
console.error('shared strings:', strings.length);

// --- stream sheet, emit TSV ---
const out = fs.createWriteStream(OUT);
const cellRe = /<c r="([A-Z]+)\d+"([^>]*)>(?:<v>(.*?)<\/v>)?<\/c>/g;
let carry = '', rowCount = 0, written = 0;

const rs = fs.createReadStream(X + '/xl/worksheets/sheet1.xml', { encoding: 'utf8', highWaterMark: 1 << 20 });

function flushRow(rowXml) {
  const cells = {};
  let c;
  cellRe.lastIndex = 0;
  while ((c = cellRe.exec(rowXml)) !== null) {
    const col = c[1], attrs = c[2], v = c[3];
    if (v === undefined) { cells[col] = ''; continue; }
    cells[col] = attrs.includes('t="s"') ? (strings[+v] ?? '') : v;
  }
  const seating = cells.A;
  if (!seating || !/^\d+$/.test(seating)) return; // skip header / bad rows
  const clean = (s) => s.replace(/[\t\r\n]+/g, ' ').trim();
  const name = clean(cells.B || '');
  const total = clean(cells.C || '');
  const desc = clean(cells.D || '');
  out.write(`${seating}\t${name}\t${norm(name)}\t${total}\t${desc}\n`);
  written++;
}

rs.on('data', (chunk) => {
  carry += chunk;
  let idx;
  while ((idx = carry.indexOf('</row>')) !== -1) {
    const rowXml = carry.slice(0, idx);
    carry = carry.slice(idx + 6);
    rowCount++;
    const start = rowXml.lastIndexOf('<row');
    if (start !== -1) flushRow(rowXml.slice(start));
  }
});

rs.on('end', () => {
  out.end(() => console.error('rows scanned:', rowCount, 'written:', written));
});
