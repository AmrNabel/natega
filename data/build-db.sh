#!/usr/bin/env bash
# Rebuild public/natega.sqlite from the exam .xlsx.
# Usage: ./data/build-db.sh "/path/to/result.xlsx"
set -euo pipefail
XLSX="${1:?pass the xlsx path}"
DIR="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d)"

echo "unzipping…"
unzip -oq "$XLSX" -d "$TMP/x"

# extract.mjs reads $TMP/x/xl/{sharedStrings,worksheets/sheet1}.xml, writes $TMP/data.tsv
X="$TMP/x" OUT="$TMP/data.tsv" node --max-old-space-size=4096 "$DIR/data/extract.mjs"

echo "building sqlite…"
rm -f "$DIR/public/natega.sqlite"
sqlite3 "$DIR/public/natega.sqlite" <<SQL
PRAGMA page_size=4096;
CREATE TABLE imp(seating_no INTEGER, name TEXT, norm TEXT, total REAL, case_desc TEXT);
.mode tabs
.import $TMP/data.tsv imp
-- case_desc -> 1-digit code (cc); keep CASES[] in app/page.jsx in the same order.
CREATE TABLE students(seating_no INTEGER PRIMARY KEY, name TEXT, total REAL, cc INTEGER);
INSERT INTO students SELECT seating_no, name, total,
  CASE case_desc WHEN 'ناجح دور أول' THEN 0 WHEN 'دور ثان' THEN 1
                 WHEN 'راسب دور أول' THEN 2 WHEN 'غياب كلى دور أول' THEN 3 ELSE 9 END
  FROM imp;
-- contentless FTS: keeps the search index, drops the redundant name copy (161MB -> 85MB).
CREATE VIRTUAL TABLE students_fts USING fts5(norm, content='', tokenize="unicode61 remove_diacritics 2");
INSERT INTO students_fts(rowid,norm) SELECT seating_no,norm FROM imp;
INSERT INTO students_fts(students_fts) VALUES('optimize');
DROP TABLE imp;
VACUUM;
-- sanity: any unmapped case_desc shows up as cc=9
SELECT 'WARN unmapped cc=9 rows:', count(*) FROM students WHERE cc=9;
SQL

rm -rf "$TMP"
echo "done -> public/natega.sqlite"
