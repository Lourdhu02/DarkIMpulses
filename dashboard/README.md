# Learning dashboard

A local study tracker and proctored quiz app for this repo. Python standard library on the server,
a Next.js app in `dashboard/web` for the browser, exported to static files that the Python server
serves. Nothing is fetched from the internet at run time.

## Run

Build the UI once, and again after changing anything in `dashboard/web`:

```bash
cd dashboard/web
npm install
npm run build
```

Then from the repo root:

```bash
python dashboard/app.py
```

Open http://127.0.0.1:8765. The server binds to 127.0.0.1 only. Stop it with Ctrl+C.

| Option | Effect |
|---|---|
| `--port 9000` or `DASH_PORT=9000` | Use another port |
| `QUIZ_DEMO=1` | Also load bank folders whose name starts with `_` (the sample bank) |
| `DASH_DATA_DIR=<dir>` | Keep sessions, settings and attempts in another folder (attempts go to `<dir>/results`) |
| `QUIZ_BANKS_DIR`, `QUIZ_RESULTS_DIR`, `ADOPTXP_ROOT` | Override the bank folder, the attempts folder or the repo root |
| `DASH_VERBOSE=1` | Log every request |
| `DASH_UI_DIR=<dir>` | Serve the UI from another folder (default `dashboard/web/out`) |
| `DASH_DEV_ORIGIN=<origin>` | Also accept API writes from this origin, for the dev server |

Tests:

```bash
python -m unittest discover dashboard/tests
```

## Working on the UI

Run the API and the Next.js dev server side by side:

```bash
DASH_DEV_ORIGIN=http://localhost:3000 python dashboard/app.py
cd dashboard/web && npm run dev
```

Open http://localhost:3000. The dev server forwards `/api/*` to `DASH_API` (default
`http://127.0.0.1:8765`). Before committing, run `npx tsc --noEmit`, `npm run lint` and `npm run build`.

Stack: Next.js (App Router, static export), React, Tailwind CSS, shadcn/ui on Radix, Recharts,
TanStack Query, cmdk, react-markdown. Type is Inter and JetBrains Mono. The design is Swiss and
monochrome: white page, black and greys only, square corners, no shadows. Status uses glyphs
(■ passed, × failed, ◩ re-check, ◧ in progress, □ not started) instead of colour.

| Path | Holds |
|---|---|
| `web/src/app/` | One folder per page |
| `web/src/components/` | Views per page, the shell, charts, shared Swiss parts and `ui/` (shadcn) |
| `web/src/lib/` | API client, query hooks, types and formatters |

Routes that need an id use the query string (`/track/?name=`, `/quiz/?topic=`, `/result/?id=`) so the
whole app exports as static files.

## Pages

Press Ctrl+K anywhere (except during a quiz) to jump to a page, start or stop the timer, or open any track or quiz.

- **Today**: study timer, minutes against the daily target, streak, due reviews, quizzes due for a re-check, next topic per track, problems solved, a 26-week heatmap and a 14-day chart against the target.
- **Tracks**: mastery and hours per track; each track lists its phases and topics with status, best score, attempts, time and a quiz button, plus the problems solved in that track.
- **Analytics**: year heatmap, hours per track per week, score trend, skill radar, accuracy by difficulty and by type, weakest topics, pace projection, violations.
- **History**: sessions (add, edit, delete) and every quiz attempt with its review.
- **Health**: banks found per track and every bank warning.
- **Settings**: daily targets, cooldown, re-check intervals.

## Data files

| File | Holds |
|---|---|
| `quiz/banks/<track>/*.json` | Quiz banks, one per topic (read only) |
| `dashboard/data/sessions.jsonl` | One study session per line |
| `dashboard/data/settings.json` | Targets (60 min weekdays, 120 min weekends by default), cooldown, re-check days |
| `dashboard/data/timer.json` | The running timer, so it survives a reload or a restart |
| `dashboard/data/active_attempts.json` | Quiz attempts in progress, with their drawn questions |
| `dashboard/data/reviews/<id>.json` | Per-question review of each finished attempt |
| `quiz/results/attempts.jsonl` | One finished attempt per line |

Due reviews are read from whichever of these exist: `dsa/review.csv`, `system-design/review.csv`,
`postgresql/review.csv`, `bash/review.csv` (column `next_review`) and `ai/rebuild.csv`,
`python/rebuild.csv` (column `next_rebuild`). A row is due when its date is today or earlier. Every row with a `first_*` date (first_solved, first_done, first_built) also counts as solved and is listed under Problems solved.

All files are UTF-8. A day counts towards the streak once it has a minute of study or a finished quiz.

## Quiz rules

- The rules screen comes first. Start is a click, which enters fullscreen and then asks the server for an attempt.
- The server draws `draw` questions at random and shuffles multiple-choice options. The browser never receives answers, accepted values, solutions, tests, rubrics or explanations.
- One question per screen, a question palette and a countdown. The deadline is kept by the server; answers that arrive after it (plus a few seconds of grace) count as a timeout.
- The attempt ends at once as a violation, which counts as a fail, on: leaving fullscreen, the tab being hidden, the window losing focus, copy, cut or paste, the context menu, Print Screen, F12, Ctrl+Shift+I/J/C, Ctrl+U, a resize out of fullscreen, a reload, or opening the app in a second tab.
- Code answers use a plain monospace editor (Tab inserts 4 spaces, Enter keeps the indent, no spellcheck or completion). Tests run only on the server, after submit.
- Written answers: after submit the model answer and rubric appear, and you tick the points you covered. The score for that question is the fraction ticked. Unmarked answers score zero after 30 minutes.
- A fail, timeout, violation or abandoned attempt locks the topic for 24 hours (server-enforced).
- A pass comes back for a re-check 30 days later, then 90 days after each further pass.
- An attempt that is never submitted is recorded as abandoned shortly after its deadline.
- These checks cannot see a phone, a second computer or a book. The result only means something if you answer unaided.

## Adding a bank

1. Write `quiz/banks/<track>/<NN>-<slug>.json` following `quiz/SCHEMA.md`.
2. Check it: `python quiz/validate.py quiz/banks/<track>`.
3. Reload the page. Banks are re-read whenever a file changes; problems show on the Health page instead of stopping the app.
