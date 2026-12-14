# DSA · From scratch to interview-ready

Goal: understand every core structure deeply, remember it for months, and code any of them
from a blank file with no help.

Language: Python. Pace: 1 hour a day. Horizon: about 12 months.

## The three rules

1. **Build before you use.** Write each data structure yourself before using Python's version.
2. **Retrieve, don't reread.** Re-solve old problems from a blank file. Rereading a solution
   feels like learning, but it isn't.
3. **Space it out.** Come back to every problem after 1, 3, 7, 14, 30 and 60 days. If you fail, reset to 1.

```mermaid
flowchart LR
  A[Learn the idea] --> B[Build it from scratch]
  B --> C[Solve pattern problems]
  C --> D[Re-solve on a schedule]
  D --> E[Unseen problems under a timer]
  D -->|failed| C
```

## Environment: no assistance

- Write the code in nvim, and run it with `python file.py` and `pytest`.
- No completions and no autocomplete. `.vscode/settings.json` turns them off in this folder.
- Think on paper first: the idea, the cases, and the complexity before any code.
- Python docs (`help(heapq)`, `pydoc bisect`) are allowed. Solutions and code generators are not.

## Folder layout

```text
dsa/
  PLAN.md
  due.py                  you write this in phase 0
  build/                  your own data structures + tests
    dynamic_array.py
    test_dynamic_array.py
  problems/
    01-arrays-hashing/
      0001-two-sum.py
    02-two-pointers/
  notes/
    patterns.md           one entry per pattern, in your own words
    mistakes.md           every bug you made more than once
```

## The daily hour

| Minutes | Block | Rule |
|---|---|---|
| 0–20 | Review | Take the first due problem from `due.py`. Blank file, timer on, no notes |
| 20–55 | New | 10 min on paper, then code and test. Stuck at 25 min: one hint only. Read the solution: mark it `assisted` |
| 55–60 | Log | Press Done in the dashboard. Add one line to `notes/patterns.md` |

On days with no review due, spend all 55 minutes on new work.

## Spaced repetition

```text
solve ──► +1d ──► +3d ──► +7d ──► +14d ──► +30d ──► +60d ──► done
            │       │       │        │        │        │
            └───────┴───────┴── fail ┴────────┴────────┴──► back to +1d
```

A review **passes** only if you write a working solution from a blank file, with no help, within
the time limit (easy 15 min, medium 25, hard 40). Anything else counts as a fail.

The dashboard keeps, per problem: status, first done, last review, next review, step, assisted,
LeetCode tick. It exports them to `work/dsa/progress.json`.

## Phase 0 · Toolkit (1 week)

- Big-O by hand: loops, nested loops, recursion trees, amortized cost.
- The Python tools for DSA: `list`, `dict`, `set`, `collections.deque`, `defaultdict`,
  `Counter`, `heapq`, `bisect`, `sorted(key=...)`, `functools.cache`, `sys.setrecursionlimit`.
- The time cost of each: `list.pop(0)` is O(n), `deque.popleft()` is O(1), `x in list` is O(n),
  `x in set` is O(1).
- Set up the folder and `pytest`.
- **Project:** write `due.py` from `notes/due-py-spec.md`. It keeps a small CSV queue, prints the
  problems due today, and moves a problem along the schedule when you pass or fail it. The dashboard
  does the same job for real; this one is practice, your first program written with no help.

Done when: you can say the cost of every common operation on list, dict, set, deque and heapq without looking.

## Phase 1 · Build it yourself (6 weeks)

One structure every 2–3 days. Each one gets a class, `pytest` tests and a complexity table in `notes/`.

| Week | Build |
|---|---|
| 1 | Dynamic array (with resizing), singly and doubly linked list |
| 2 | Stack, queue (ring buffer), deque |
| 3 | Hash map (chaining, then open addressing), hash set |
| 4 | Binary heap (push, pop, heapify), priority queue |
| 5 | Binary search tree (insert, delete, traversals), trie |
| 6 | Union-find (path compression + union by rank), graph (adjacency list), BFS, DFS |

Alongside: insertion, merge, quick (Lomuto + Hoare) and counting sort, plus binary search in all
its forms (exact match, first ≥ x, last ≤ x, search on the answer).

Done when: you can write any of these from a blank file in under 15 minutes and your tests pass.

## Phase 2 · Core patterns (about 5 months)

Work pattern by pattern, in this order. Use the NeetCode 150 list for the problems; it already
contains the Blind 75. Before each pattern, write in `notes/patterns.md`: when to use it, the
skeleton, and the trap.

| # | Pattern | Weeks |
|---|---|---|
| 1 | Arrays & hashing | 1.5 |
| 2 | Two pointers | 1 |
| 3 | Sliding window | 1 |
| 4 | Stack, monotonic stack | 1 |
| 5 | Binary search, including searching on the answer | 1.5 |
| 6 | Linked list | 1 |
| 7 | Trees (DFS and BFS) | 2 |
| 8 | Tries | 0.5 |
| 9 | Heap / priority queue, top-k | 1 |
| 10 | Backtracking | 1.5 |
| 11 | Graphs: BFS, DFS, union-find, topological sort | 2 |
| 12 | Advanced graphs: Dijkstra, MST (Prim, Kruskal), Bellman-Ford | 1.5 |
| 13 | 1-D dynamic programming | 2 |
| 14 | 2-D dynamic programming | 2 |
| 15 | Greedy | 1 |
| 16 | Intervals | 0.5 |
| 17 | Math & bit manipulation | 0.5 |

For each problem:

```text
read → examples by hand → brute force + its cost → better idea → cost
     → code → run your own edge cases → submit → log → schedule review
```

Edge cases to always try: empty input, one element, all the same, negatives, duplicates, already
sorted, the largest input size.

Done when: all 150 problems are solved, and every one of them has passed at least its +14 day review.

## Phase 3 · Depth (about 3 months)

What separates the top candidates:

- Segment tree and Fenwick tree (range queries, point updates)
- Strings: KMP, Z-function, rolling hash, two-pointer palindromes
- DP: on trees, on bitmasks, on intervals, knapsack variants, state machines
- Graphs: Floyd-Warshall, 0-1 BFS, strongly connected components, bridges
- Design problems: LRU cache, LFU cache, a min-stack, an iterator, a rate limiter
- Proving things: why a greedy choice is safe, DP correctness, invariants

Practice: Codeforces Div 2, problems A–C, in virtual contests (about 2 hours each, once a week, in place of daily sessions).

Done when: you can explain why your solution is correct, not only that it passes.

## Phase 4 · Interview mode (ongoing)

- 2 unseen problems in 45 minutes, while talking out loud, once a week.
- Online-assessment style: HackerRank or LeetCode contests under exam conditions.
- Clarify the problem before coding: input sizes, duplicates, negatives, what to return.
- Rotate patterns at random. In an interview you aren't told the pattern, so practise picking it.

Rough targets for "top tier": LeetCode contest rating ~2000+, Codeforces ~1600+. Treat these
as signals, not goals.

## Progress

- [ ] Phase 0: toolkit + `due.py`
- [ ] Phase 1: 12 structures built and tested
- [ ] Phase 2: 150 problems, all past their +14 day review
- [ ] Phase 3: depth topics + 10 virtual contests
- [ ] Phase 4: 10 mock interviews
