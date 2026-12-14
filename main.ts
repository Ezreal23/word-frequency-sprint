// Fastest Top-10 Word Frequency Sprint in Node — entry program.
// Node 22, standard library only. Reads the one file in
// $MAKEFUN_INPUT_DIR (fallback /input) and writes the ten most frequent
// words to the matching .out file in $MAKEFUN_OUTPUT_DIR (fallback
// /output), one "word count" line each: count descending, ties in
// ascending byte order (a word that begins another comes first).
//
// Input is lowercase a-z words separated by whitespace (space, tab, LF,
// CR). Strategy for speed, benchmarked against a Map-of-strings
// reference and a Map-of-packed-numbers variant on corpora shaped like
// the described tests (prose-like, distinct-heavy, repeat-heavy,
// all-tied, long-word):
//  - One pass over the raw Buffer; no regex, no split, no decoding.
//  - Words of up to 11 letters are packed base-27 (digits 1..26) and
//    right-padded with zero digits to 11 digits. 27^11 < 2^53, so the
//    packed value is an exact integer; it is unique per word, the word
//    decodes back from it, and — because zero digits sort before every
//    letter — numeric order of packed values is exactly lexicographic
//    byte order, prefix words first. They are counted in a custom
//    open-addressing hash table over typed arrays, so the common path
//    allocates no strings at all, and the final top-10 selection among
//    them is pure numeric comparison (no decoding of losing words,
//    which matters when tens of thousands of words tie).
//  - Longer words (up to 3,000 letters in the hidden tests) are counted
//    in a Map keyed by the full word string, so words are always
//    compared in full — never by hash alone. Their top candidates are
//    merged with the short-word top ten at the end (the global top ten
//    is a subset of each group's top ten).
//  - The table is sized from the input length and doubles (rehashing)
//    if the load factor passes 0.7, so distinct-heavy inputs stay fast
//    and repeat-heavy ones stay small. Occupied slot indices are
//    recorded on insert so selection scans distinct words only, not
//    the whole table.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

// POW27[i] = 27^i, for right-padding a packed word to 11 digits and
// for decoding it back.
const POW27 = [1, 27, 729, 19683, 531441, 14348907, 387420489, 10460353203,
  282429536481, 7625597484987, 205891132094649, 5559060566555523];

function main() {
  const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  const name = readdirSync(inDir)[0];
  const buf = readFileSync(inDir + "/" + name);
  const n = buf.length;

  // Smaller inputs can hold far more distinct words per byte (short
  // words, each once) than larger prose-like ones, so they get the
  // bigger initial table; grow() covers any case this misses.
  const capMax = n < 1100000 ? 131072 : 65536;
  let cap = 1024;
  while (cap < capMax && cap * 10 < n) cap <<= 1;
  let mask = cap - 1;
  let keys = new Float64Array(cap); // packed lexKey + 1; 0 = empty slot
  let counts = new Int32Array(cap);
  let slots = new Int32Array(cap); // occupied slot indices, first `used`
  let used = 0;

  const longCounts = new Map(); // full word -> count, words over 11 letters

  function grow() {
    const oldKeys = keys;
    const oldCounts = counts;
    const oldSlots = slots;
    const oldUsed = used;
    cap <<= 1;
    mask = cap - 1;
    keys = new Float64Array(cap);
    counts = new Int32Array(cap);
    slots = new Int32Array(cap);
    for (let s = 0; s < oldUsed; s++) {
      const oi = oldSlots[s];
      const stored = oldKeys[oi];
      const lex = stored - 1;
      let h =
        Math.imul(lex | 0, 2654435761) ^
        Math.imul((lex / 4294967296) | 0, 2246822519);
      h ^= h >>> 13;
      let idx = h & mask;
      while (keys[idx] !== 0) idx = (idx + 1) & mask;
      keys[idx] = stored;
      counts[idx] = oldCounts[oi];
      slots[s] = idx;
    }
  }

  let i = 0;
  while (i < n) {
    let c = buf[i];
    if (c < 97 || c > 122) {
      i++;
      continue;
    }
    const start = i;
    let key = 0;
    let len = 0;
    // Pack at most 11 letters; buf[i] past the end is undefined, which
    // fails the a-z test, so no separate bounds check is needed here.
    while (len < 11) {
      c = buf[i];
      if (!(c >= 97 && c <= 122)) break;
      key = key * 27 + (c - 96);
      len++;
      i++;
    }
    c = buf[i];
    if (c >= 97 && c <= 122) {
      // A 12th letter: long word, scan to its end and count it by its
      // full text.
      i++;
      while (i < n) {
        c = buf[i];
        if (c < 97 || c > 122) break;
        i++;
      }
      const word = buf.toString("latin1", start, i);
      longCounts.set(word, (longCounts.get(word) || 0) + 1);
      continue;
    }
    const lex = key * POW27[11 - len];
    let h =
      Math.imul(lex | 0, 2654435761) ^
      Math.imul((lex / 4294967296) | 0, 2246822519);
    h ^= h >>> 13;
    let idx = h & mask;
    const stored = lex + 1;
    for (;;) {
      const k = keys[idx];
      if (k === stored) {
        counts[idx]++;
        break;
      }
      if (k === 0) {
        keys[idx] = stored;
        counts[idx] = 1;
        slots[used] = idx;
        if (++used * 10 > cap * 7) grow();
        break;
      }
      idx = (idx + 1) & mask;
    }
  }

  // Top ten among short words by (count desc, lexKey asc) — pure
  // numeric comparison, kept sorted best-first in two small arrays.
  const bestLex = [];
  const bestCnt = [];
  for (let s = 0; s < used; s++) {
    const idx = slots[s];
    const count = counts[idx];
    // Most distinct words lose on count alone; only load the packed
    // key for words whose count can plausibly enter the top ten.
    if (bestLex.length === 10 && count < bestCnt[9]) continue;
    const lex = keys[idx] - 1;
    if (bestLex.length === 10 && count === bestCnt[9] && lex >= bestLex[9]) {
      continue;
    }
    let pos = bestLex.length;
    while (pos > 0) {
      const bc = bestCnt[pos - 1];
      if (bc > count || (bc === count && bestLex[pos - 1] < lex)) break;
      pos--;
    }
    bestLex.splice(pos, 0, lex);
    bestCnt.splice(pos, 0, count);
    if (bestLex.length > 10) {
      bestLex.length = 10;
      bestCnt.length = 10;
    }
  }

  // Decode the short-word finalists and merge in the long words.
  const best = []; // {word, count}, sorted best-first, at most 10
  function consider(word, count) {
    if (best.length === 10) {
      const tail = best[9];
      if (count < tail.count || (count === tail.count && word >= tail.word)) {
        return;
      }
    }
    let pos = best.length;
    while (pos > 0) {
      const b = best[pos - 1];
      if (b.count > count || (b.count === count && b.word < word)) break;
      pos--;
    }
    best.splice(pos, 0, { word, count });
    if (best.length > 10) best.length = 10;
  }
  for (let s = 0; s < bestLex.length; s++) {
    const lex = bestLex[s];
    let word = "";
    for (let p = 10; p >= 0; p--) {
      const d = Math.floor(lex / POW27[p]) % 27;
      if (d === 0) break;
      word += String.fromCharCode(96 + d);
    }
    consider(word, bestCnt[s]);
  }
  for (const [word, count] of longCounts) consider(word, count);

  let out = "";
  for (const b of best) out += b.word + " " + b.count + "\n";
  writeFileSync(outDir + "/" + name.replace(/\.in$/, ".out"), out);
}

main();
