# darkIMpulses

A local study tracker, work list, focus timer and proctored quiz app for this repo. Python standard library and
SQLite on the server, a Next.js app in `dashboard/web` for the browser, exported to static files
that the Python server serves. Nothing is fetched from the internet at run time.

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

Open http://127.0.0.1:8765. The first visit asks you to set a password; after that every page needs
a sign-in. The server binds to 127.0.0.1 only. Stop it with Ctrl+C.

| Option | Effect |
|---|---|
| `--port 9000` or `DASH_PORT=9000` | Use another port |
| `--dev` | Also start the Next.js dev server on port 3000 (`--ui-port` to change it) with live reload, and allow its origin |
| `set-password` | Set or change the password from a prompt (`python dashboard/app.py set-password --name Raju`) |
| `QUIZ_DEMO=1` | Also load bank folders whose name starts with `_` (the sample bank) |
| `DASH_DATA_DIR=<dir>` | Keep the database and resumes in another folder |
| `DASH_WORK_DIR=<dir>` | Read `<track>/items.json` from another folder (default `work/`) |
| `DASH_EDITOR=code` | Program to open an item's file with when you press Start (`code`, `nvim`, ...) |
| `QUIZ_BANKS_DIR`, `ADOPTXP_ROOT` | Override the bank folder or the repo root |
| `DASH_VERBOSE=1` | Log every request |
| `DASH_UI_DIR=<dir>` | Serve the UI from another folder (default `dashboard/web/out`) |
| `DASH_DEV_ORIGIN=<origin>` | Also accept API writes from this origin, for a dev server you start yourself |

Tests:

```bash
python -m unittest discover dashboard/tests
```

## Work list

Every problem, drill, build, case, lab and topic of a track lives in `work/<track>/items.json`:
id, order, phase, type, title, difficulty, time box, links, the question (markdown), a folded hint and
check, the file the work should produce and its starting template, the quiz for that phase, tags.
The plan files in each track stay as reading material; the app reads the JSON.

Progress is one row per item in the database and is exported to `work/<track>/progress.json` on
every change, so git history shows the work. On an empty database that file is imported back.

- **Up next** on Today picks one item per track: a review that is due first, then whatever is in
  progress, then the first item not started.
- **Start** creates the file from its template, starts the study timer and marks the item in progress.
- **Done** asks whether it was assisted and sets the first review for the next day. Later Dones are
  reviews: a pass moves to 3, 7, 14, 30 and 60 days, a fail goes back to 1. After the 60-day review
  the item is retired.
- **Skip** parks an item; **Reset** puts it back to not started. A LeetCode tick records a submission there.

## Focus timer

A block is 25 minutes by default (Settings, Focus). Start it from the rail, from Today or from a work item;
a block started from an item adds its minutes to that item on Done. When the plan runs out the clock keeps
counting; Stop records the real minutes and an outcome: completed, overtime, or abandoned (stopped short, or
paused longer than the cap). Pause is allowed up to the cap; paused time is not counted. Stop asks for one
line of reflection and lets you plan tomorrow's first item with a time. After a block the app offers a short
break, or a long one after every fourth block. Breaks never count toward the daily target. Space starts or
pauses, Esc stops. The server keeps the time, so closing the tab does not lose a block.

## Streak and score

A day is active with a minute of study, a finished quiz or a Done. The streak needs 5 active days in 7
(Settings, Streak); two rest days a week are free. A third miss breaks it; within 48 hours, with today active,
one repair restores it, at most one per 14 days. After a break Today shows longest and current.

Points come from work: difficulty, type, unassisted recall and the review step, plus a small amount for a
passed quiz. Today shows this week, last week, an eight-week trend and the unassisted ratio per track. On
Monday or the first of the month Today asks for the week's minutes contract.

## Rewards

Every point is also XP. The rail, Today, Rewards and Profile all show the same numbers.

| Source | Rule |
|---|---|
| Daily check-in | The first signed-in visit of a day gives 5 points, plus 1 for each earlier day in a row, up to 15 |
| Combo | Each day in a row adds 5% to item, review and quiz points, up to 1.5 times. A missed day resets it |
| Commits | 3 points per commit, first 5 per day. The server reads `git log` of the repo it runs in, your commits only |
| Levels | Level 1 needs 100 XP, each level 50 more than the last. Titles change at 5, 10, 15, 20 and 30 |
| Badges | 32, counted from work, reviews, quizzes, streaks, focus hours, commits and level |
| Shop | Rewards you write yourself with a price. Redeeming spends the balance, never XP or level |

Commit points need the server running, git on the PATH and a `.git` folder at the repo root. The log is read
at most every two minutes and nothing leaves the machine. A refund in the shop puts the points back.

## Login, profile and database

One user, one password, stored as a PBKDF2 hash in `dashboard/data/adoptxp.db`. The session cookie
lasts 30 days; five wrong passwords lock the login for a minute. Everything the app writes is in
that database: sessions, quiz attempts and reviews, work progress, points, settings, the timer, the profile.
`dashboard/data/` is git-ignored because it holds the password hash, your picture and your resumes.

The profile is the hub: picture, name, headline, location, contact chips and level on top, then six totals
(streak, check-ins, items, hours, quizzes, commits). Overview holds badges, progress per track, the check-in
strip, the activity heatmap and recent points. Career holds companies with a status and resumes (pdf, docx,
md or txt). Account holds the display name and password.

## Working on the UI

Run the API and the Next.js dev server side by side:

```bash
DASH_DEV_ORIGIN=http://localhost:3000 python dashboard/app.py
cd dashboard/web && npm run dev
```

Open http://localhost:3000. The dev server forwards `/api/*` to `DASH_API` (default
`http://127.0.0.1:8765`). Before committing, run `npx tsc --noEmit`, `npm run lint` and `npm run build`.

Stack: Next.js (App Router, static export), React, Tailwind CSS, shadcn/ui on Radix, Motion, Embla
Carousel, Recharts, TanStack Query, cmdk, react-markdown. Type is Inter and JetBrains Mono.

The design is a light card layout: off-white page, white cards with a 12 px radius and a soft shadow on
hover. Two accents carry meaning. Ocean `#0b6fb8` is progress, focus and links. Cherry `#c8102e` is streaks,
XP, rewards and anything overdue. Black stays the default button. Colour is never the only signal: a label,
glyph or icon sits beside it. Motion is short (0.2 to 0.5 s) and follows the system reduced-motion setting.

| Path | Holds |
|---|---|
| `web/src/app/` | One folder per page |
| `web/src/components/` | Views per page, the shell, charts, `kit/` (motion parts, carousel), `swiss/` (page parts) and `ui/` (shadcn) |
| `web/src/lib/` | API client, query hooks, types and formatters |

Routes that need an id use the query string (`/track/?name=`, `/quiz/?topic=`, `/result/?id=`) so the
whole app exports as static files.

## Pages

Press Ctrl+K anywhere (except during a quiz) to jump to a page, start or stop the timer, or open any track, work list or quiz.

- **Today**: minutes ring and totals, level and XP, the planned item, up next as a carousel with a floor item, the focus timer, today's loop, streak week, score, the week's contract, due reviews, quiz re-checks, quiz tracks as a carousel, a 26-week heatmap and a 14-day chart.
- **Work**: every track with its counts; per track, every item by phase with status, filters and search; per item, the question, hint, check, links, file, Start, Done, Skip, Reset, LeetCode tick.
- **Quizzes**: mastery and hours per track; each track lists its phases and topics with status, best score, attempts, time and a quiz button.
- **Rewards**: level ring, today's loop, check-in strip, XP by source, commits, closest badges, the shop, the points ledger and every badge.
- **Analytics**: year heatmap, hours per track per week, score trend, skill radar, accuracy by difficulty and by type, weakest topics, pace projection, violations.
- **History**: sessions (add, edit, delete) and every quiz attempt with its review.
- **Health**: banks and work files found per track and every warning.
- **Profile**: identity and level, totals, badges, track progress, check-ins, activity, points; companies and resumes; display name and password.
- **Settings**: daily targets, focus block and breaks, streak days per week, cooldown, re-check intervals.

## Data files

| File | Holds |
|---|---|
| `quiz/banks/<track>/*.json` | Quiz banks, one per topic (read only) |
| `work/<track>/items.json` | The work list of a track (read only) |
| `work/<track>/progress.json` | Progress per item, written by the app, committed by you |
| `dashboard/data/adoptxp.db` | Everything else the app writes (git-ignored) |
| `dashboard/data/resumes/` | Uploaded resumes (git-ignored) |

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
