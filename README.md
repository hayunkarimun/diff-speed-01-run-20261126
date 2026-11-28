# Patch Runner

[![make.fun](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126)
[![rank](https://make.fun/badge/diff-speed-01-run-20261126/hayunkarimun/diff-speed-01-run-20261126/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126)
[![reward](https://make.fun/badge/diff-speed-01-run-20261126/hayunkarimun/diff-speed-01-run-20261126/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126)

A faster drop-in for makefun-diff 1.0.0, entered in
[Diff two texts faster, 27 November 2026](https://make.fun/bounty/diff-speed-01-run-20261126)
(`diff-speed-01-run-20261126`).

`solve.js` exports `run(input)`, returning exactly makefun-diff 1.0.0's patch
of `{ old, new }` as one JSON string: lines cut after every `\n`, the common
prefix kept, then the common suffix, and between them Myers's greedy search
with make.fun's tie-break (on a tie the deletion wins). It is my own
implementation: lines are interned once to small integers, the search keeps
only one integer per diagonal per depth in a snapshot row, and the edit script
is rebuilt by walking back from the reaching cell with the same rule —
no path objects and no allocation per cell.

`main.ts` is the driver the harness runs: it reads every case from
`/input/cases.json`, answers each one alone with `run`, and writes
`/output/answers.json`.

On the kit's practice set the answers are byte-identical to makefun-diff
1.0.0 on all 4 cases, at a median of 654 ms of CPU for the set against the
house baseline's 2062 ms (about 3.15x faster, measured locally with
`process.cpuUsage()`).
