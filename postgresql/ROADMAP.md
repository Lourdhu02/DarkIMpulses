# PostgreSQL Roadmap: SQL Interviews + Internals

Goal: solve hard SQL interview questions and explain how Postgres runs them.
Pace: 1 hour a day. Everything is typed by hand.

---

## Folder layout

```
D:\AdoptXP\postgresql\
  ROADMAP.md        this file
  log.md            one line per day: date, what you did, what broke
  database\         downloaded files (keep them)
    pagila\
    airlines-medium\
    airlines-large\
  practice\
    phase1\ ... phase5\   your .sql files, one per problem
  notes\            your own notes, in your own words
```

---

## Step 0: Download and load (week 1)

| Size | Database | What it is | Size in Postgres |
|---|---|---|---|
| Small | `pagila` | DVD rental store: films, actors, customers, rentals, payments | 36 MB |
| Medium | `demo_medium` | Airline: bookings, tickets, flights, boarding passes, 1 month (`demo-small-en.zip`) | 282 MB |
| Large | `demo_large` | Same airline schema, 3 months of data (`demo-medium-en.zip`) | 704 MB |

Status: all three loaded on 2026-12-10. Pagila's `film_embedding` table was skipped (it needs pgvector, which isn't installed).

The medium and large databases use the same airline schema on purpose: you can run one
query on both and see how the plan and timing change as the data grows.

The server must be running first: `pg_ctl start`

### 0.1 Small: Pagila

Source: https://github.com/devrimgunduz/pagila

```powershell
cd D:\AdoptXP\postgresql\database
mkdir pagila
cd pagila
curl.exe -L -o pagila-schema.sql https://raw.githubusercontent.com/devrimgunduz/pagila/master/pagila-schema.sql
curl.exe -L -o pagila-data.sql   https://raw.githubusercontent.com/devrimgunduz/pagila/master/pagila-data.sql
createdb -U postgres pagila
psql -U postgres -d pagila -f pagila-schema.sql
psql -U postgres -d pagila -f pagila-data.sql
```

Note: the current Pagila schema expects the `pgvector` extension. If loading stops with
`extension "vector" is not available`, stop there and ask. Don't edit files blindly.

Check it loaded:
```powershell
psql -U postgres -d pagila -c "SELECT count(*) FROM rental;"
```

### 0.2 Medium and large: Postgres Pro airline demo

Source page (open it in a browser and copy the current links): https://postgrespro.com/community/demodb

- Medium: the 1-month file (older name: `demo-small-en.zip`)
- Large: the 3-month file (newer name: `demo-20250901-3m.sql.gz`)

Before you download anything, check the file names and sizes on that page. They change between releases.

Unzipping needs 7-Zip:
```powershell
scoop install 7zip
```

These dump files create a database called `demo` themselves. Load one, rename it, then load the next:
```powershell
cd D:\AdoptXP\postgresql\database
mkdir airlines-medium
cd airlines-medium
curl.exe -L -o demo-medium.zip <link from the page>
7z x demo-medium.zip
psql -U postgres -f <the .sql file that came out>
psql -U postgres -c "ALTER DATABASE demo RENAME TO demo_medium;"
```
Then repeat in `airlines-large` with the 3-month file (`7z x file.sql.gz`) and rename the result to `demo_large`.

Check sizes:
```sql
SELECT datname, pg_size_pretty(pg_database_size(datname)) FROM pg_database ORDER BY 2;
```

Done when: `\l` shows `pagila`, `demo_medium` and `demo_large`, and every table has rows.

---

## Daily hour (always the same shape)

| Minutes | What |
|---|---|
| 10 | Read one concept (the Postgres docs or your notes) |
| 40 | Solve problems: write the SQL in nvim, run it with `psql -f`, check the result |
| 10 | One line in `log.md` + one note in your own words |

Rules:
- Write the query **before** looking at any answer. If you're stuck after 20 minutes, look, close it, and write it again from memory the next day.
- Every query gets saved in `practice\phaseN\`.
- From phase 3 on: run `EXPLAIN ANALYZE` on every solution.

---

## Phase 1: Foundations, fast review (2 weeks) on `pagila`

- SELECT, WHERE, ORDER BY, LIMIT/OFFSET, DISTINCT
- NULL: `IS NULL`, `COALESCE`, NULL in comparisons and `NOT IN`
- Aggregates, GROUP BY, HAVING
- Joins: INNER, LEFT, RIGHT, FULL, CROSS, self-join, anti-join (`LEFT JOIN ... IS NULL`, `NOT EXISTS`)
- psql fluency: `\d`, `\dt`, `\x`, `\timing`, `\e`, `\i file.sql`

Done when: you can answer 15 business questions on pagila without notes.
For example: the top 10 customers by total payment, films never rented, revenue per store per month.

## Phase 2: Intermediate (3 weeks) on `pagila` + `demo_medium`

- Subqueries: scalar, IN, EXISTS, correlated
- CTEs (`WITH`), CASE, set operations (UNION / INTERSECT / EXCEPT)
- Dates and times: `date_trunc`, `extract`, intervals, time zones (the airline data uses them)
- Strings: `like`/`ilike`, `split_part`, `regexp_*`, `string_agg`
- Conditional aggregates: `count(*) FILTER (WHERE ...)`, `sum(CASE ...)`, pivoting

Done when: you finish LeetCode "Top SQL 50" (written for Postgres, run locally on your own tables when you can).

## Phase 3: Interview-hard SQL (4 weeks) on `demo_medium`

The topics that separate the top candidates:
- Window functions: `row_number`, `rank`, `dense_rank`, `lag`/`lead`, `ntile`, `first_value`
- Frames: `ROWS BETWEEN ...`, running totals, moving averages
- Top-N per group
- Gaps and islands (consecutive days, streaks)
- Recursive CTEs (hierarchies, flight connections, generating series)
- Median and percentiles: `percentile_cont`, `percentile_disc`
- Sessionization, retention and cohort analysis, funnels, year-over-year comparisons
- Deduplication, the latest row per key: `DISTINCT ON`
- `LATERAL` joins

Problem sources: LeetCode "Advanced SQL 50" + SQL hard problems, DataLemur, StrataScratch (hard).

Done when: you solve a random hard problem in under 25 minutes, and can explain it out loud.

## Phase 4: Internals and performance (4 weeks) on `demo_large`

- `EXPLAIN` vs `EXPLAIN (ANALYZE, BUFFERS)`: how to read a plan
- Scan types: Seq Scan, Index Scan, Index Only Scan, Bitmap Heap Scan
- Join algorithms: Nested Loop, Hash Join, Merge Join, and when the planner picks each
- Indexes: B-tree (and why column order matters), hash, GIN, GiST, BRIN; partial, expression and covering (`INCLUDE`) indexes
- Statistics: `ANALYZE`, `pg_stats`, row estimates vs actual rows
- MVCC: tuple versions, `xmin`/`xmax`, why `UPDATE` = delete + insert
- VACUUM and autovacuum, bloat
- Transactions: isolation levels, anomalies, locks, `SELECT ... FOR UPDATE`, deadlocks (show one with 2 psql windows)
- Partitioning (range by date on the flights table)

Exercise for every topic: run the query on `demo_medium`, then on `demo_large`. Explain why the plan or the time changed. Fix it with an index and prove the fix with `EXPLAIN ANALYZE`.

Done when: you can take a slow query, find the cause in the plan, and fix it. You'll also be able to answer
"how does an index work", "what is MVCC" and "what happens on UPDATE" without notes.

## Phase 5: Design + mock interviews (ongoing)

- Normalization (1NF to 3NF), when to denormalize
- Keys, constraints, foreign keys, CHECK
- Design 3 schemas from scratch: URL shortener, ride booking, chat app. Write sample queries for each.
- Once a week: a mock interview with 2 SQL problems in 45 minutes, against a timer, explaining out loud

---

## Progress checklist

- [ ] Step 0: 3 databases loaded
- [ ] Phase 1 done
- [ ] Phase 2 done (Top SQL 50)
- [ ] Phase 3 done (Advanced SQL 50 + hard problems)
- [ ] Phase 4 done
- [ ] 5 mock interviews done
