# DarkIMpulses

Relearning the craft by hand: code, tools, systems and machine learning, with no completions and
no generated solutions. Every topic ends in a proctored quiz. Nothing counts as done until it is passed.

```mermaid
flowchart LR
  P[Plan] --> S[Study + build by hand]
  S --> Q[Proctored quiz]
  Q -->|pass| D[Done · re-check in 30 days]
  Q -->|fail| C[24 h cooldown]
  C --> S
  K[Already know it?] --> Q
```

## Tracks

| Track | Plan | Goal | Size |
|---|---|---|---|
| AI | [ai/PLAN.md](ai/PLAN.md) | Research-engineer depth: maths to frontier, built from scratch | Main track |
| DSA | [dsa/PLAN.md](dsa/PLAN.md) | 12 structures, 17 patterns, 150 problems, solved cold | Second track |
| System design | [system-design/PLAN.md](system-design/PLAN.md) | 24 cases, classic to LLM systems | Rotating |
| Networking | [networking/PLAN.md](networking/PLAN.md) | Protocols, labs and 7 builds | Rotating |
| Python | [python/PLAN.md](python/PLAN.md) | Fluency without help | Rotating, first |
| Git | [git/PLAN.md](git/PLAN.md) | Daily use to internals, a mini git | Rotating, first |
| Bash | [bash/PLAN.md](bash/PLAN.md) | 18-file Linux handbook | Rotating |
| PostgreSQL | [postgresql/ROADMAP.md](postgresql/ROADMAP.md) | Interview SQL and internals | Rotating |

## Rules

1. Type everything. No completions, no pasted solutions.
2. Predict before you run. Read `man`, `help()` and the docs before searching.
3. A topic is done when its quiz is passed, not when it has been read.
4. Known material is tested out, not skipped: take the quiz first.
5. Rebuild from a blank file on the schedule: 3, 7, 14, 30, 60 days.

## The week

About 9 hours: 1 hour on weekdays, 2 or more on Saturday and Sunday.

| Day | Hour 1 | Hour 2 |
|---|---|---|
| Mon | AI | |
| Tue | DSA | |
| Wed | AI | |
| Thu | DSA | |
| Fri | Rotating track | |
| Sat | AI: build or train | Rotating track |
| Sun | Reviews due, then quizzes | AI or DSA, whichever is behind |

Spare minutes at work go to recall only: `ai/cards.md`, the fill-in sheets, explaining a topic out loud.
No new material there.

Each hour: 10 minutes of what is due, 40 minutes of the day's work, 10 minutes of notes and cards.
The dashboard's Today page lists what is due across every tracker.

## Rotating track order

One rotating track at a time, in this order. Short tools first, because the others depend on them.

| Order | Track | Roughly |
|---|---|---|
| 1 | Python | 10 weeks |
| 2 | Git | 7 weeks |
| 3 | Bash | 9 weeks |
| 4 | PostgreSQL | 12 weeks |
| 5 | Networking | 20 weeks |
| 6 | System design | 28 weeks |

The rotating slot gets 2 hours a week, so these lengths stretch. Testing out shortens them: that is the point of week 0.

## Week 0 · placement

Before studying anything, find out what is already known.

1. Start the dashboard.
2. In each track, take the quiz for every topic you believe you know. No preparation.
3. Passed topics are done. Failed topics show exactly where the gaps are.
4. Start each plan at its first topic that is not passed.

A failed quiz locks that topic for 24 hours, so placement spreads over the week. Use the waiting time on other tracks.

## Dashboard and quizzes

```bash
python dashboard/app.py
```

Opens at `http://127.0.0.1:8765`. It runs on this machine only and needs no internet.

| Page | Shows |
|---|---|
| Today | Timer, minutes against the day's target, streak, reviews and re-checks due, next topic per track |
| Tracks | Mastery, hours against the estimate, every topic's status |
| Analytics | Activity heatmap, hours per track, score trend, skill radar, weakest topics, projected finish dates |
| History | Study sessions and quiz attempts |

Quiz rules: full screen, timed, one attempt at a time. Leaving full screen, switching tab or window,
copy, paste, right-click or developer tools ends the attempt as failed at once. A failed topic is locked
for 24 hours. A passed topic comes back for a re-check after 30 days.

The quiz cannot see a second device. It is a tool for honesty, not a guard.

Question banks live in [quiz/banks](quiz/banks); the format is in [quiz/SCHEMA.md](quiz/SCHEMA.md).

## Layout

```text
ai/  dsa/  system-design/  networking/  python/  git/  bash/  postgresql/
quiz/        question banks, the code runner, results
dashboard/   the tracker and quiz app, session data
```
