# DSA

Data structures and algorithms in Python, from blank files: build each structure, then solve the
NeetCode 150 pattern by pattern, then keep it all fresh with spaced reviews.

The schedule, the rules and the daily hour are in [PLAN.md](PLAN.md). This file is the map.

## Map

| Path | What it is | When you use it |
|---|---|---|
| [PLAN.md](PLAN.md) | Phases 0 to 4, the daily hour, the review schedule, progress | Start of every week |
| [build/SPECS.md](build/SPECS.md) | Interfaces and rules for the phase 1 structures | Phase 1, before each build |
| `build/` | Your structures and their `pytest` tests | Phase 1 |
| [notes/python-toolkit.md](notes/python-toolkit.md) | Big-O by hand and the cost of Python's built-ins | Phase 0 |
| [notes/due-py-spec.md](notes/due-py-spec.md) | Requirements for `due.py`, your review scheduler | Phase 0 |
| [notes/patterns.md](notes/patterns.md) | Signals, skeleton and trap for each pattern, in your own words | Before and during each pattern |
| [notes/mistakes.md](notes/mistakes.md) | Every bug you made more than once | After every session that had one |
| [problems/INDEX.md](problems/INDEX.md) | The 150 problems grouped into 17 pattern folders | Phase 2 |
| `problems/NN-pattern/` | One solution file per problem | Phase 2 |
| [review.csv](review.csv) | The spaced-repetition queue, read and updated by `due.py` | Every session |
| `../quiz/banks/dsa/` | One quiz per toolkit topic, structure group and pattern | When a topic is finished |

## How the pieces fit

```mermaid
flowchart LR
  T[Toolkit + due.py] --> B[Build the structures]
  B --> N[patterns.md entry]
  N --> P[Solve the pattern's problems]
  P --> R[review.csv]
  R -->|due| P
  P --> Q[Pattern quiz]
  Q -->|pass| D[Pattern done]
  Q -->|fail| N
```

1. Phase 0: read the toolkit notes and write `due.py` from its spec. It drives everything after.
2. Phase 1: build each structure from `build/SPECS.md`, tests first. Using Python's version of a
   structure is allowed only after you have built your own.
3. Phase 2: before a pattern, fill its entry in `notes/patterns.md` from memory. Solve its
   problems in `problems/`, log each one in `review.csv`, and add repeated bugs to
   `notes/mistakes.md`.
4. Every session starts with whatever `due.py` says is due. A review passes only from a blank file,
   unassisted, inside the time limit.

## When a pattern is done

A pattern counts as done only when its quiz in `quiz/banks/dsa/` is passed. Solving its problems
is not enough on its own, and reading about it never is.

If you already know a pattern, take its quiz first. Passing it is the test-out path; failing it
shows exactly what to study.

| Quiz | Covers |
|---|---|
| 01–02 | Phase 0: Python toolkit, complexity |
| 03–09 | Phase 1: the structures you build, sorting and binary search |
| 10–26 | Phase 2: the 17 patterns, in the order of `problems/INDEX.md` |
