# PostgreSQL notes

Short, in your own words. One line is enough. Write it the same day.

## Mistakes log

Every mistake you made more than once, or that cost more than 10 minutes.

| Date | Drill | Mistake | Why it happened | Fix / rule |
|---|---|---|---|---|
| 2026-12-11 | S07 | `NOT IN` returned 0 rows | the subquery produced a NULL | use `NOT EXISTS` |

Delete the example row once you have a real one.

## Drill mismatches

`DRILLS.md` solutions were never executed. When a solution fails or its result does not match
the expected shape, record it here and fix the drill.

| Date | Drill | What differed | Correct query or number |
|---|---|---|---|

## Schema differences

Output of `\dt bookings.*` and `\dt public.*` that does not match the tables listed at the top
of `DRILLS.md`.

| Database | Table or column | What is different |
|---|---|---|

## Plans worth remembering

One entry per surprising plan: the query, what you expected, what the planner did, and why.

| Date | Query (short) | Expected | Got | Why |
|---|---|---|---|---|

## One-liners

Rules you want in your head during an interview.

-
