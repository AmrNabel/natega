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
CREATE TABLE students(seating_no INTEGER PRIMARY KEY, name TEXT, total REAL, case_desc TEXT);
INSERT INTO students SELECT seating_no,name,total,case_desc FROM imp;
CREATE VIRTUAL TABLE students_fts USING fts5(norm, seating_no UNINDEXED, tokenize="unicode61 remove_diacritics 2");
INSERT INTO students_fts(rowid,norm,seating_no) SELECT seating_no,norm,seating_no FROM imp;
INSERT INTO students_fts(students_fts) VALUES('optimize');
DROP TABLE imp;
VACUUM;
SQL

rm -rf "$TMP"
echo "done -> public/natega.sqlite"
