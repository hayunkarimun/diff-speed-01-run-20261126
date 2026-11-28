// Patch Runner: a fast drop-in for makefun-diff 1.0.0.
//
// run(input) returns exactly makefun-diff 1.0.0's patch of { old, new }:
// lines are cut after every "\n" (a trailing line with no "\n" is a line too),
// the common prefix is kept, then the common suffix, and between them Myers's
// greedy search runs with make.fun's tie-break (on a tie the deletion wins),
// never stepping past either text's end. The patch header, hunks (3 lines of
// context, runs at most 6 kept lines apart sharing a hunk) and the "%" marker
// for a line with no trailing newline follow the same rule.
//
// Speed comes from choices of my own: a line is never built as a string for
// the search — its identity is one integer (its split part's interned id,
// shifted, plus its newline flag), so every later comparison is one integer
// compare; the search keeps only one integer per diagonal per depth (no path
// objects, no allocation per cell) in a snapshot row per depth for the walk
// back; and the patch is rendered by pushing its pieces, never concatenating
// one string per line.
//
// Written from the rule stated in the competition description; no vendor code.

const KEEP = 0;
const DELETE = 1;
const INSERT = 2;

/** How many lines a text has: its "\n" pieces, minus a last empty piece. */
function countLines(text) {
  const parts = text.split('\n');
  return parts[parts.length - 1] === '' ? parts.length - 1 : parts.length;
}

/**
 * The edit script of a into b as runs of [kind, count], kind KEEP/DELETE/INSERT.
 * a and b hold interned line ids. Mirrors the header rule exactly: for d = 0, 1, ...
 * and each diagonal k = x - y from -d to d in steps of 2, the furthest point is
 * reached by a deletion from diagonal k - 1 or an insertion from diagonal k + 1,
 * whichever lies further into a, the deletion on a tie; a move past the end of
 * either text is no candidate; from that point the path follows every run of
 * equal lines as far as it goes; the first path to reach both ends is the script.
 * Rows of furthest x (+1, or -1 for no path) are kept, one per depth, and the
 * script is rebuilt by walking back from the reaching cell with the same rule.
 */
function myersRuns(a, b) {
  const N = a.length;
  const M = b.length;
  const n1 = N - 1;
  const m1 = M - 1;
  const rows = [];

  // Depth 0: the snake from (-1, -1) along diagonal 0.
  let x = -1;
  while (x < n1 && x < m1 && a[x + 1] === b[x + 1]) x++;
  const row0 = new Int32Array(1);
  row0[0] = x + 1;
  rows.push(row0);
  if (x >= n1 && x >= m1) {
    return x + 1 > 0 ? [[KEEP, x + 1]] : [];
  }

  let depth = 0;
  let endK = 0;
  let endX = -1;
  outer: for (let d = 1; d <= N + M; d++) {
    const prev = rows[d - 1];
    const row = new Int32Array(d + 1);
    row.fill(-1);
    for (let j = 0; j <= d; j++) {
      const k = (j << 1) - d;
      // Deletion candidate from diagonal k - 1 (prev[j - 1]); insertion
      // candidate from diagonal k + 1 (prev[j]). Values hold x + 1, so
      // byDeletion is that value and byInsertion is x itself.
      const vDel = j > 0 ? prev[j - 1] : -1;
      const vIns = j < d ? prev[j] : -1;
      let byDel = -2;
      let byIns = -2;
      if (vDel >= 0 && vDel < N) byDel = vDel;
      if (vIns >= 0) {
        const xIns = vIns - 1;
        if (xIns - k < M) byIns = xIns;
      }
      if (byDel === -2 && byIns === -2) continue;
      let xx = byDel >= byIns ? byDel : byIns;
      let yy = xx - k;
      while (xx < n1 && yy < m1 && a[xx + 1] === b[yy + 1]) {
        xx++;
        yy++;
      }
      row[j] = xx + 1;
      if (xx >= n1 && yy >= m1) {
        depth = d;
        endK = k;
        endX = xx;
        rows.push(row);
        break outer;
      }
    }
    rows.push(row);
  }

  // Walk back from (depth, endK, endX), undoing one edit per depth and the
  // snake that followed it, collecting runs in reverse order.
  const rev = [];
  x = endX;
  let k = endK;
  for (let d = depth; d >= 1; d--) {
    const prev = rows[d - 1];
    const j = (k + d) >> 1;
    const vDel = j > 0 ? prev[j - 1] : -1;
    const vIns = j < d ? prev[j] : -1;
    let byDel = -2;
    let byIns = -2;
    if (vDel >= 0 && vDel < N) byDel = vDel;
    if (vIns >= 0) {
      const xIns = vIns - 1;
      if (xIns - k < M) byIns = xIns;
    }
    let xPre;
    let del;
    if (byDel >= byIns) {
      xPre = byDel;
      del = true;
    } else {
      xPre = byIns;
      del = false;
    }
    const snake = x - xPre;
    if (snake > 0) rev.push([KEEP, snake]);
    rev.push([del ? DELETE : INSERT, 1]);
    if (del) {
      x = xPre - 1;
      k = k - 1;
    } else {
      x = xPre;
      k = k + 1;
    }
  }
  if (x + 1 > 0) rev.push([KEEP, x + 1]);

  // Reverse, merging runs of one kind that touch.
  const runs = [];
  for (let i = rev.length - 1; i >= 0; i--) {
    const r = rev[i];
    const last = runs[runs.length - 1];
    if (last !== undefined && last[0] === r[0]) last[1] += r[1];
    else runs.push([r[0], r[1]]);
  }
  return runs;
}

/** makefun-diff 1.0.0's answer for one case's input. */
export function run(input) {
  if (input === null || typeof input !== 'object' || typeof input.old !== 'string' || typeof input.new !== 'string') {
    throw new TypeError('makefun-diff: the input is { old, new }, two strings');
  }
  const oldText = input.old;
  const newText = input.new;
  // Identical texts are the first line alone.
  if (oldText === newText) {
    const n = countLines(oldText);
    return `makefun-diff/1 old=${n} new=${n} hunks=0 deleted=0 inserted=0\n`;
  }

  // Split once per text. Line i is parts[i] plus "\n", except the last line
  // of a text with no trailing newline, which is parts[i] bare. A line's id
  // is its part's interned id shifted by one bit, plus its newline flag, so
  // two lines share an id exactly when they are the same code units.
  const aParts = oldText.split('\n');
  const bParts = newText.split('\n');
  const n = aParts[aParts.length - 1] === '' ? aParts.length - 1 : aParts.length;
  const m = bParts[bParts.length - 1] === '' ? bParts.length - 1 : bParts.length;
  const aBare = n > 0 && aParts[n - 1] !== undefined && aParts.length === n;
  const bBare = m > 0 && bParts.length === m;
  const ids = new Map();
  const a = new Int32Array(n);
  const b = new Int32Array(m);
  let nextId = 0;
  for (let i = 0; i < n; i++) {
    const s = aParts[i];
    let id = ids.get(s);
    if (id === undefined) {
      id = nextId++;
      ids.set(s, id);
    }
    a[i] = (id << 1) | (i < n - 1 || !aBare ? 1 : 0);
  }
  for (let i = 0; i < m; i++) {
    const s = bParts[i];
    let id = ids.get(s);
    if (id === undefined) {
      id = nextId++;
      ids.set(s, id);
    }
    b[i] = (id << 1) | (i < m - 1 || !bBare ? 1 : 0);
  }

  // The common prefix, then the common suffix of what is left.
  let prefix = 0;
  while (prefix < n && prefix < m && a[prefix] === b[prefix]) prefix++;
  let suffix = 0;
  while (suffix < n - prefix && suffix < m - prefix && a[n - 1 - suffix] === b[m - 1 - suffix]) suffix++;

  const runs = [];
  if (prefix > 0) runs.push([KEEP, prefix]);
  const mid = myersRuns(a.subarray(prefix, n - suffix), b.subarray(prefix, m - suffix));
  for (let i = 0; i < mid.length; i++) runs.push(mid[i]);
  if (suffix > 0) runs.push([KEEP, suffix]);

  // The change runs: each a stretch of deletions and insertions between two kept lines.
  const changes = [];
  let o = 0;
  let p = 0;
  let deleted = 0;
  let inserted = 0;
  for (let i = 0; i < runs.length; i++) {
    const kind = runs[i][0];
    const count = runs[i][1];
    if (kind === KEEP) {
      o += count;
      p += count;
      continue;
    }
    let c = changes[changes.length - 1];
    if (c === undefined || c.o + c.dels !== o || c.p + c.ins !== p) {
      c = { o, p, dels: 0, ins: 0 };
      changes.push(c);
    }
    if (kind === DELETE) {
      c.dels += count;
      o += count;
      deleted += count;
    } else {
      c.ins += count;
      p += count;
      inserted += count;
    }
  }

  // The hunks: change runs at most 6 kept lines apart share one.
  const hunks = [];
  for (let i = 0; i < changes.length; i++) {
    const c = changes[i];
    const h = hunks[hunks.length - 1];
    const prev = h !== undefined ? h[h.length - 1] : undefined;
    if (prev !== undefined && c.o - (prev.o + prev.dels) <= 6) h.push(c);
    else hunks.push([c]);
  }

  // Render by pushing pieces: "=" / "-" / "+" then the line's part, then its
  // newline — or "\n%\n" when the line ends its text with no newline. Only
  // the last line of a text can be bare, so the flag is one comparison.
  const out = [`makefun-diff/1 old=${n} new=${m} hunks=${hunks.length} deleted=${deleted} inserted=${inserted}\n`];
  for (let hi = 0; hi < hunks.length; hi++) {
    const h = hunks[hi];
    const first = h[0];
    const last = h[h.length - 1];
    const oldStart = Math.max(0, first.o - 3);
    const newStart = first.p - (first.o - oldStart);
    const after = Math.min(3, n - (last.o + last.dels));
    const oldEnd = last.o + last.dels + after;
    const newEnd = last.p + last.ins + after;
    out.push(`@ ${oldStart + 1} ${oldEnd - oldStart} ${newStart + 1} ${newEnd - newStart}\n`);
    let at = oldStart;
    for (let ci = 0; ci < h.length; ci++) {
      const c = h[ci];
      for (; at < c.o; at++) {
        out.push('=', aParts[at], at < n - 1 || !aBare ? '\n' : '\n%\n');
      }
      for (let i = 0; i < c.dels; i++) {
        const idx = c.o + i;
        out.push('-', aParts[idx], idx < n - 1 || !aBare ? '\n' : '\n%\n');
      }
      for (let i = 0; i < c.ins; i++) {
        const idx = c.p + i;
        out.push('+', bParts[idx], idx < m - 1 || !bBare ? '\n' : '\n%\n');
      }
      at = c.o + c.dels;
    }
    for (; at < oldEnd; at++) {
      out.push('=', aParts[at], at < n - 1 || !aBare ? '\n' : '\n%\n');
    }
  }
  return out.join('');
}
