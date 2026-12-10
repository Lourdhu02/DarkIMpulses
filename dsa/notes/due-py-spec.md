# due.py · requirements

This is the spec for `dsa/due.py`, the Phase 0 project. It says what the program must do, not
how. Write the code and the tests yourself, from a blank file.

## 1. Purpose

`due.py` manages `review.csv`, the spaced-repetition queue. It shows which problems are due
today, adds newly solved problems, and moves a problem along the schedule when a review passes
or fails.

## 2. Constraints

- Python 3.14, standard library only.
- Allowed modules: `csv`, `datetime`, `argparse`, `pathlib`, `os`, `tempfile`, `sys`.
  Nothing else is needed. `pytest` is used only in the test file.
- One file: `dsa/due.py`. Tests go in `dsa/test_due.py`.
- Keep the scheduling rules apart from reading and writing the file, so tests can check the
  rules without touching a real CSV.

## 3. The data file

### Location

- By default the program uses `review.csv` in the same folder as `due.py`, wherever the
  command is run from.
- A global option `--csv PATH` uses another file. Tests use this with a temporary file.

### Columns

The header already exists and must be kept exactly, in this order:

```text
id,name,pattern,difficulty,first_solved,last_review,next_review,step,assisted
```

| Column | Meaning | Allowed values |
|---|---|---|
| `id` | problem number (LeetCode id) | positive integer, unique |
| `name` | short slug | non-empty text, for example `two-sum` |
| `pattern` | pattern slug | one of the 17 slugs below |
| `difficulty` | | `easy`, `medium`, `hard` (stored lowercase) |
| `first_solved` | date first added | `YYYY-MM-DD` |
| `last_review` | date of the last add, pass or fail | `YYYY-MM-DD` |
| `next_review` | date the next review is due | `YYYY-MM-DD`, empty when `step` is `done` |
| `step` | position on the schedule | `1` to `6`, or `done` |
| `assisted` | was the first solve assisted | `yes` or `no` |

Pattern slugs (the problem folder names without the number):

```text
arrays-hashing  two-pointers  sliding-window  stack  binary-search  linked-list
trees  tries  heap  backtracking  graphs  advanced-graphs  dp-1d  dp-2d  greedy
intervals  math-bits
```

### Dates

- All dates are ISO format `YYYY-MM-DD`, for example `2026-12-11`.
- "Today" is the local date of the machine.
- A global option `--today YYYY-MM-DD` replaces today's date. Tests use it so results do not
  depend on the day they run. An invalid value is a usage error.

### Schedule

| Step | Days until the next review |
|---|---|
| 1 | 1 |
| 2 | 3 |
| 3 | 7 |
| 4 | 14 |
| 5 | 30 |
| 6 | 60 |
| done | no more reviews |

The step says which interval is currently running. A problem at step `k` has
`next_review = last_review + interval(k)`.

## 4. Commands

Global options (`--csv`, `--today`) come before the command:
`python due.py --today 2026-12-20 pass 1`.

### 4.1 `python due.py`

With no command, list the problems due today.

- Due means: `step` is not `done`, and `next_review` is today or earlier.
- Order: oldest `next_review` first; equal dates by `id` ascending.
- Time limit by difficulty: easy 15 min, medium 25 min, hard 40 min.
- First line: `Due 2026-12-10: 3 problems` (use `1 problem` for one).
- Then one line per problem, with these fields in this order:

```text
1  two-sum  arrays-hashing  easy  15 min  step 2  due 2026-12-08  (2 days overdue)
```

- The `(N days overdue)` part appears only when `next_review` is before today. Use `1 day`
  for one day.
- Aligning the columns with padding is allowed; the field order and text are not optional.
- If nothing is due, print exactly `Nothing due today.` and, on a second line, the date of the
  next upcoming review: `Next review: 2026-12-14`. If no problem has a future review, print
  only the first line.
- Exit code 0. The file is not modified.

### 4.2 `python due.py add <id> <name> <pattern> <difficulty> [--assisted]`

Add a newly solved problem.

- `difficulty` is accepted in any case (`Easy`, `HARD`) and stored lowercase.
- The new row gets: `first_solved` = today, `last_review` = today, `step` = 1,
  `next_review` = today + 1 day, `assisted` = `yes` if `--assisted` is given, else `no`.
- The row is appended after the existing rows. Existing rows are not reordered or changed.
- On success print: `added 1 two-sum (easy), next review 2026-12-11`. Exit code 0.

### 4.3 `python due.py pass <id>`

Record a passed review.

- At step 1 to 5: `step` goes up by one, `last_review` = today,
  `next_review` = today + the interval of the new step.
  Print: `passed 1 two-sum: step 3, next review 2026-12-17`.
- At step 6: `step` becomes `done`, `last_review` = today, `next_review` becomes empty.
  Print: `passed 1 two-sum: done`.
- The next date counts from today, not from the old `next_review`. Reviewing late does not
  shorten the next interval.
- Passing a problem that is not due yet is allowed. Print the warning
  `warning: 1 two-sum was not due until 2026-12-20` to stderr first, then proceed as normal.
- `assisted` never changes.

### 4.4 `python due.py fail <id>`

Record a failed review.

- `step` becomes 1, `last_review` = today, `next_review` = today + 1 day (tomorrow).
- Works for any row, including one at `done`.
- Print: `failed 1 two-sum: back to step 1, next review 2026-12-11`. Exit code 0.

### 4.5 `python due.py stats`

Print counts. The file is not modified.

```text
Total: 12  (due today: 3, assisted: 4, done: 1)

By pattern
  arrays-hashing  7
  two-pointers    5

By step
  1     4
  2     3
  3     2
  4     1
  5     1
  6     0
  done  1
```

- Patterns appear in the order of the slug list in section 3, and only those with at least one
  problem.
- All steps `1` to `6` and `done` always appear, including zeros.
- An empty file (header only) prints `Total: 0  (due today: 0, assisted: 0, done: 0)`
  and both sections with no pattern lines and all step counts at 0.

## 5. Errors

All errors go to stderr, start with `error: `, and exit with code 1. The file is never
modified when a command fails. Usage mistakes (missing argument, unknown command, bad
`--today`) are left to argparse, which exits with code 2.

| Situation | Message |
|---|---|
| `id` not a positive integer | `error: id must be a positive integer, got 'abc'` |
| `pass` / `fail` with an unknown id | `error: no problem with id 42` |
| `add` with an id that exists | `error: id 1 already exists (two-sum)` |
| bad difficulty | `error: difficulty must be easy, medium or hard, got 'extreme'` |
| unknown pattern | `error: unknown pattern 'hashing'; see the slug list in notes/due-py-spec.md` |
| `pass` on a row at `done` | `error: 1 two-sum is already done` |
| CSV file missing | `error: file not found: <path>` |
| header differs from the expected one | `error: <path>: unexpected header` |
| a row with a bad value (wrong date, step, difficulty, duplicate id) | `error: <path> line 5: <what is wrong>` |

Line numbers count the header as line 1.

## 6. Writing the file safely

A crash or a full disk in the middle of a write must never leave a half-written
`review.csv`.

- Write the whole new content to a temporary file in the same folder as `review.csv`.
- Then replace `review.csv` with it in one step, so the file is either fully old or fully new.
- If anything fails before the replace, remove the temporary file and leave `review.csv`
  untouched.
- Write with UTF-8, keep the header, keep column order, and do not add blank lines between
  rows (this matters on Windows).
- Read-only commands (list, `stats`) never write.

## 7. Acceptance tests

Turn each line into a pytest test. Every test uses a fresh temporary CSV (`tmp_path`) and a
fixed `--today`, never the real `review.csv` and never the real date.

### Listing

1. With only the header, listing prints `Nothing due today.` and exits 0.
2. A problem whose `next_review` is today is listed.
3. A problem whose `next_review` is tomorrow is not listed.
4. A problem whose `next_review` was 3 days ago is listed with `(3 days overdue)`.
5. A problem at step `done` is never listed.
6. Three due problems are listed oldest `next_review` first; two with the same date are
   ordered by id.
7. Time limits shown are 15, 25 and 40 min for easy, medium and hard.
8. Listing does not change the file (compare bytes before and after).
9. When nothing is due but a review is upcoming, the second line names the earliest upcoming date.

### Add

10. `add 1 two-sum arrays-hashing easy` on 2026-12-10 creates a row with first_solved and
    last_review 2026-12-10, next_review 2026-12-11, step 1, assisted `no`.
11. `--assisted` stores `yes`.
12. `Medium` is stored as `medium`.
13. Adding an existing id fails with the duplicate message, exit 1, file unchanged.
14. Difficulty `extreme` fails with the difficulty message, exit 1, file unchanged.
15. An unknown pattern fails with the pattern message, exit 1, file unchanged.
16. Id `abc`, `0` or `-3` fails with the id message.
17. Adding keeps all existing rows in their order and the header unchanged.

### Pass

18. Passing a step-1 problem on 2026-12-11 sets step 2 and next_review 2026-12-14.
19. Walking one problem through every pass gives intervals 1, 3, 7, 14, 30, 60 days in order,
    then `done` with an empty next_review.
20. Passing a problem 5 days late schedules from the pass date, not the old due date.
21. Passing a problem before it is due prints the warning to stderr and still advances it.
22. Passing a `done` problem fails with the done message, exit 1, file unchanged.
23. Passing an unknown id fails with the unknown id message, exit 1, file unchanged.
24. Pass changes only the target row; other rows stay byte for byte the same.

### Fail

25. Failing a step-4 problem on 2026-12-20 sets step 1, last_review 2026-12-20,
    next_review 2026-12-21.
26. Failing a `done` problem brings it back to step 1 with next_review tomorrow.
27. Failing an unknown id fails with the unknown id message, exit 1.
28. `assisted` is unchanged by pass and fail.

### Stats

29. Counts per pattern match the rows and appear in slug-list order.
30. All steps 1 to 6 and `done` appear, with zero counts included.
31. Total, due today, assisted and done counts are correct for a mixed file.
32. With only the header, stats prints all zeros and exits 0.

### File handling

33. A missing CSV file fails with the not-found message, exit 1.
34. A CSV with a different header fails with the header message, exit 1.
35. A row with the date `2026-13-01` fails with a message naming its line number.
36. After a write, no temporary files are left in the folder.
37. If the write step raises (simulate it with `monkeypatch`), `review.csv` is unchanged and no
    temporary file is left.
38. The file written on any OS has no blank lines between rows, and reading it back gives the
    same rows that were written.
39. Without `--csv`, the program uses the `review.csv` next to `due.py` even when run from
    another folder. Copy `due.py` and a test CSV into `tmp_path`, then run that copy with a
    different working directory.

## 8. Done when

- All 39 tests pass with `pytest`.
- You wrote `due.py` and `test_due.py` without looking anything up beyond `help()` and
  `pydoc` for the allowed modules.
- You use it every day for the review block.
