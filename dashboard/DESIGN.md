# Dashboard design

## Intent

Open the app, see what to do today in every track, do it, mark it done. Never ask "what next".
Every question, drill, case and topic in the repo is listed in the app with a status. The app is
the only tracker; the CSV files it replaces are gone.

## Goals

- One work list across tracks: DSA, Python, PostgreSQL, Git, system design, AI, networking.
- "Up next" per track on Today, chosen by review-due first, then plan order.
- An item page with the question, references, source link, the file it should produce, Start and Done.
- Status per item and per topic: not started, in progress, done, review due.
- Local login with one password. A profile with links, emails, companies and resumes.
- One SQLite database for sessions, attempts, progress, profile and login. Progress is also
  exported to `work/<track>/progress.json` so git history shows the work.
- One command for the API and the UI.

## Non-goals

- Running or judging the user's code. Done is the user's word, with assisted yes or no.
- Reading LeetCode. A tick per problem records a submission there.
- Bash, ai-lab, docker and c++ stay out.
- Multi-user. One account, one machine.

## Anti-goals

- Anything the user has to edit by hand to keep the tracker right.
- Content the app cannot show: a question that lives only in a markdown file is a failure.

## Approaches considered

| | Trade-off |
|---|---|
| **A. `work/<track>/items.json`, one shape for every track** (chosen) | One-time conversion of the seven markdown files; after that every track behaves the same |
| B. Parse the markdown as it is | Seven formats, seven parsers, breaks on a heading edit |
| C. One markdown file per item | About 310 files to manage |

## Content

`work/<track>/items.json`:

```json
{
  "track": "dsa",
  "items": [
    {
      "id": "dsa-0242", "order": 2, "phase": "01 · Arrays & hashing", "type": "problem",
      "title": "Valid Anagram", "difficulty": "easy", "minutes": 15,
      "links": [{"label": "LeetCode", "url": "https://leetcode.com/problems/valid-anagram/"}],
      "body": "markdown shown on the item page",
      "hint": "markdown, folded", "check": "markdown, folded: expected result or model answer",
      "file": "dsa/problems/01-arrays-hashing/0242-valid-anagram.py",
      "template": "class Solution:\n    def isAnagram(self, s: str, t: str) -> bool:\n        pass\n",
      "quiz": "dsa/01-arrays-hashing.json",
      "tags": ["b75", "pattern:arrays-hashing"]
    }
  ]
}
```

Types: `problem`, `drill`, `build`, `case`, `topic`, `lab`. Phases keep the order of the track's
PLAN.md. The markdown files stay as reading material.

## Progress

Table `progress` in SQLite, one row per item: status, first_done, last_review, next_review, step,
assisted, leetcode (0/1), minutes, note. Review steps: 1, 3, 7, 14, 30, 60 days; a fail resets to 1.
Every write exports `work/<track>/progress.json`. On an empty database the export is imported.

## Database

`dashboard/data/adoptxp.db`, SQLite from the standard library. Tables: kv (settings, timer, active
attempts), sessions, attempts, reviews, progress, users, auth_sessions, profile, links, companies,
resumes. `DASH_DATA_DIR` moves the whole database. Existing `sessions.jsonl` and `attempts.jsonl`
are imported once if the tables are empty.

## Login

One user. Password stored as PBKDF2-SHA256 with a random salt; set or changed with
`python dashboard/app.py set-password` (read from the prompt, never an argument). A random
cookie session, HttpOnly, SameSite=Strict, 30 days. Every `/api/*` route except `login` and
`auth` needs it. Five failed logins lock the login for one minute.

## Profile

Name, headline, emails, phone, location, summary; links (label, url); companies (name, role,
status, url, note); resumes (file stored under `dashboard/data/resumes/`, with a label and date).
All editable in the app.

## API

- `POST /api/login`, `POST /api/logout`, `GET /api/auth`
- `GET /api/work` (every track with counts), `GET /api/work/{track}` (items with progress),
  `GET /api/work/item?id=`, `GET /api/next`
- `POST /api/work/start` (creates the file from the template, starts the timer, marks in progress),
  `POST /api/work/done` (status, assisted, next review), `POST /api/work/skip`, `POST /api/work/reset`,
  `POST /api/work/leetcode`
- `GET/PUT /api/profile`, `POST/DELETE /api/profile/links`, `/api/profile/companies`,
  `POST /api/profile/resume` (multipart), `GET /api/profile/resume/{id}`, `DELETE`

## UI

- `/login/`
- Today: "Up next" block above the timer, one card per track with Start.
- `/work/?track=`: every item by phase with status glyphs, counts, the phase quiz.
- `/item/?id=`: the item page.
- `/profile/`
- Nav gains Work and Profile.

## One command

`python dashboard/app.py --dev` starts the API with `DASH_DEV_ORIGIN` set and runs `npm run dev`
in `web/`, and stops both on Ctrl+C. `python dashboard/app.py` serves the built UI.

## Left to the builder

Exact phase names per track, templates per item type, what the item page shows for a `topic`
(reading list, build spec, quiz), and the look of the profile page within the existing design
system.

## Upgrade: identity, timer, profile card, motivation

Decided 14 Dec 2026 after two research passes (habit science; timer and profile patterns). Choices: 25/5 blocks
with overtime allowed, a weekly streak of 5 days in 7 with a 48-hour repair, a computed score with trends and no
badges, a drawn monochrome mark.

### Identity

The app is darkIMpulses. Wordmark in the rail with a square mark: black field, white pulse line. The same SVG is
the favicon (`web/src/app/icon.svg`).

### Timer: focus blocks

States: idle, focus running, focus paused, focus overtime, break. A block starts from the rail, from Today or from
a work item (the block then carries the item and its minutes go to that item on Done). Block length defaults to
`focus_min` (25) and can be set per block. When the plan runs out the block keeps counting; the stop records the
actual minutes with an outcome: completed (within a minute of the plan), overtime, or abandoned (stopped early,
or paused longer than `pause_cap_min`). Pause is allowed; paused time is excluded and recorded. Stop asks for a
one-line reflection. After a non-abandoned block the server suggests a break: `break_min` (5), or
`long_break_min` (15) after every `long_break_every` (4) completed blocks that day. Breaks live only in the timer
state, never in sessions, and never count toward the daily target. Settings: focus_min, break_min,
long_break_min, long_break_every, pause_cap_min, auto_break, sound. The running block is server state keyed by
wall-clock timestamps, so a closed tab or a reload resumes it.

Evidence: fixed 25-minute blocks show no productivity gain over self-chosen breaks (Smits, Wenzel and de Bruin
2025, Behavioral Sciences 15(7):861), so the length is a choice. Overtime and reflection follow what Session and
Forest do; the pause cap follows Forest.

### Profile card

View mode by default: square avatar (uploaded picture, cropped square client-side, 2 MB cap; initials as the
fallback), name, headline, location, contact row (emails, phone, GitHub, LeetCode, LinkedIn, website, extra
links). Below: companies as a status table, resumes as a document list. Each section has one Edit toggle that
turns it into fields; Save and Cancel return to the card. Avatar is stored as `dashboard/data/avatar.<ext>` and
served at `/api/profile/avatar`.

### Motivation layer

Built, with the evidence behind each piece:

- Tomorrow's first item with a time, asked at Stop and at Done, shown first on Today. Implementation intentions,
  Gollwitzer and Sheeran 2006 (d = 0.65); Milkman et al. 2011.
- Weekly streak: a day is active with 1 minute logged, a finished quiz or a Done; 5 active days in 7 keep the
  streak, two rest days are free. A third miss breaks it; within 48 hours, with today active, one repair restores
  it, at most one per 14 days. After a break Today shows longest and current, never a red zero. Sharif and Shu
  2021; Silverman and Barasch 2023; Lally et al. 2010; Duolingo's streak-freeze data.
- Score: points only from work. Base 10 x difficulty (easy 1, medium 2, hard 3) x type (problem, drill, topic 1;
  build, case, lab 2), doubled when unassisted, times a review multiplier (first done 1, later passes
  1 + 0.25 per step, a fail 0.5). A passed quiz gives 5 + score/10. Shown as this week, last week, eight-week
  trend, per-track split and the unassisted ratio per track. No badges, levels or titles. Deci, Koestner and Ryan
  1999; Cerasoli et al. 2014; Mekler et al. 2017; Hanus and Fox 2015.
- Weekly plan: on Monday or the first of the month Today asks for a self-set minutes contract and a note; shown
  against the week's minutes. Dai, Milkman and Riis 2014; Bryan, Karlan and Nelson 2010.
- Floor item: Up next also shows the shortest not-started item across tracks, for bad days. Clear's two-minute
  rule; no trial evidence, cheap.
- Reflection: one line at Stop and at Done. Di Stefano et al. 2014.
- Assisted flag drives the score and the honest ratio; review scheduling is unchanged. Karpicke 2009; Bjork and
  Bjork 2011.

Left out on purpose: random rewards, badges, leaderboards, identity levels.

### API additions

`POST /api/timer/break`; `/api/timer/start` takes `item` and `minutes`; `/api/timer/stop` takes `reflection`;
`POST /api/streak/repair`; `POST /api/plan {item, time, date?}`; `POST /api/plan/week {minutes, note}`;
`POST /api/profile/avatar {filename, data}`, `GET/DELETE /api/profile/avatar`. Overview carries `streak`,
`score`, `assisted`, `plan`, `week_plan` and `today.blocks`; `/api/work/next` carries `floor`. Sessions carry
item, kind, plan_s, paused_s, outcome and reflection. Points are rows in a `points` table.

## Upgrade: rewards and the card layout

Asked for after using the motivation layer: the app looked flat and the streak and score were hard to find.
This reverses "no badges, levels or titles" above. The owner chose levels, badges, a check-in combo and a
shop, knowing the earlier evidence; the rules below keep points tied to work so the rewards cannot be farmed
without studying.

### Rewards rules

- XP is the lifetime sum of the `points` table. Balance is XP minus redeemed costs, so spending never lowers
  a level.
- Check-in: the first authenticated overview of a day writes a `checkins` row. Bonus = min(15, 5 + streak - 1).
- Combo: multiplier = min(1.5, 1 + 0.05 x (check-in streak - 1)), applied to item, review and quiz points and
  stored in `points.bonus`. Check-in and commit points take no multiplier.
- Commits: `git log` on the repo root, filtered to `git config user.email` or `user.name`, 365 days back, read
  at most every 120 s. 3 points each, first 5 per day, one row per hash in `commits`. Skipped without `.git`
  or git on the PATH.
- Level n needs 100 + 50 x (n - 1) XP. Titles: Spark 1, Pulse 5, Current 10, Surge 15, Storm 20, Tempest 30.
- Badges: 32 targets over counted stats (items, unassisted, hard, tracks touched, reviews, quizzes, perfect
  quizzes, blocks, hours, commits, streak, check-in streak, level). Unlock dates live in kv `badges`; a new
  unlock or level stays "fresh" until `POST /api/rewards/ack`, which is what the celebration dialog calls.
- Shop: `shop` rows are the owner's own rewards with a cost; `redemptions` rows record a purchase. Redeem
  returns 409 `not_enough` when the balance is short; deleting a redemption refunds it.

API: `GET /api/rewards`, `POST /api/rewards/ack`, `POST /api/rewards/shop`, `PUT|DELETE /api/rewards/shop/{id}`,
`POST /api/rewards/shop/{id}/redeem`, `DELETE /api/rewards/redemptions/{id}`.

### Layout and motion

- Approaches: keep Swiss monochrome and only add motion; a dark neon dashboard; a light card layout with two
  accents. The third was picked: it fixes the flat look without losing legibility, and the owner chose to stay
  light.
- Tokens in `globals.css`: canvas `#f6f6f3`, cards white, radius 12 px, ocean `#0b6fb8` for progress and
  focus, cherry `#c8102e` for streaks, XP and overdue. Shadows only through `surface`, `lift`, `glow-*`.
- Motion library: Motion (`motion/react`). GSAP was considered and left out: the app needs layout and presence
  animation tied to React state, not timelines, and one library is enough. Embla drives the carousels.
- `components/kit`: Stagger, Panel, Reveal, CountUp, Ring, Bar, Chip, Sparkbars, buttonClass, Carousel.
  Pages are one staggered 12-column grid of cards with a 20 px gap.
- Rules: animate transform and opacity only, 0.2 to 0.5 s, nothing loops except a running-timer pulse,
  `MotionConfig reducedMotion="user"` plus a CSS reduced-motion rule.
- The rail shows level, XP bar, streak, combo and balance on every page; a celebration dialog appears once
  per new level or badge.
