# Build specs

Eight small Python builds that go with [PLAN.md](../PLAN.md). Each spec says what to build and
how you will know it works. It does not say how to build it. The design decisions are yours.

## How to work

- **One file per build** in `system-design/build/`, named exactly as below. Tests go in
  `system-design/build/tests/test_<name>.py`.
- **Tests first.** Turn the numbered behaviours, the example usage and the edge cases into pytest
  tests before you write the implementation. Watch each test fail, then make it pass.
- **Environment.** Python 3.14 in Ubuntu on WSL. Work from `/mnt/d/AdoptXP/system-design/build`
  with a virtual environment. Everything runs locally; no paid APIs. If a package has no wheel
  for 3.14 when you install it, note it and use a separate 3.13 environment for that build only.
- **Fake clocks.** Anything time-based takes an injectable clock (a callable returning seconds as
  a float). Tests use a fake clock you advance by hand; tests never sleep.
- **Libraries.** Each spec lists what is allowed and what is banned. Anything not listed: the
  standard library is allowed, third-party packages are not, unless you write down why.
- **Measure and record.** Each spec has a "Measure and report" list. Write a small benchmark
  script or a `--bench` mode, run it, and put the numbers in the note shown below with the
  machine (CPU, RAM, GPU if used), Python version and date. Numbers without that context are
  not comparable later.
- **Data and outputs stay out of git.** Datasets, model files, queue data and index files go in
  folders you add to `.gitignore`.
- **When stuck,** reread the spec, then the references. Write down what was unclear in the note.

| Build | Phase · week | Record numbers in |
|---|---|---|
| `lru_ttl_cache.py` | 1 · week 2 | `blocks/caching.md` |
| `hash_ring.py` | 1 · week 4 | `blocks/partitioning.md` |
| `mini_queue.py` | 1 · week 5 | `blocks/queues-and-logs.md` |
| `rate_limiter.py` | 1 · week 6 | `blocks/rate-limiting.md` and `cases/02-rate-limiter.md` |
| `two_tower_toy.py` | 3 · week 3 | `cases/15-recommendations.md` |
| `vector_index.py` | 4 · week 4 | `blocks/vector-indexes.md` |
| `rag_local.py` | 4 · week 4 | `cases/20-rag-document-search.md` |
| `llm_gateway.py` | 4 · week 7 | `cases/21-llm-gateway.md` |

## Progress

- [ ] 1 · `lru_ttl_cache.py`
- [ ] 2 · `hash_ring.py`
- [ ] 3 · `mini_queue.py`
- [ ] 4 · `rate_limiter.py`
- [ ] 5 · `two_tower_toy.py`
- [ ] 6 · `vector_index.py`
- [ ] 7 · `rag_local.py`
- [ ] 8 · `llm_gateway.py`
- [ ] 5b · two-tower retrieval served from your own IVF index (after build 6)

---

## 1 · lru_ttl_cache

Phase 1, week 2.

Goal: an in-memory cache with a fixed capacity, least-recently-used eviction and a time-to-live
per key, with constant-time get and set, and counters you can read.

### Interface

| Name | Signature | Notes |
|---|---|---|
| `CacheStats` | `@dataclass(frozen=True)` with `hits: int`, `misses: int`, `evictions: int`, `expirations: int` | A snapshot, not a live view |
| `LRUTTLCache` | `__init__(self, capacity: int, default_ttl: float \| None = None, clock: Callable[[], float] = time.monotonic) -> None` | `default_ttl=None` means entries never expire unless a ttl is given |
| | `get(self, key: Hashable, default: Any = None) -> Any` | |
| | `set(self, key: Hashable, value: Any, ttl: float \| None = None) -> None` | `ttl` overrides `default_ttl` for this entry |
| | `delete(self, key: Hashable) -> bool` | True if a live entry was removed |
| | `__contains__(self, key: Hashable) -> bool` | |
| | `__len__(self) -> int` | Entries currently stored, which may include expired ones not yet purged |
| | `purge_expired(self) -> int` | Removes every expired entry; returns how many |
| | `clear(self) -> None` | Removes entries, keeps stats |
| | `stats(self) -> CacheStats` | |

### Required behaviour

1. `get` and `set` run in O(1) time regardless of how many entries are stored.
2. A successful `get` makes the entry the most recently used.
3. `set` on an existing key replaces the value, resets its expiry and makes it most recently used.
   It never counts as an eviction.
4. `set` of a new key when the cache is full evicts exactly one entry, the least recently used,
   and increments `evictions`.
5. An entry set at time `t` with ttl `x` is live while `clock() < t + x` and expired from
   `clock() >= t + x`.
6. `get` of an expired key returns `default`, removes the entry, and increments both `misses`
   and `expirations`.
7. `get` of a missing key returns `default` and increments `misses`. A live hit increments `hits`.
8. `in` does not change recency and does not change any counter. It returns False for an expired
   entry.
9. `delete` and `clear` do not change any counter.
10. Values may be any object, including `None`; a stored `None` is a hit.

### Example usage (expected results)

```text
t = FakeClock(start=0.0)
c = LRUTTLCache(capacity=2, default_ttl=10.0, clock=t)
c.set("a", 1); c.set("b", 2)
c.get("a")             -> 1
c.set("c", 3)          # evicts "b", the least recently used
c.get("b")             -> None
t.advance(10.0)
c.get("a")             -> None      # expired exactly at 10.0
c.set("d", 4, ttl=None)
t.advance(1_000_000)
c.get("d")             -> 4
c.stats()              -> CacheStats(hits=2, misses=2, evictions=1, expirations=1)
```

### Edge cases

- `capacity < 1`, or a ttl `<= 0`, raises `ValueError`.
- Capacity 1: every new key evicts the previous one.
- Unhashable keys raise `TypeError`.
- The fake clock going backwards must not crash the cache; write down what your cache does.
- A full cache whose least recently used entry is already expired: say in the note whether that
  removal counts as an eviction or an expiration, and test the choice.

### Allowed and banned

- Allowed: standard library only (`dataclasses`, `time`, `typing`).
- Banned: `functools.lru_cache`, `functools.cache`, `collections.OrderedDict`, `cachetools`, or any
  other ready-made cache or ordered container. Build the linked list and the map yourself.
- Allowed in the benchmark script only: `functools.lru_cache` as a comparison.

### Measure and report

- Operations per second for `get` hits, `get` misses and `set` with eviction, at 1k, 100k and
  1M entries. Compare with a plain `dict` and with `functools.lru_cache`.
- Hit rate against capacity (1%, 5%, 10%, 25% of the key space) for a Zipf-like key stream
  (exponent near 1.0) of 1M requests over 100k keys, and for a uniform stream of the same size.
- Memory per entry: total process memory growth divided by entry count at 1M entries.
- One paragraph: where this cache would sit in a cache-aside design, and what a stampede on an
  expired hot key would look like with it.

### References

- Kleppmann and Riccomini, *Designing Data-Intensive Applications*, 2nd ed., chapters on storage
  and caching.
- Python docs: "Data model" (`__hash__`, `__contains__`, `__len__`).
- Megiddo and Modha, "ARC: A Self-Tuning, Low Overhead Replacement Cache" (FAST 2003), for
  context on what LRU misses.
- Facebook engineering, "Scaling Memcache at Facebook" (NSDI 2013), sections on leases and
  thundering herds.

### Done when

- [ ] All ten behaviours, the example and the edge cases are pytest tests, and they pass.
- [ ] No banned import anywhere in `lru_ttl_cache.py`.
- [ ] Benchmarks run and the numbers are in `blocks/caching.md`.
- [ ] You can explain why both a map and a list are needed for O(1) eviction.

---

## 2 · hash_ring

Phase 1, week 4.

Goal: a consistent hash ring with virtual nodes, plus the numbers that show why it beats modulo
hashing when nodes come and go.

### Interface

| Name | Signature | Notes |
|---|---|---|
| `HashRing` | `__init__(self, vnodes: int = 100, hash_fn: Callable[[bytes], int] \| None = None) -> None` | `vnodes` per unit of weight |
| | `add_node(self, node: str, weight: int = 1) -> None` | A node with weight 2 gets twice the vnodes |
| | `remove_node(self, node: str) -> None` | |
| | `get_node(self, key: str) -> str` | |
| | `get_nodes(self, key: str, n: int) -> list[str]` | `n` distinct physical nodes, in ring order, for replication |
| | `nodes(self) -> list[str]` | Sorted names of physical nodes |
| | `__len__(self) -> int` | Number of physical nodes |
| `ModuloRouter` | `__init__(self, nodes: list[str]) -> None`; `get_node(self, key: str) -> str`; `add_node(self, node: str) -> None`; `remove_node(self, node: str) -> None` | The naive baseline: hash mod node count |
| `key_movement` | `(keys: Iterable[str], before: Callable[[str], str], after: Callable[[str], str]) -> float` | Fraction of keys whose node changed, 0.0 to 1.0 |
| `load_stddev` | `(keys: Iterable[str], route: Callable[[str], str], nodes: list[str]) -> float` | Standard deviation of keys per node divided by the mean (coefficient of variation) |

### Required behaviour

1. `get_node` returns the same node for the same key across separate Python processes and
   across runs. Test it by running a subprocess.
2. Adding a node only moves keys to the new node. No key moves between two old nodes.
3. Removing a node only moves keys that were on the removed node.
4. Removing a node and then adding it back restores the original mapping for every key.
5. Lookup time grows with the logarithm of total vnodes, not linearly. Show it with timings at
   10, 100 and 1,000 vnodes per node.
6. `get_nodes(key, n)` never returns the same physical node twice, and its first element equals
   `get_node(key)`.
7. With weights, a weight-2 node receives roughly twice the keys of a weight-1 node.
8. The mapping does not depend on the order in which nodes were added.

### Example usage (expected results)

```text
r = HashRing(vnodes=100)
for n in ["n1", "n2", "n3"]: r.add_node(n)
r.get_node("user:42")                -> one of "n1", "n2", "n3", the same every run
r.get_nodes("user:42", 3)            -> a permutation of ["n1", "n2", "n3"]
before = {k: r.get_node(k) for k in keys}
r.add_node("n4")
moved keys                           -> all now on "n4"
key_movement(keys, before.get, r.get_node)   -> close to 0.25
```

### Edge cases

- `get_node` on an empty ring raises `LookupError`.
- `get_nodes(key, n)` with `n` greater than the node count raises `ValueError`.
- Adding a node that already exists raises `ValueError`; removing an unknown node raises `KeyError`.
- `vnodes < 1` or `weight < 1` raises `ValueError`.
- Two vnodes hashing to the same ring position: decide a deterministic rule and test it with a
  `hash_fn` that forces collisions.
- Empty string and non-ASCII keys work.

### Allowed and banned

- Allowed: standard library (`hashlib`, `bisect`, `statistics`, `subprocess` in tests).
- Banned: `uhashring`, `hash_ring`, or any consistent hashing package.

### Measure and report

- Key movement when going from 10 to 11 nodes, and from 10 to 9, for 100k keys: ring vs modulo.
  Compare both with the value you derive on paper.
- Load coefficient of variation with 10 nodes and 100k keys for vnodes in
  1, 10, 50, 100, 200, 500, 1000. Plot or tabulate it.
- Lookup time (median of 100k lookups) and memory for the same vnode values.
- The vnode count you would pick for 10 nodes, and why.

### References

- Karger et al., "Consistent Hashing and Random Trees" (STOC 1997).
- DeCandia et al., "Dynamo: Amazon's Highly Available Key-value Store" (SOSP 2007), section 4.2.
- Lamping and Veach, "A Fast, Minimal Memory, Consistent Hash Algorithm" (jump hash, 2014), for
  a contrast.
- *Designing Data-Intensive Applications*, 2nd ed., the chapter on partitioning.

### Done when

- [ ] All behaviours and edge cases are tests and pass, including the cross-process test.
- [ ] Movement and balance tables are in `blocks/partitioning.md`.
- [ ] You can say in one sentence why modulo hashing moves almost every key.

---

## 3 · mini_queue

Phase 1, week 5.

Goal: a single-process, log-based message queue modelled on Kafka: topics split into partitions,
append-only segment files on disk, offsets, consumer groups with committed offsets,
at-least-once delivery, replay, and size-based retention. Everything survives a restart.

### Interface

| Name | Signature | Notes |
|---|---|---|
| `Record` | `@dataclass(frozen=True)` with `topic: str`, `partition: int`, `offset: int`, `timestamp: float`, `key: bytes \| None`, `value: bytes` | |
| `Broker` | `__init__(self, data_dir: str \| Path, segment_bytes: int = 1_048_576, retention_bytes: int \| None = None, fsync: bool = False, clock: Callable[[], float] = time.time) -> None` | Opening an existing `data_dir` recovers all state |
| | `create_topic(self, name: str, partitions: int) -> None` | |
| | `topics(self) -> dict[str, int]` | Topic name to partition count |
| | `produce(self, topic: str, value: bytes, key: bytes \| None = None) -> tuple[int, int]` | Returns `(partition, offset)` |
| | `read(self, topic: str, partition: int, offset: int, max_records: int = 100) -> list[Record]` | Low-level read, no group involved |
| | `log_start_offset(self, topic: str, partition: int) -> int` | Oldest offset still on disk |
| | `log_end_offset(self, topic: str, partition: int) -> int` | Offset the next record will get |
| | `committed(self, group: str, topic: str, partition: int) -> int \| None` | |
| | `enforce_retention(self) -> int` | Deletes old segments; returns how many |
| | `close(self) -> None` | |
| `Consumer` | `__init__(self, broker: Broker, group: str, topic: str) -> None` | Joins the group |
| | `assignment(self) -> list[int]` | Partitions this consumer owns now |
| | `poll(self, max_records: int = 100) -> list[Record]` | |
| | `commit(self) -> None` | Commits the position after the last polled record, per partition |
| | `seek(self, partition: int, offset: int) -> None` | Replay or skip |
| | `position(self, partition: int) -> int` | Next offset `poll` will return |
| | `close(self) -> None` | Leaves the group |

### Required behaviour

1. Offsets in each partition start at 0 and increase by 1 with no gaps.
2. Records with the same non-null key always go to the same partition, across restarts.
   Records without a key are spread across partitions in rotation.
3. Each partition is stored as one or more append-only segment files. Existing bytes are never
   rewritten. A new segment starts when the active one would exceed `segment_bytes`.
4. Each record on disk can be checked for corruption. On open, a partially written last record
   (simulate by appending random bytes or truncating the file) is detected and discarded; every
   complete record before it is kept.
5. After `close()` and a new `Broker` on the same directory, every record, every topic and every
   committed offset is back.
6. Consumers in the same group share a topic's partitions: each partition has exactly one owner
   in the group, and the split is as even as possible. When a consumer joins or closes, the
   partitions are reassigned.
7. A new owner of a partition starts from the group's committed offset. With no committed offset
   it starts from `log_start_offset`.
8. At-least-once: records polled but not committed are delivered again to whichever consumer
   owns that partition next, including after a restart. Committed records are not redelivered.
9. Different groups are independent: each reads every record.
10. `seek` lets a consumer re-read from any offset still on disk. Seeking outside
    `[log_start_offset, log_end_offset]` raises `ValueError`.
11. Retention: when a partition's total size exceeds `retention_bytes`, whole oldest segments are
    deleted until it does not. The active segment is never deleted. `log_start_offset` moves
    forward accordingly.
12. A committed offset that falls below `log_start_offset` after retention is treated as
    `log_start_offset` on the next poll, and this is logged.

### Example usage (expected results)

```text
b = Broker("/tmp/mq")
b.create_topic("orders", partitions=3)
b.produce("orders", b"o1", key=b"cust-7")   -> (p, 0)
b.produce("orders", b"o2", key=b"cust-7")   -> (p, 1)       # same p
c1 = Consumer(b, "billing", "orders")
c1.assignment()                             -> [0, 1, 2]
c2 = Consumer(b, "billing", "orders")
sorted(c1.assignment() + c2.assignment())   -> [0, 1, 2]    # no overlap
recs = c1.poll(); c1.close()                # polled, never committed
c2.poll()                                   -> includes the records c1 polled from its partitions
b.close(); b = Broker("/tmp/mq")
b.log_end_offset("orders", p)               -> 2
```

### Edge cases

- Producing to an unknown topic raises `KeyError`; creating an existing topic raises `ValueError`.
- `partitions < 1` raises `ValueError`. Empty `value` (`b""`) is a valid record.
- A single record larger than `segment_bytes` is still written, alone in its own segment.
- `poll` on an empty partition returns `[]` without blocking.
- A consumer whose partitions were all taken by others gets `[]` from `poll`.
- Two `Broker` objects on the same directory at once: refuse with an error rather than corrupt
  data.
- Topic names that are not safe as file names are rejected.

### Allowed and banned

- Allowed: standard library (`os`, `pathlib`, `struct`, `zlib`, `json`, `time`, `fcntl`).
- Banned: `kafka-python`, `confluent-kafka`, any broker client, `sqlite3`, `shelve`, `dbm`,
  `pickle`. The log format is yours.

### Measure and report

- Produce throughput (records per second) for 100-byte and 1 KB values, with `fsync` off and on.
- Consume throughput reading a 1 GB partition from the start.
- Same produce test with `data_dir` on the WSL Linux file system (`~/mq`) and on `/mnt/d`. Record
  the ratio.
- Recovery time on open for logs of 10 MB, 100 MB and 1 GB.
- Crash test: kill the process with `SIGKILL` in the middle of a produce-and-consume loop, restart,
  and count lost and duplicated records. Repeat 10 times.
- One paragraph: what the outbox pattern would add on top of this, and where idempotency keys
  belong when delivery is at-least-once.

### References

- Kreps, Narkhede and Rao, "Kafka: a Distributed Messaging System for Log Processing" (NetDB 2011).
- Jay Kreps, "The Log: What every software engineer should know about real-time data's unifying
  abstraction" (LinkedIn engineering blog, 2013).
- Apache Kafka documentation: "Design" section (persistence, offsets, consumer groups, log
  compaction) at kafka.apache.org.
- *Designing Data-Intensive Applications*, 2nd ed., the chapter on stream processing.
- Linux man pages: `fsync(2)`, `write(2)`.

### Done when

- [ ] All behaviours and edge cases are tests and pass, including a restart test and a torn-write
      test.
- [ ] The crash test shows zero lost committed records across 10 runs.
- [ ] Throughput, recovery and crash numbers are in `blocks/queues-and-logs.md`.
- [ ] You can explain why at-least-once plus idempotent consumers is the usual choice.

---

## 4 · rate_limiter

Phase 1, week 6. Reused by build 8.

Goal: three rate-limiting algorithms behind one interface, per key, with an injectable clock, and
a report that compares how each handles bursts.

### Interface

| Name | Signature | Notes |
|---|---|---|
| `Decision` | `@dataclass(frozen=True)` with `allowed: bool`, `remaining: int`, `retry_after: float` | `retry_after` is 0.0 when allowed |
| `RateLimiter` | `typing.Protocol` with `allow(self, key: str, cost: int = 1) -> Decision` and `prune(self, idle_seconds: float) -> int` | `prune` drops state for keys idle that long; returns how many |
| `TokenBucket` | `__init__(self, capacity: int, refill_per_sec: float, clock: Callable[[], float] = time.monotonic) -> None` | A new key starts full |
| `SlidingWindowLog` | `__init__(self, limit: int, window_sec: float, clock: Callable[[], float] = time.monotonic) -> None` | |
| `SlidingWindowCounter` | `__init__(self, limit: int, window_sec: float, clock: Callable[[], float] = time.monotonic) -> None` | Weighted estimate from current and previous fixed windows |
| `FixedWindow` | `__init__(self, limit: int, window_sec: float, clock: Callable[[], float] = time.monotonic) -> None` | Baseline for the comparison only |
| `make_limiter` | `(kind: Literal["token_bucket", "sliding_log", "sliding_counter", "fixed"], **params) -> RateLimiter` | |

### Required behaviour

1. Keys are independent: exhausting one key never affects another.
2. A denied request consumes nothing.
3. If a caller waits exactly `retry_after` seconds (and nothing else happens), the same request is
   allowed. `retry_after` is never larger than needed by more than a small tolerance you state.
4. Token bucket: allows a burst of up to `capacity`, then a sustained rate of `refill_per_sec`.
   Tokens never exceed `capacity`, however long a key is idle.
5. Sliding window log: at most `limit` cost units are allowed in any interval of length
   `window_sec`. The window is half-open: an event at time `t` no longer counts at `t + window_sec`.
6. Sliding window counter: memory per key is constant; it may admit slightly more or fewer than
   the exact log. Your report states the worst case you observed.
7. `remaining` is the number of cost units that could be allowed right now for that key.
8. All limiters are safe to call from many threads at once: under 8 threads making 10,000 calls on
   one key with a frozen clock, the number allowed equals exactly what the limit permits.
9. `prune` removes idle keys, and a pruned key behaves like a brand-new key afterwards.

### Example usage (expected results)

```text
t = FakeClock(0.0)
tb = TokenBucket(capacity=5, refill_per_sec=1.0, clock=t)
[tb.allow("k").allowed for _ in range(6)]  -> [True]*5 + [False]
tb.allow("k").retry_after                   -> 1.0
t.set(2.5)
[tb.allow("k").allowed for _ in range(3)]  -> [True, True, False]

t.set(0.0)
sl = SlidingWindowLog(limit=5, window_sec=10.0, clock=t)
five calls at t = 0, 1, 2, 3, 4             -> all allowed
t.set(5.0); sl.allow("k")                   -> Decision(allowed=False, remaining=0, retry_after=5.0)
t.set(10.0); sl.allow("k").allowed          -> True

t.set(0.0)
sc = SlidingWindowCounter(limit=10, window_sec=60.0, clock=t)
10 calls spread over [0, 60)                -> all allowed
t.set(90.0)
calls at t = 90                             -> 5 allowed, the 6th denied
```

### Edge cases

- `cost` larger than `capacity` or `limit`: always denied, and `retry_after` is `math.inf`.
- `cost < 1`, `capacity < 1`, `limit < 1`, or a non-positive rate or window raises `ValueError`.
- The clock going backwards must not grant extra tokens or crash.
- 1 million distinct keys: memory stays bounded once `prune` runs.

### Allowed and banned

- Allowed: standard library (`threading`, `time`, `collections.deque`, `math`, `dataclasses`).
- Banned: `limits`, `slowapi`, `ratelimit`, `pyrate-limiter`, or any rate-limiting package.

### Measure and report

- Burst test, all four algorithms with an equivalent limit (100 per 60 s): send 200 requests at
  t = 0, then 1 per second for 5 minutes. Record allowed counts per 10-second bucket.
- Boundary test: send `limit` requests just before a fixed-window boundary and `limit` just after.
  Record the most requests each algorithm allowed in any 60-second interval.
- Memory per key for each algorithm at 100k keys under steady traffic.
- `allow` calls per second, single thread and 8 threads.
- A short table: which algorithm you would pick for an API gateway, a login endpoint and an LLM
  token budget, and why.

### References

- Stripe engineering, "Scaling your API with rate limiters" (2017).
- Cloudflare blog, "How we built rate limiting capable of scaling to millions of domains" (2017),
  for the sliding window counter.
- RFC 6585, section 4 (status 429) and RFC 9110, section 10.2.3 (`Retry-After`).
- Alex Xu, *System Design Interview* vol. 1, the rate limiter chapter.

### Done when

- [ ] All behaviours, examples and edge cases are tests and pass with a fake clock and no sleeps.
- [ ] The burst and boundary tables are in `blocks/rate-limiting.md`.
- [ ] `llm_gateway.py` can import a limiter from this file without changes to it.

---

## 5 · two_tower_toy

Phase 3, week 3.

Goal: a small two-tower retrieval model on MovieLens 100K, trained with in-batch negatives,
evaluated with recall@10 against a popularity baseline, served by brute-force nearest-neighbour
search.

### Data

- Dataset: MovieLens 100K from GroupLens. Page: `https://grouplens.org/datasets/movielens/100k/`.
  File: `https://files.grouplens.org/datasets/movielens/ml-100k.zip` (about 5 MB; an `.md5`
  checksum sits next to it). 100,000 ratings, 943 users, 1,682 movies.
- Download it yourself and check the checksum. Keep it in `build/data/` and out of git.
- Licence: read the usage licence in the README inside the zip before you use it. It permits
  research use, asks you to cite Harper and Konstan (2015), and does not allow redistribution or
  commercial use without permission. Do not commit the data.
- Files you need: `u.data` (user, item, rating, timestamp, tab-separated), and optionally
  `u.user` and `u.item` for side features.
- Positives: ratings of 4 or 5. Split by time per user: each user's last 20% of positives (at
  least 1) go to test; the rest to train. Users with fewer than 5 positives are dropped. Record
  the resulting counts.

### Interface

| Name | Signature | Notes |
|---|---|---|
| `load_ratings` | `(path: Path) -> pd.DataFrame` | Columns `user`, `item`, `rating`, `ts` |
| `temporal_split` | `(df: pd.DataFrame, test_frac: float = 0.2, min_pos: int = 5) -> tuple[pd.DataFrame, pd.DataFrame]` | |
| `UserTower` | `nn.Module`; `__init__(self, n_users: int, dim: int)`; `forward(self, user_ids: torch.Tensor) -> torch.Tensor` | Output shape `(batch, dim)`, L2-normalised |
| `ItemTower` | `nn.Module`; `__init__(self, n_items: int, dim: int)`; `forward(self, item_ids: torch.Tensor) -> torch.Tensor` | Same |
| `train` | `(train_df: pd.DataFrame, dim: int = 32, epochs: int = 20, batch_size: int = 512, lr: float = 1e-3, temperature: float = 0.1, seed: int = 0) -> tuple[UserTower, ItemTower]` | |
| `popularity_scores` | `(train_df: pd.DataFrame) -> np.ndarray` | One score per item |
| `top_k` | `(user_vecs: np.ndarray, item_vecs: np.ndarray, k: int, exclude: dict[int, set[int]]) -> np.ndarray` | Brute force; shape `(n_users, k)` of item ids; excluded items never returned |
| `recall_at_k` | `(recs: np.ndarray, test: dict[int, set[int]], k: int = 10) -> float` | Mean over test users of hits divided by that user's test-item count |
| `main` | CLI: `python two_tower_toy.py --data build/data/ml-100k --dim 32 --epochs 20` | Prints recall@10 for both methods |

### Required behaviour

1. The loss treats every other item in the batch as a negative for each user (in-batch softmax
   with a temperature).
2. Items a user saw in train are excluded from that user's recommendations at evaluation.
3. The popularity baseline goes through the same `top_k` exclusion and the same `recall_at_k`.
4. A fixed `seed` gives the same recall to 4 decimal places on the same machine.
5. Training runs on CPU in under 5 minutes on a laptop.
6. Recall@10 of the two-tower model beats the popularity baseline. If it does not, the report
   says why and what you changed.
7. Item embeddings can be exported as a `float32` array of shape `(n_items, dim)` for build 6.

### Example usage (expected results)

```text
$ python two_tower_toy.py --data build/data/ml-100k --dim 32 --epochs 20 --seed 0
users: ... train positives: ... test positives: ...
popularity  recall@10 = 0.xxxx
two-tower   recall@10 = 0.xxxx   (higher than popularity)
```

### Edge cases

- Users or items that appear only in test: say how you handle them, and test it.
- A batch where the same item appears twice: decide whether it is a false negative and record the
  decision.
- `k` larger than the number of non-excluded items.

### Allowed and banned

- Allowed: `numpy`, `pandas`, `torch` (CPU wheels are enough).
- Banned: any recommender library (`implicit`, `lightfm`, `surprise`, `recbole`, TensorFlow
  Recommenders), and any ANN library.

### Measure and report

- Recall@10 for popularity and two-tower, with mean and spread over 3 seeds.
- Recall@10 for `dim` in 16, 32, 64 and `batch_size` in 128, 512, 2048. Note how batch size
  changes the number of negatives.
- Catalogue coverage: the fraction of items that appear in at least one user's top 10, both methods.
- Training time and brute-force `top_k` time for all users.
- Later (5b): the same evaluation with item search through your `IVFIndex`, recall@10 against
  brute force, at 3 `nprobe` values.

### References

- Covington, Adams and Sargin, "Deep Neural Networks for YouTube Recommendations" (RecSys 2016).
- Yi et al., "Sampling-Bias-Corrected Neural Modeling for Large Corpus Item Recommendations"
  (RecSys 2019), for in-batch negatives and the popularity correction.
- Harper and Konstan, "The MovieLens Datasets: History and Context", ACM TiiS 5(4), 2015.
- Aminian and Xu, *Machine Learning System Design Interview*, the video recommendation chapter.

### Done when

- [ ] Split, exclusion and recall functions have unit tests on a tiny hand-made DataFrame.
- [ ] The CLI prints both recalls; two-tower beats popularity, or the report explains why not.
- [ ] Numbers are in `cases/15-recommendations.md`, with how retrieval fits a two-stage design.
- [ ] 5b done after build 6.

---

## 6 · vector_index

Phase 4, week 4. Reused by builds 5b and 7.

Goal: an exact brute-force index in numpy, then an IVF index with your own k-means, and a measured
trade-off between recall and speed as `nprobe` changes.

### Interface

| Name | Signature | Notes |
|---|---|---|
| `Metric` | `Literal["cosine", "ip", "l2"]` | |
| `BruteForceIndex` | `__init__(self, dim: int, metric: Metric = "cosine") -> None` | |
| | `add(self, vectors: np.ndarray, ids: np.ndarray \| None = None) -> None` | `vectors` shape `(n, dim)`; ids default to insertion order |
| | `search(self, queries: np.ndarray, k: int) -> tuple[np.ndarray, np.ndarray]` | `(scores, ids)`, both shape `(nq, k)`, best first |
| | `__len__(self) -> int` | |
| | `save(self, path: Path) -> None`; `load(cls, path: Path) -> Self` (classmethod) | |
| `kmeans` | `(x: np.ndarray, k: int, iters: int = 25, seed: int = 0) -> np.ndarray` | Returns centroids, shape `(k, dim)` |
| `IVFIndex` | `__init__(self, dim: int, nlist: int, metric: Metric = "cosine", seed: int = 0) -> None` | |
| | `train(self, sample: np.ndarray) -> None`; `is_trained` property | |
| | `add(self, vectors: np.ndarray, ids: np.ndarray \| None = None) -> None` | |
| | `search(self, queries: np.ndarray, k: int, nprobe: int = 1) -> tuple[np.ndarray, np.ndarray]` | |
| | `save` / `load` as above | |
| `recall_at_k` | `(approx_ids: np.ndarray, exact_ids: np.ndarray, k: int) -> float` | Mean overlap fraction |

### Required behaviour

1. Brute force is exact: on random data its results match a slow reference you write in the test
   with plain Python loops.
2. Scores are ordered best first for every metric (highest for `cosine` and `ip`, lowest distance
   for `l2`). Ties are broken by smaller id.
3. With `nprobe == nlist`, `IVFIndex` returns exactly the brute-force results.
4. `add` before `train` raises `RuntimeError`. Vectors with the wrong `dim` raise `ValueError`.
5. `kmeans` never returns NaN centroids, including when a cluster becomes empty, and is
   deterministic for a given `seed`.
6. Custom ids are returned as given. Duplicate ids raise `ValueError`.
7. `save` then `load` gives identical search results.
8. Brute-force `search` on 100k vectors of dim 384 handles a batch of 1,000 queries without
   running out of memory on 8 GB of RAM.

### Example usage (expected results)

```text
x = rng.standard_normal((10_000, 64)).astype("float32")
bf = BruteForceIndex(64); bf.add(x)
s, i = bf.search(x[:5], k=1)
i[:, 0]                               -> [0, 1, 2, 3, 4]    # each vector finds itself
ivf = IVFIndex(64, nlist=100); ivf.train(x); ivf.add(x)
_, j = ivf.search(x[:100], k=10, nprobe=100)
recall_at_k(j, bf.search(x[:100], 10)[1], 10)   -> 1.0
```

### Edge cases

- Fewer than `k` vectors in the index (or in the probed lists): pad ids with `-1` and scores with
  the worst value for the metric.
- `nlist` larger than the training sample size raises `ValueError`.
- Zero vectors with `cosine`.
- A single query passed as shape `(dim,)`: accept it or reject it, and test the choice.
- An empty index returns all `-1`.

### Allowed and banned

- Allowed: `numpy`. `time` and `tracemalloc` for measurement.
- Banned: `faiss`, `hnswlib`, `annoy`, `scann`, `usearch`, `sklearn.neighbors`,
  `sklearn.cluster` (including `KMeans`), `scipy.cluster`, `scipy.spatial`.

### Measure and report

Use three datasets: 100k random Gaussian vectors (dim 128), 100k clustered vectors (dim 128, you
choose how), and real embeddings (item vectors from build 5 or chunk vectors from build 7).

- For `nlist` near the square root of `n`, and `nprobe` in 1, 2, 4, 8, 16, 32, 64: recall@10
  against brute force, queries per second, and the fraction of vectors scanned per query.
- The same at two other `nlist` values.
- Index build time (k-means training plus adding) and memory, compared with brute force.
- The smallest `nprobe` that reaches recall@10 of 0.95 on each dataset, and why random data is
  harder.
- One paragraph comparing IVF with HNSW from the reading: memory, build time, update cost.

### References

- Jégou, Douze and Schmid, "Product Quantization for Nearest Neighbor Search" (IEEE TPAMI 2011),
  the IVF section.
- Douze et al., "The Faiss library" (arXiv 2401.08281, 2024).
- Arthur and Vassilvitskii, "k-means++: The Advantages of Careful Seeding" (SODA 2007).
- Malkov and Yashunin, "Efficient and robust approximate nearest neighbor search using
  Hierarchical Navigable Small World graphs" (IEEE TPAMI 2018).
- Aumüller, Bernhardsson and Faithfull, "ANN-Benchmarks" (Information Systems 2020).

### Done when

- [ ] All behaviours and edge cases are tests and pass.
- [ ] The recall and QPS table for each dataset is in `blocks/vector-indexes.md`.
- [ ] Build 5b and build 7 import this file unchanged.

---

## 7 · rag_local

Phase 4, week 4.

Goal: retrieval over your own bash handbook with markdown-aware chunks, local embeddings stored in
your `vector_index.py`, your own BM25, hybrid fusion, and answers that cite file and heading. A
20-question golden set measures retrieval.

### Corpus and model

- Corpus: `/mnt/d/AdoptXP/bash/*.md` (on Windows, `D:\AdoptXP\bash`).
- Embedding model: `sentence-transformers/all-MiniLM-L6-v2` on Hugging Face (384 dimensions,
  inputs truncated at 256 word pieces, Apache-2.0, about 23M parameters). Runs on CPU. You may
  compare a second model later; record its name, size and licence.
- Generation is optional. Without it, the output is ranked passages with citations. With it, use
  a small local model behind an OpenAI-compatible endpoint:
  - Ollama: install inside WSL with the script from `docs.ollama.com/linux`; the endpoint is
    `http://localhost:11434/v1/chat/completions`; any placeholder API key works locally.
  - llama.cpp: `llama-server` serves an OpenAI-compatible chat endpoint; check port and flags in
    the server README in the llama.cpp repository before use.
  - Pick a model under 2B parameters from the Ollama library and record its name and size.

### Interface

| Name | Signature | Notes |
|---|---|---|
| `Chunk` | `@dataclass(frozen=True)` with `chunk_id: str`, `file: str`, `headings: tuple[str, ...]`, `text: str`, `start_line: int`, `end_line: int` | `headings` is the path, e.g. `("Disk storage", "df and du")` |
| `chunk_markdown` | `(path: Path, max_words: int = 200, overlap_words: int = 30) -> list[Chunk]` | Size counted in whitespace-separated words |
| `tokenize` | `(text: str) -> list[str]` | Used by BM25 |
| `BM25` | `__init__(self, k1: float = 1.2, b: float = 0.75) -> None`; `fit(self, docs: list[str]) -> None`; `search(self, query: str, k: int) -> list[tuple[int, float]]` | Returns `(doc index, score)` best first |
| `Embedder` | `__init__(self, model_name: str = "sentence-transformers/all-MiniLM-L6-v2") -> None`; `encode(self, texts: list[str]) -> np.ndarray` | `float32`, shape `(n, 384)`, unit length |
| `rrf` | `(rankings: list[list[str]], k: int = 60) -> list[tuple[str, float]]` | Reciprocal rank fusion over chunk ids |
| `Hit` | `@dataclass` with `chunk: Chunk`, `score: float`, `bm25_rank: int \| None`, `dense_rank: int \| None` | |
| `RagIndex` | `build(self, paths: list[Path], index_dir: Path) -> None`; `load(cls, index_dir: Path) -> Self`; `search(self, query: str, k: int = 5, mode: Literal["bm25", "dense", "hybrid"] = "hybrid") -> list[Hit]` | Vectors live in your `BruteForceIndex` or `IVFIndex` |
| `Answer` | `@dataclass` with `text: str \| None`, `hits: list[Hit]`, `citations: list[str]` | |
| `answer` | `(index: RagIndex, query: str, k: int = 5, generate: bool = False, base_url: str \| None = None, model: str \| None = None) -> Answer` | |
| CLI | `python rag_local.py index`; `python rag_local.py ask "<question>" [--mode hybrid] [--k 5] [--generate]`; `python rag_local.py eval golden.jsonl` | |

### Required behaviour

1. A chunk never contains text from two different sections. Every chunk records the full heading
   path above it.
2. A fenced code block is never split across chunks unless it alone exceeds `max_words`; then the
   split happens on line boundaries and each part is still marked as code.
3. `start_line` and `end_line` point to the real lines in the source file (1-based, inclusive).
4. Chunk ids are stable: re-indexing unchanged files gives the same ids.
5. `index` stores chunks, BM25 state and vectors under `index_dir`; `ask` loads them without
   re-embedding. Re-running `index` re-embeds only files whose content changed.
6. BM25 follows the Okapi BM25 formula with `k1` and `b`; scores match a hand-computed value on a
   three-document test corpus.
7. `hybrid` fuses the BM25 and dense rankings with reciprocal rank fusion (`k = 60` by default).
8. Every printed result shows a citation in the form `file.md § Heading > Subheading (lines a-b)`.
9. With `--generate`, the prompt contains only retrieved passages and the question; the answer
   cites passages by their citation string; if no passage is relevant the answer says the
   handbook does not cover it. If the model endpoint is down, `ask` falls back to ranked passages
   and says so.
10. `eval` reads a JSONL golden set and prints hit rate at 1, 3 and 5 for each mode.

### Golden set

Write `build/golden.jsonl` yourself, 20 lines, each with `question`, `expected_file` and
`expected_heading` (or `null` when the handbook has no answer).

- 8 questions with exact keywords from the handbook (a command or a flag).
- 8 paraphrased questions that share few words with the answer.
- 4 questions the handbook does not answer.

Hit rate at k: among answerable questions, the fraction where a chunk from the expected file and
heading appears in the top k. For unanswerable questions, report separately what the top score
was, so you can pick a "not covered" threshold.

### Example usage (expected results)

```text
$ python rag_local.py index
indexed 19 files, N chunks, dim 384, in X s
$ python rag_local.py ask "how do I see which folders use the most disk space" --k 3
1  05-disk-storage.md § ... (lines a-b)   score ...
2  ...
$ python rag_local.py eval golden.jsonl
mode     hit@1  hit@3  hit@5
bm25     ...
dense    ...
hybrid   ...
```

### Edge cases

- A file with no headings, a heading with no body, and headings that skip levels.
- `#` characters inside code fences are not headings.
- An empty query or a query of only stop words.
- A query term absent from every document.
- Non-ASCII text.

### Allowed and banned

- Allowed: `sentence-transformers` (and the `torch` it installs), `numpy`, your
  `vector_index.py`, `httpx` or `requests` for the generation call, standard library.
- Banned: `rank_bm25`, `bm25s`, LangChain, LlamaIndex, Haystack, `chromadb`, `qdrant-client`,
  `faiss`, any vector database, any text splitter or markdown chunking package.

### Measure and report

- Number of chunks and mean, median and max chunk size in words.
- Hit rate at 1, 3 and 5 for `bm25`, `dense` and `hybrid`.
- The same for `max_words` of 100, 200 and 400, and with and without the heading path included in
  the embedded text.
- Index build time, query latency (p50 and p95 over the golden set) for each mode, and with
  generation on: time to first token and total time.
- Two questions where hybrid won and two where it lost, with the reason.

### References

- Lewis et al., "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks" (NeurIPS 2020).
- Robertson and Zaragoza, "The Probabilistic Relevance Framework: BM25 and Beyond" (Foundations
  and Trends in IR, 2009).
- Cormack, Clarke and Buettcher, "Reciprocal Rank Fusion outperforms Condorcet and individual
  Rank Learning Methods" (SIGIR 2009).
- Reimers and Gurevych, "Sentence-BERT" (EMNLP 2019); sbert.net documentation.
- Ollama docs, "OpenAI compatibility" at `docs.ollama.com`.

### Done when

- [ ] Chunker, tokenizer, BM25 and RRF have unit tests, including the hand-computed BM25 score.
- [ ] `index`, `ask` and `eval` work from a fresh shell in WSL.
- [ ] `golden.jsonl` has 20 questions you wrote, and the results table is in
      `cases/20-rag-document-search.md`.
- [ ] No banned import.

---

## 8 · llm_gateway

Phase 4, week 7.

Goal: one HTTP service in front of one or more OpenAI-compatible backends with per-key rate
limits, timeouts, retries with backoff and jitter, fallback, an exact-match cache, streaming
pass-through and structured logs, then a load test.

### Backends

- A stub backend you write as a subcommand of the same file (below). All tests use it.
- Ollama: `http://localhost:11434/v1`, path `/v1/chat/completions`, streaming supported.
- vLLM (needs a supported GPU): `vllm serve <model>` starts an OpenAI-compatible server; the docs'
  examples use `http://localhost:8000/v1`. Check the current flags in the vLLM docs,
  "OpenAI-Compatible Server".

### Interface

HTTP, served by the gateway:

| Method and path | Behaviour |
|---|---|
| `POST /v1/chat/completions` | Same request and response body as the OpenAI chat completions API; `"stream": true` returns server-sent events |
| `GET /v1/models` | Models from all configured backends, de-duplicated |
| `GET /healthz` | `200 {"status": "ok"}` |
| `GET /stats` | JSON counters: requests, cache hits, retries, fallbacks, 429s, errors per backend |

Request header `Authorization: Bearer <gateway key>`. Response headers on every reply:
`X-Request-Id`, `X-Backend`, `X-Cache` (`HIT`, `MISS` or `BYPASS`), `X-RateLimit-Remaining`; plus
`Retry-After` on 429.

Python:

| Name | Signature | Notes |
|---|---|---|
| `BackendConfig` | dataclass: `name: str`, `base_url: str`, `models: list[str]`, `connect_timeout: float`, `read_timeout: float`, `max_attempts: int` | |
| `GatewayConfig` | dataclass: `backends: list[BackendConfig]`, `keys: dict[str, KeyConfig]`, `cache_capacity: int`, `cache_ttl: float`, `backoff_base: float`, `backoff_cap: float`, `deadline: float` | `KeyConfig` holds tenant name and limiter params |
| `load_config` | `(path: Path) -> GatewayConfig` | TOML, read with `tomllib` |
| `create_app` | `(config: GatewayConfig, clock: Callable[[], float] = time.monotonic, rng: random.Random \| None = None) -> FastAPI` | |
| `backoff_delay` | `(attempt: int, base: float, cap: float, rng: random.Random) -> float` | Exponential with full jitter |
| `cache_key` | `(tenant: str, body: dict) -> str` | |
| CLI | `python llm_gateway.py serve --config gateway.toml --port 8080`; `python llm_gateway.py stub --port 9001 --latency-ms 200 --fail-rate 0.0 --fail-status 503` | |

The stub answers `POST /v1/chat/completions` with a fixed reply and a `usage` block, waits
`--latency-ms`, fails a `--fail-rate` fraction of requests with `--fail-status`, and with
`"stream": true` sends a configurable number of chunks with a delay between them and ends with
`data: [DONE]`.

### Required behaviour

1. Missing or unknown key: `401` with an OpenAI-style error body. The raw key never appears in
   logs.
2. Each key has its own limiter from `rate_limiter.py`. Over the limit: `429` with `Retry-After`
   (whole seconds, rounded up). Cache hits count against the limit.
3. Each backend call has a connect timeout and a read timeout. The whole request has a `deadline`
   that retries and fallback never exceed; when it is exceeded the client gets `504`.
4. Retries happen on connection errors, timeouts, `429`, `500`, `502`, `503` and `504`, and never
   on other `4xx`. The delay follows `backoff_delay`; a backend `Retry-After` is honoured up to
   `backoff_cap`.
5. When the first backend for a model has used its attempts, the next backend that serves the
   model is tried. `X-Backend` names the one that answered. If all fail, the client gets `502`
   with the last error.
6. Cache: only successful non-streaming responses are stored, in your `LRUTTLCache`. Keys are
   scoped to the tenant, and two bodies that differ only in JSON key order share an entry.
   `Cache-Control: no-cache` on the request skips the read and writes nothing (`X-Cache: BYPASS`).
7. Streaming: chunks are forwarded as they arrive, never buffered whole. Retry and fallback happen
   only before the first byte reaches the client. A backend failure after that ends the stream
   with one SSE error event.
8. If the client disconnects mid-stream, the backend request is cancelled.
9. One JSON log line per request with: timestamp, request id, tenant, model, backend, attempts,
   status, cache result, latency in ms, time to first byte in ms for streams, prompt tokens and
   completion tokens (from `usage` when the backend reports it, otherwise null). No message
   content.
10. An incoming `X-Request-Id` is kept; otherwise one is generated. It is sent to the backend and
    returned to the client.
11. The cache and limiter calls never block the event loop for longer than a few milliseconds.

### Example usage (expected results)

```text
$ python llm_gateway.py stub --port 9001 &
$ python llm_gateway.py serve --config gateway.toml --port 8080 &
POST /v1/chat/completions, key k1, same body twice
  first   -> 200, X-Cache: MISS, X-Backend: stub-a
  second  -> 200, X-Cache: HIT, latency well under the stub's 200 ms
stub-a started with --fail-rate 1.0, stub-b healthy
  request -> 200, X-Backend: stub-b; the log line shows attempts = max_attempts + 1
key k2 limited to 5 per minute, 6 rapid requests
  sixth   -> 429, Retry-After: 12 (or whatever your limiter says, rounded up)
no Authorization header
  request -> 401
```

### Edge cases

- Invalid JSON or a body without `model` or `messages`: `400`, no backend call.
- A model no backend serves: `404`.
- A backend that returns `200` with a body that is not valid JSON: treated as a `502`-class
  failure and retried.
- A backend that hangs after sending headers: the read timeout fires.
- Two identical requests arriving at once with an empty cache: note in the case doc whether both
  go to the backend, and what you would do about it.
- `backoff_delay` with a seeded `rng` is reproducible and never exceeds `backoff_cap`.

### Allowed and banned

- Allowed: `fastapi`, `uvicorn`, `httpx`, `pydantic`, standard library (`tomllib`, `logging`,
  `json`, `uuid`, `asyncio`). Your `rate_limiter.py` and `lru_ttl_cache.py`, imported, not copied.
  `pytest-asyncio` or FastAPI's test client for tests.
- Banned: `litellm`, any gateway or proxy package, `tenacity`, `backoff`, `stamina`, `slowapi`,
  `limits`, `cachetools`, `aiocache`, the `openai` package inside the gateway (allowed in a
  separate client script).

### Load test plan with hey

Install with `sudo apt install hey` (in Ubuntu universe since 22.04) or a binary from
`github.com/rakyll/hey`. A typical run:
`hey -z 30s -c 50 -m POST -T application/json -H "Authorization: Bearer k1" -D body.json http://127.0.0.1:8080/v1/chat/completions`.
`hey` does not measure streaming well; measure time to first byte for streams with a small
`httpx` client script.

| # | Scenario | Setup | Record |
|---|---|---|---|
| 1 | Cache hit path | Same body, high limit, warm cache | RPS, p50, p95, p99 |
| 2 | Cache miss path | Add `-H "Cache-Control: no-cache"`, stub latency 200 ms | RPS, p50, p95, p99, gateway overhead over 200 ms |
| 3 | Concurrency sweep | Scenario 2 with `-c` 1, 10, 50, 200 | Where p99 bends |
| 4 | Rate limiting | One key at 10/s, `-q` set to send about 3x that | 200 vs 429 counts against the configured limit |
| 5 | Failures | Stub `--fail-rate 0.3` | Success rate, retries per request from logs, p99 change |
| 6 | Fallback | Stop stub-a halfway through a 60 s run | Error count during the switch, time to recover |
| 7 | Streaming | 20 concurrent streams, your client script | Time to first byte p50 and p95, via gateway vs direct |

### Measure and report

- The table above, filled in, with machine details.
- Gateway overhead per request (gateway latency minus direct-to-stub latency) at p50 and p99.
- Cache hit rate for a replay of 1,000 requests drawn from 100 distinct prompts.
- With a real Ollama model: prompt and completion tokens per second from the logs.
- A diagram of the gateway for `cases/21-llm-gateway.md` and the three failure modes you saw.

### References

- Marc Brooker, "Exponential Backoff And Jitter" (AWS Architecture Blog, 2015) and "Timeouts,
  retries and backoff with jitter" (Amazon Builders' Library).
- Google, *Site Reliability Engineering*, chapters "Handling Overload" and "Addressing Cascading
  Failures".
- OpenAI API reference: chat completions and streaming (the request and SSE formats that the
  compatible servers follow).
- Ollama docs, "OpenAI compatibility"; vLLM docs, "OpenAI-Compatible Server".
- MDN, "Using server-sent events"; RFC 9110 (`Retry-After`), RFC 6585 (`429`).
- FastAPI docs: `StreamingResponse` and middleware; HTTPX docs: timeouts and async streaming.

### Done when

- [ ] Every behaviour and edge case has a test against the stub, with no real model needed.
- [ ] `rate_limiter.py` and `lru_ttl_cache.py` are imported unchanged.
- [ ] The load test table and overhead numbers are in `cases/21-llm-gateway.md`.
- [ ] The gateway has run in front of a real local model at least once, with token counts in the
      logs.
