# PostgreSQL internals · study guide

For phase 4 of [ROADMAP.md](ROADMAP.md). Read one section, close the file, explain it out loud,
then run its experiment on `demo_large`. The drills that go with each section are in
[DRILLS.md](DRILLS.md), S43 to S58.

Written for PostgreSQL 19. Statements marked **(19)** were checked against the PostgreSQL 19
documentation and release notes. Everything else is long-standing behaviour. Numbers given as
defaults can be changed on your server: check with `SHOW name;`.

The experiments are commands only and were never executed here. Note any surprise in
[notes.md](notes.md).

```sql
CREATE SCHEMA IF NOT EXISTS scratch;
```

## The path of one UPDATE

```mermaid
flowchart TD
  U[UPDATE one row] --> B[Find the page in shared buffers]
  B --> N[Write a new tuple version, set xmax on the old one]
  N --> W[Append a WAL record to the WAL buffers]
  N --> D[Page is now dirty in memory]
  W --> C{COMMIT}
  C --> F[Flush WAL to disk, then answer the client]
  D --> K[Checkpointer or background writer writes the page later]
  F --> R[After a crash: replay WAL from the last checkpoint]
  K --> R
  N --> V[Old version is dead once no snapshot can see it]
  V --> A[VACUUM frees the space and updates the visibility map]
```

Three ideas carry most of the rest: rows are versioned, not overwritten; durability comes from
the log, not from the data files; cleanup is a separate, later job.

## 1. MVCC and tuple visibility

- Every row version (tuple) carries hidden columns. `xmin` is the id of the transaction that
  created it, `xmax` the id of the transaction that deleted or superseded it (0 if none), and
  `ctid` is its physical address `(page, item)`.
- `INSERT` writes a tuple with `xmin` = current transaction. `DELETE` sets `xmax`. `UPDATE` does
  both: it sets `xmax` on the old version and inserts a new version. Nothing is changed in place.
- A **snapshot** says which transactions count as finished for you. A tuple is visible when its
  `xmin` committed before your snapshot and its `xmax` is empty, aborted, or not yet committed
  for your snapshot.
- So readers do not block writers and writers do not block readers. Two writers of the same row
  still wait for each other.
- Every index points at tuple versions, so an `UPDATE` normally adds an entry to every index of
  the table. A **HOT update** avoids that: when no indexed column changes and the page has free
  room, the new version stays in the same page and the indexes are left alone. A lower
  `fillfactor` leaves that room.
- Costs of the design: dead versions pile up (bloat) until `VACUUM` removes them, and a long
  open transaction keeps old versions alive for everyone.

Experiment:

```sql
CREATE TABLE scratch.t (id int PRIMARY KEY, v int);
INSERT INTO scratch.t VALUES (1, 1);
SELECT ctid, xmin, xmax, * FROM scratch.t;
UPDATE scratch.t SET v = v + 1;
SELECT ctid, xmin, xmax, * FROM scratch.t;
SELECT n_tup_upd, n_tup_hot_upd FROM pg_stat_user_tables WHERE relname = 't';
DROP TABLE scratch.t;
```

## 2. WAL and checkpoints

- **Write-ahead logging:** a change is described in the WAL before the changed page may reach
  the data file. At `COMMIT` the WAL up to that point is flushed to disk; the data pages are not.
  Sequential log writes are cheap, random page writes are postponed.
- A **checkpoint** flushes all dirty pages to the data files and writes a checkpoint record.
  After a crash, recovery starts at the redo point of the last checkpoint and replays the WAL
  from there. Everything before that point is known to be on disk. **(19)**
- A checkpoint starts every `checkpoint_timeout` (default 5 minutes) or when `max_wal_size`
  (default 1 GB) is about to be exceeded, whichever comes first. `checkpoint_completion_target`
  (default 0.9) spreads the writes over most of the interval. **(19)**
- With `full_page_writes` on (the default), the first change to a page after a checkpoint logs
  the whole page. That protects against half-written pages, and it is why WAL volume jumps right
  after a checkpoint. **(19)**
- `synchronous_commit = off` lets `COMMIT` return before the flush: faster, and a crash can lose
  the last few transactions, but it cannot corrupt the database.
- The same WAL stream feeds replication and point-in-time recovery.

Experiment:

```sql
SELECT pg_current_wal_lsn();
CREATE TABLE scratch.w AS SELECT * FROM bookings.bookings;
SELECT pg_current_wal_lsn();
SELECT pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), '0/0'));
EXPLAIN (ANALYZE, WAL) UPDATE scratch.w SET total_amount = total_amount + 1;
CHECKPOINT;
EXPLAIN (ANALYZE, WAL) UPDATE scratch.w SET total_amount = total_amount + 1;
SHOW checkpoint_timeout;
SHOW max_wal_size;
DROP TABLE scratch.w;
```

Compare `WAL: records`, `fpi` and `bytes` between the two updates.

## 3. VACUUM and autovacuum

- Plain `VACUUM` removes dead tuples from the table and its indexes and marks the space as
  reusable. It runs alongside normal reads and writes. It does not return space to the operating
  system, except for empty pages at the very end of the file. **(19)**
- `VACUUM FULL` rewrites the whole table into a new file and takes an `ACCESS EXCLUSIVE` lock:
  nothing else can use the table meanwhile. **(19)**
- `VACUUM` also maintains the **visibility map**: one bit per page meaning "every tuple here is
  visible to everyone". Index-only scans use it to skip the heap, and the next `VACUUM` uses it
  to skip pages. **(19)** In PostgreSQL 19, ordinary scans can set these bits too. **(19)**
- **Freezing:** transaction ids are 32 bits and wrap around. `VACUUM` marks old tuples as frozen,
  meaning visible to all present and future transactions. Every table must be vacuumed at least
  once every two billion transactions; autovacuum forces this once a table's age passes
  `autovacuum_freeze_max_age` (default 200 million). **(19)**
- **Autovacuum** triggers on a table when dead tuples exceed
  `min(autovacuum_vacuum_max_threshold, autovacuum_vacuum_threshold + autovacuum_vacuum_scale_factor × reltuples)`,
  and for insert-heavy tables on a similar insert threshold. It runs `ANALYZE` when the changed
  rows exceed `autovacuum_analyze_threshold + autovacuum_analyze_scale_factor × reltuples`. **(19)**
- What blocks cleanup: a long-running transaction, an abandoned replication slot, a prepared
  transaction that was never finished. `VACUUM (VERBOSE)` reports tuples that are "dead but not
  yet removable".

Experiment:

```sql
CREATE TABLE scratch.v AS SELECT * FROM bookings.tickets;
SELECT pg_size_pretty(pg_relation_size('scratch.v'));
DELETE FROM scratch.v WHERE ticket_no < (SELECT percentile_disc(0.5) WITHIN GROUP (ORDER BY ticket_no) FROM scratch.v);
SELECT n_live_tup, n_dead_tup FROM pg_stat_user_tables WHERE relname = 'v';
VACUUM (VERBOSE) scratch.v;
SELECT pg_size_pretty(pg_relation_size('scratch.v'));
SELECT relpages, relallvisible FROM pg_class WHERE oid = 'scratch.v'::regclass;
VACUUM FULL scratch.v;
SELECT pg_size_pretty(pg_relation_size('scratch.v'));
SELECT name, setting FROM pg_settings WHERE name LIKE 'autovacuum%' ORDER BY name;
DROP TABLE scratch.v;
```

## 4. Planner and statistics

- The planner is cost-based. For each candidate plan it estimates the rows flowing through each
  node, turns that into a cost, and keeps the cheapest. A wrong row estimate is the usual root of
  a bad plan.
- `ANALYZE` samples each table and stores per-column statistics in `pg_statistic`; read them
  through the view `pg_stats`: `null_frac`, `n_distinct`, `most_common_vals` with
  `most_common_freqs`, `histogram_bounds`, `correlation`. The detail is set by
  `default_statistics_target` (default 100 entries). **(19)**
- `pg_class.reltuples` and `relpages` hold the table size the planner assumes. They are updated
  by `VACUUM`, `ANALYZE` and a few DDL commands, not on every write. **(19)**
- Conditions on several columns are assumed independent, so their selectivities are multiplied.
  When columns are related, `CREATE STATISTICS` with `dependencies`, `ndistinct` or `mcv` tells
  the planner. **(19)**
- Reading a plan: it is a tree, and the innermost nodes run first. `cost=startup..total` is in
  arbitrary units. `rows` is the estimate. With `ANALYZE` you also get `actual time`, the real
  `rows` and `loops`; row counts and times are per loop, so multiply by `loops`.
- `EXPLAIN ANALYZE` executes the statement. Wrap a data-changing statement in `BEGIN; ... ROLLBACK;`.
  Buffer counts are shown by default with `ANALYZE`. **(19)** `shared hit` is pages found in
  memory, `read` is pages fetched from the operating system, `temp` is spill files.
- Changes in PostgreSQL 19 that you can see in plans: JIT compilation is off by default, and a
  `NOT IN` subquery can be planned as an anti-join when the planner can prove that no NULLs are
  involved. **(19)** The result of `NOT IN` with NULLs is unchanged: still no rows.

Experiment:

```sql
SELECT relpages, reltuples FROM pg_class WHERE oid = 'bookings.flights'::regclass;
SELECT attname, null_frac, n_distinct, most_common_vals, most_common_freqs, correlation
FROM pg_stats WHERE schemaname = 'bookings' AND tablename = 'flights';
EXPLAIN SELECT * FROM bookings.flights WHERE status = 'Cancelled';
EXPLAIN SELECT * FROM bookings.flights WHERE status = 'Arrived';
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM bookings.flights WHERE actual_departure IS NULL;
```

For each plan, compute the estimate by hand: `reltuples × frequency` from `most_common_freqs`,
or `reltuples × null_frac`.

## 5. Scans and join algorithms

| Scan | How it works | Chosen when |
|---|---|---|
| Seq Scan | Reads every page in order | A large share of the table is needed, or there is no usable index |
| Index Scan | Walks the index, fetches each row from the heap | Few rows, or sorted output is needed |
| Index Only Scan | Answers from the index; visits the heap only for pages not marked all-visible | Every needed column is in the index |
| Bitmap Index Scan + Bitmap Heap Scan | Collects matching row locations, sorts them by page, then reads each page once | A medium share of rows, or several indexes combined with AND/OR |

| Join | How it works | Good for | Needs |
|---|---|---|---|
| Nested Loop | For each outer row, look up the inner side | A small outer side and an index on the inner side | Any join condition |
| Hash Join | Build a hash table on the smaller input, probe it with the other | Large unsorted inputs | Equality; memory up to `work_mem`, else it splits into batches on disk |
| Merge Join | Walk two inputs sorted on the join key | Inputs already sorted by an index, or very large inputs | Equality on a sortable key |

A nested loop whose outer estimate is 1 row and whose actual count is 100,000 is the classic
slow query: the inner side runs 100,000 times.

Experiment:

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*) FROM bookings.ticket_flights tf JOIN bookings.flights f ON f.flight_id = tf.flight_id
WHERE f.departure_airport = 'DME';
SET enable_hashjoin = off;
EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*) FROM bookings.ticket_flights tf JOIN bookings.flights f ON f.flight_id = tf.flight_id
WHERE f.departure_airport = 'DME';
SET enable_mergejoin = off;
EXPLAIN (ANALYZE, BUFFERS)
SELECT count(*) FROM bookings.ticket_flights tf JOIN bookings.flights f ON f.flight_id = tf.flight_id
WHERE f.departure_airport = 'DME';
RESET ALL;
```

## 6. Index types

| Type | Supports | Use for |
|---|---|---|
| B-tree (default) | `<` `<=` `=` `>=` `>`, `BETWEEN`, `IN`, `IS NULL`, `LIKE 'abc%'`, sorted output | Almost everything |
| Hash | `=` only | Rarely; equality on long values |
| GIN | Containment and membership: `@>`, `<@`, `&&`, `?` on arrays, `jsonb`, full-text | Values with many parts |
| GiST | Overlap, containment, nearest neighbour (`<->`) | Geometry, ranges, exclusion constraints |
| BRIN | `<` `<=` `=` `>=` `>` through min/max per block range | Huge tables whose values follow the physical row order |

Operators per type are from the PostgreSQL 19 "Index Types" page. **(19)**

- **Multicolumn B-tree:** sorted by the first column, then the second. Equality on the leading
  columns plus one range condition on the next column limits the scanned part of the index.
  A condition on a later column alone can use a **skip scan**, but only when the leading column
  has few distinct values. **(19)** Rule of thumb: equality columns first, then the range column.
- **Covering index:** `INCLUDE (col)` stores extra columns in the leaf pages so an index-only
  scan can return them. They are not part of the key.
- **Partial index:** `WHERE condition` indexes only matching rows. Small, and perfect for a rare
  status. The query's condition must imply the index condition.
- **Expression index:** `((lower(email)))`. The query must use the same expression.
- **Unique index:** it is what enforces `UNIQUE` and `PRIMARY KEY`.
- A B-tree serves `LIKE 'abc%'` but not `LIKE '%abc'`, and outside the `C` locale the index
  needs a pattern operator class. **(19)** For `text` that class is `text_pattern_ops`.
- Every index slows down `INSERT`, `UPDATE` and `DELETE` and takes space. An index is not used
  when the condition matches a large share of the table, when a function or cast wraps the
  column, or when statistics are stale.
- `CREATE INDEX` blocks writes to the table; `CREATE INDEX CONCURRENTLY` does not, takes
  longer, and cannot run inside a transaction block.

Experiment:

```sql
SELECT indexrelid::regclass AS index, pg_size_pretty(pg_relation_size(indexrelid)) AS size, idx_scan
FROM pg_stat_user_indexes WHERE schemaname = 'bookings' ORDER BY pg_relation_size(indexrelid) DESC;
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM bookings.flights WHERE flight_no = 'PG0134';
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM bookings.flights WHERE scheduled_departure >= '2017-08-15' AND scheduled_departure < '2017-08-16';
CREATE INDEX flights_dep_time_idx ON bookings.flights (departure_airport, scheduled_departure);
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM bookings.flights WHERE departure_airport = 'DME' AND scheduled_departure >= '2017-08-15' AND scheduled_departure < '2017-08-16';
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM bookings.flights WHERE scheduled_departure >= '2017-08-15' AND scheduled_departure < '2017-08-16';
DROP INDEX bookings.flights_dep_time_idx;
```

The second query can use the unique index on `(flight_no, scheduled_departure)` only by
skipping through it. Say why before you look.

## 7. Locks

Table-level modes, weakest to strongest, with what takes them and what they conflict with: **(19)**

| Mode | Taken by | Blocks |
|---|---|---|
| `ACCESS SHARE` | `SELECT` | only `ACCESS EXCLUSIVE` |
| `ROW SHARE` | `SELECT ... FOR UPDATE / FOR SHARE` | `EXCLUSIVE`, `ACCESS EXCLUSIVE` |
| `ROW EXCLUSIVE` | `INSERT`, `UPDATE`, `DELETE`, `MERGE` | `SHARE` and stronger |
| `SHARE UPDATE EXCLUSIVE` | `VACUUM`, `ANALYZE`, `CREATE INDEX CONCURRENTLY` | itself, `SHARE` and stronger |
| `SHARE` | `CREATE INDEX` | writers (`ROW EXCLUSIVE`) and stronger |
| `ACCESS EXCLUSIVE` | `DROP TABLE`, `TRUNCATE`, `VACUUM FULL`, most `ALTER TABLE` | everything, including `SELECT` |

- Row-level locks: `FOR KEY SHARE` < `FOR SHARE` < `FOR NO KEY UPDATE` < `FOR UPDATE`.
  `DELETE` and an `UPDATE` of key columns take `FOR UPDATE`; other `UPDATE`s take
  `FOR NO KEY UPDATE`. Row locks never block plain reads. **(19)**
- Locks are held until the transaction ends.
- The lock queue trap: an `ALTER TABLE` waiting for `ACCESS EXCLUSIVE` behind one long `SELECT`
  makes every later query on the table wait behind it. Set `lock_timeout` before DDL.
- **Deadlock:** two transactions each wait for a lock the other holds. The server detects the
  cycle and aborts one of them; which one is not predictable. **(19)** The check starts after a
  wait of `deadlock_timeout`. Prevent deadlocks by locking rows in a fixed order.
- `FOR UPDATE NOWAIT` fails at once instead of waiting; `FOR UPDATE SKIP LOCKED` skips locked rows.
- Lock waits longer than `deadlock_timeout` are logged by default in PostgreSQL 19
  (`log_lock_waits`). **(19)**

Experiment (session A, then session B, then a third window):

```sql
BEGIN;
SELECT * FROM bookings.aircrafts_data WHERE aircraft_code = '773' FOR UPDATE;
```

```sql
BEGIN;
SET lock_timeout = '5s';
UPDATE bookings.aircrafts_data SET range = range WHERE aircraft_code = '773';
```

```sql
SELECT pid, wait_event_type, wait_event, state, query FROM pg_stat_activity WHERE wait_event_type = 'Lock';
SELECT pid, pg_blocking_pids(pid) FROM pg_stat_activity WHERE cardinality(pg_blocking_pids(pid)) > 0;
SELECT locktype, mode, granted, pid FROM pg_locks WHERE NOT granted;
```

Finish with `ROLLBACK;` in sessions A and B.

## 8. Isolation levels

As PostgreSQL implements them: **(19)**

| Level | Dirty read | Non-repeatable read | Phantom read | Serialization anomaly |
|---|---|---|---|---|
| Read uncommitted | no (behaves as Read committed) | possible | possible | possible |
| Read committed (default) | no | possible | possible | possible |
| Repeatable read | no | no | no in PostgreSQL | possible |
| Serializable | no | no | no | no |

- **Read committed:** each statement gets a fresh snapshot. An `UPDATE` that finds its target row
  changed by a concurrent transaction waits, then re-checks its `WHERE` against the new version
  and carries on with it if it still matches. **(19)**
- **Repeatable read:** one snapshot for the whole transaction (snapshot isolation). Writing a
  row that another transaction changed after the snapshot fails with
  `could not serialize access due to concurrent update`. **(19)**
- **Serializable:** adds tracking of read/write dependencies and aborts a transaction when the
  result could not have come from any one-at-a-time order. The error has SQLSTATE `40001`;
  the application must retry the whole transaction. **(19)**
- **Lost update** under Read committed: read a value, compute in the application, write it back.
  Fixes: do it in one statement (`SET n = n + 1`), lock first (`SELECT ... FOR UPDATE`), or use
  a higher level and retry.
- **Write skew** survives Repeatable read: two transactions read the same rows, each writes a
  different row, and together they break a rule. Only Serializable, or an explicit lock, stops it.

Experiment: drill S55, then repeat its third part with `SERIALIZABLE` and this write skew
(two sessions, both run all three lines before either commits):

```sql
CREATE TABLE scratch.oncall (doctor text PRIMARY KEY, on_call boolean NOT NULL);
INSERT INTO scratch.oncall VALUES ('a', true), ('b', true);
```

```sql
BEGIN ISOLATION LEVEL SERIALIZABLE;
SELECT count(*) FROM scratch.oncall WHERE on_call;
UPDATE scratch.oncall SET on_call = false WHERE doctor = 'a';
```

In the second session use `doctor = 'b'`, then `COMMIT;` in both. Repeat with
`REPEATABLE READ` and see both commits succeed. `DROP TABLE scratch.oncall;` afterwards.

## 9. Connections and pooling

- PostgreSQL starts one operating-system process per connection. Each costs memory and each
  runs its own sorts and hashes, every one allowed up to `work_mem`.
- Opening a connection is slow compared with a small query, and thousands of mostly idle
  connections hurt throughput. `max_connections` is a hard limit.
- A pooler (PgBouncer is the common one) keeps a small set of server connections and lends
  them out. **Session pooling:** one server connection per client session. **Transaction
  pooling:** a server connection is lent for one transaction, which scales much further but
  breaks session state: `SET`, session advisory locks, `LISTEN`, temporary tables.
- An `idle in transaction` session holds its locks and holds back `VACUUM`. Set
  `idle_in_transaction_session_timeout`.

Experiment:

```sql
SHOW max_connections;
SELECT state, count(*) FROM pg_stat_activity WHERE backend_type = 'client backend' GROUP BY state;
SELECT pid, state, xact_start, now() - xact_start AS open_for, query
FROM pg_stat_activity WHERE state = 'idle in transaction';
```

## 10. Partitioning

- Declarative partitioning splits one logical table into child tables by **range**, **list** or
  **hash** of the partition key. **(19)**
- **Partition pruning** removes partitions that cannot hold matching rows, at plan time and, for
  values known only later, at execution time. **(19)** It needs a condition on the partition key.
- A primary key or unique constraint must include all partition key columns, because each
  partition enforces uniqueness only inside itself. **(19)**
- An index created on the partitioned table is created on every partition, including future
  ones. **(19)**
- A row that fits no partition is an error unless a `DEFAULT` partition exists. **(19)**
- The real win is data management: dropping or detaching a month is instant and leaves no bloat,
  unlike a huge `DELETE`. Queries gain only when they prune.
- Costs: more planning work with many partitions, and queries without the key scan them all.
- In your `pagila`, `payment` is already range-partitioned by month: `\d+ payment`.

Experiment: drill S58, then in `pagila`:

```sql
EXPLAIN SELECT sum(amount) FROM payment WHERE payment_date >= '2024-03-01' AND payment_date < '2024-04-01';
EXPLAIN SELECT sum(amount) FROM payment WHERE customer_id = 42;
SET enable_partition_pruning = off;
EXPLAIN SELECT sum(amount) FROM payment WHERE payment_date >= '2024-03-01' AND payment_date < '2024-04-01';
RESET enable_partition_pruning;
```

## 11. Replication basics

- **Physical (streaming) replication:** a standby receives the primary's WAL and replays it.
  The standby is a byte-for-byte copy of the whole cluster, read-only, and can serve queries
  (hot standby).
- **Asynchronous** (the default): the primary does not wait for the standby, so a failover can
  lose the last transactions. **Synchronous:** `COMMIT` waits until a standby confirms, trading
  latency for no data loss.
- **Replication lag** is the WAL distance between primary and standby. A read on a standby
  right after a write on the primary can miss it.
- **Logical replication:** publishes row changes of chosen tables (`CREATE PUBLICATION`,
  `CREATE SUBSCRIPTION`). The subscriber is a normal writable database; it works across major
  versions, so it is used for upgrades and partial copies. It does not replicate DDL.
- A **replication slot** makes the primary keep WAL until the consumer has received it. An
  abandoned slot fills the disk and holds back `VACUUM`.
- Replication is not a backup: a wrong `DELETE` is replicated too. Backups need a base backup
  plus archived WAL (point-in-time recovery).

Experiment (single server, so mostly empty; learn the views):

```sql
SHOW wal_level;
SELECT pg_is_in_recovery();
SELECT * FROM pg_stat_replication;
SELECT slot_name, slot_type, active, restart_lsn FROM pg_replication_slots;
```

## Interview answers to have ready

Say each in under a minute, without notes.

- What happens on `UPDATE`? Sections 1 and 2.
- What is MVCC, and what does it cost? Sections 1 and 3.
- How does a B-tree index work, and when is it not used? Section 6.
- Why was this query slow, and how do you find out? Sections 4 and 5.
- What is the difference between Read committed and Repeatable read? Section 8.
- What is a deadlock and how do you avoid one? Section 7.
- `VACUUM` against `VACUUM FULL`? Section 3.
- Why partition a table? Section 10.
