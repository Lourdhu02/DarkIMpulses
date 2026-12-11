# Quiz banks

One JSON file per topic: `quiz/banks/<track>/<NN>-<slug>.json`.
Tracks: `python` `postgresql` `bash` `git` `dsa` `networking` `system-design` `ai`.

A topic counts as done only when its quiz is passed. Passing a quiz without studying the topic
is allowed: that is the test-out path.

## Bank

```json
{
  "track": "dsa",
  "phase": "Phase 2 · Patterns",
  "order": 3,
  "title": "Sliding window",
  "est_hours": 6,
  "plan_ref": "dsa/PLAN.md",
  "pass_mark": 80,
  "time_limit_min": 25,
  "draw": 10,
  "questions": []
}
```

| Field | Meaning |
|---|---|
| `phase` | Phase name exactly as the track's plan writes it |
| `order` | Position of the topic within the whole track, starting at 1 |
| `est_hours` | Study hours the plan gives this topic |
| `plan_ref` | Repo-relative path of the file that teaches the topic |
| `pass_mark` | Percent needed to pass, 80 unless there is a reason |
| `draw` | Questions drawn at random per attempt |

At least 12 questions per bank, so two attempts differ.

## Question types

Every question has `id` (unique across all banks, e.g. `dsa-sw-07`), `type`, `prompt` (markdown),
`difficulty` (1 recall, 2 apply, 3 reason) and `explain` (shown after the quiz: why the answer is right).

```json
{"id": "dsa-sw-01", "type": "mcq", "difficulty": 2,
 "prompt": "…", "options": ["…", "…", "…", "…"], "answer": 1, "explain": "…"}

{"id": "dsa-sw-02", "type": "short", "difficulty": 1,
 "prompt": "…", "match": "exact", "accept": ["O(n)", "o(n)"], "explain": "…"}

{"id": "dsa-sw-03", "type": "short", "difficulty": 2,
 "prompt": "…", "match": "number", "accept": [42], "tol": 0.01, "explain": "…"}

{"id": "dsa-sw-04", "type": "code", "difficulty": 3,
 "prompt": "Write `longest(s)` …",
 "starter": "def longest(s):\n    pass\n",
 "solution": "def longest(s):\n    …\n",
 "setup": "",
 "tests": [{"expr": "longest('abcabcbb')", "expected": 3}],
 "time_limit_s": 5, "explain": "…"}

{"id": "dsa-sw-05", "type": "explain", "difficulty": 3,
 "prompt": "…", "model_answer": "…", "rubric": ["point 1", "point 2", "point 3"], "explain": "…"}
```

| Type | Grading |
|---|---|
| `mcq` | `answer` is the 0-based index of the one correct option. 3–5 options. Options are shuffled per attempt |
| `short` | `exact`: case-insensitive, whitespace collapsed. `regex`: full match, case-insensitive. `number`: within `tol` (default 0) |
| `code` | Python only. Each test's `expr` is evaluated after the submission runs and compared with `expected` (JSON; tuples and lists are equal; sets compare as sorted lists; `tol` on a test allows float error). At least 4 tests, including edge cases. `setup` runs before the submission |
| `explain` | Written answer. After submitting, the learner ticks which `rubric` points (3–6) their answer covered; score is the fraction ticked |

Code runs with the standard library only, no network, in an empty directory, under `time_limit_s`.

## Writing rules

- Test understanding, not trivia. Prefer "what happens when…", "which is wrong and why", "predict the output", "find the bug".
- One unambiguous answer. No "all of the above", no "none of the above", no trick wording.
- Distractors are the mistakes a real learner makes.
- Mix per bank: roughly half `mcq`, the rest `short`, `code` and `explain`. At least one `explain`. Use `code` wherever the topic is about writing code; a topic with no code (for example pure concepts) can have none.
- Mix difficulty: about 30% level 1, 50% level 2, 20% level 3.
- Every fact must be correct for the versions in the plans. If unsure, check the official docs or leave the question out.
- `short` answers must be forgiving of formatting: list every reasonable spelling, or use a regex.
- `prompt` may hold fenced code blocks. Keep prompts short enough to read in 30 seconds.
- Never refer to how the question was written or to any tool.

## Validate

```bash
python quiz/validate.py quiz/banks/dsa
```

The validator checks the schema, runs every `solution` against its tests, and fails a `code`
question whose `starter` already passes. A bank is finished only when it prints `ok`.
