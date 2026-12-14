# Case briefs

Briefs for the 24 design cases in [PLAN.md](../PLAN.md). Each brief gives the prompt and the
numbers to assume. The answer material is folded away.

## How to use

1. Read the prompt, the assumptions and the clarifying questions. Nothing else.
2. Copy [TEMPLATE.md](../TEMPLATE.md) to `cases/NN-name.md` and set a 45-minute timer.
3. Design the whole case: requirements, estimates, API, data, high level, deep dives, failure modes.
4. Only when the timer ends, open "Check after you design" and compare.
5. Write every gap into "What I missed" in your case doc, in your own words.
6. Press Done on the case in the dashboard; it comes back for a re-design after 1, 3, 7, 14, 30 and 60 days. Re-design from a
   blank page, not from your old doc.

The check lists are not the only right answers. If your design differs, you should be able to
say why, with a number or a trade-off.

## Index

| # | Case | Phase | The hard part |
|---|---|---|---|
| 01 | URL shortener | 2 · Classic | ID generation, caching reads, analytics |
| 02 | Rate limiter (distributed) | 2 · Classic | Shared counters, clock edges, fairness |
| 03 | Key-value store | 2 · Classic | Partitioning, replication, quorum reads and writes |
| 04 | News feed | 2 · Classic | Fan-out on write vs read, celebrities, ranking hooks |
| 05 | Chat system | 2 · Classic | WebSocket fan-out, presence, ordering, offline delivery |
| 06 | Notification system | 2 · Classic | Multiple channels, retries, deduplication, user preferences |
| 07 | Web crawler | 2 · Classic | Politeness, deduplication, frontier queue, scale |
| 08 | Search autocomplete | 2 · Classic | Trie vs prefix index, ranking, freshness |
| 09 | File storage and sync | 2 · Classic | Chunking, deduplication, metadata, conflicts |
| 10 | Video streaming | 2 · Classic | Transcoding pipeline, adaptive bitrate, CDN |
| 11 | Distributed job scheduler | 2 · Classic | Exactly-once illusions, leases, retries, cron at scale |
| 12 | Payments-style ledger | 2 · Classic | Idempotency keys, double-entry, reconciliation |
| 13 | Spam / content moderation | 3 · ML | Problem framing, metrics, labels, leakage |
| 14 | Fraud detection | 3 · ML | Real-time features, delayed labels, class imbalance |
| 15 | Video / feed recommendations | 3 · ML | Two-stage retrieval and ranking at scale |
| 16 | Product search | 3 · ML | Query understanding, learning to rank, latency |
| 17 | Ads ranking | 3 · ML | CTR prediction, calibration, feedback loops |
| 18 | ETA prediction | 3 · ML | Real-time features, serving, drift and retraining |
| 19 | LLM inference service | 4 · LLM | Batching, KV memory, autoscaling GPUs, SLOs |
| 20 | Enterprise document search with RAG | 4 · LLM | Ingestion at scale, permissions per document, freshness, citations |
| 21 | LLM gateway | 4 · LLM | Routing, fallbacks, quotas, caching, observability across providers |
| 22 | Customer-support chatbot | 4 · LLM | Retrieval + tools + handoff to humans, evals, guardrails |
| 23 | Code completion service | 4 · LLM | Latency budget under 200 ms, context building, caching |
| 24 | Eval and fine-tuning platform | 4 · LLM | Datasets, versioning, regression gates, rollout |

Conventions: 1 day ≈ 86,400 s (round to 10^5 in your head). Peak = average × the factor given.
GB = 10^9 bytes, GiB = 2^30 bytes. For GPU cases assume H100 80 GB, about 3.35 TB/s memory
bandwidth, and an effective 500 TFLOP/s bf16 for large prefill batches unless the case says otherwise.

---

## 01 · URL shortener

**Prompt.** Design a service like bit.ly. A user submits a long URL and gets a short one. Anyone
who opens the short URL is redirected to the long one. Owners want click counts.

**Assume.**
- 100M new short URLs per day; read:write 10:1; peak = 2× average
- Keep URLs for 10 years; about 100 bytes per record
- Redirect p99 < 50 ms inside a region; 99.99% availability for redirects

**Clarify.**
- Custom aliases? Expiry? Can a link be edited or deleted?
- 301 or 302? (Affects whether analytics see every click.)
- Same long URL from two users: same short code or different?
- How fresh must click counts be: seconds, or an hour?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
writes      100M / 86,400        ≈ 1,160 /s      peak ≈ 2,300 /s
reads       10 × 1,160           ≈ 11,600 /s     peak ≈ 23,000 /s
records     100M × 365 × 10      = 365B
storage     365B × 100 B         = 36.5 TB (before replication)
code length 62^6 ≈ 5.7 × 10^10 < 365B; 62^7 ≈ 3.5 × 10^12 > 365B  → 7 base62 chars
cache       1B reads/day; hold 20% hot × 500 B per entry ≈ 100 GB → fits a small cache cluster
```

**Core components.** Stateless API behind L7 load balancer · ID generator · KV store (code →
long URL) · read-through cache (Redis/Memcached) · click event stream (Kafka) · analytics
aggregator into an OLAP store.

**Deep dives.**
1. ID generation. Hash + truncate (collisions, needs check-and-retry) vs counter + base62
   (predictable, needs a distributed counter) vs pre-generated key ranges handed to each server
   (no coordination per request, wastes a few IDs on crash). Ranges or a Snowflake-style ID are
   the usual choice.
2. Redirect path. 301 is cached by browsers (less load, lost analytics); 302 keeps every click
   visible. Cache-aside with TTL; hot keys replicated; negative caching for unknown codes.
3. Analytics. Write clicks to a log, aggregate asynchronously (streaming counts per minute), never
   update a counter row in the redirect path.

**Failure modes.** Cache cluster loss sends 23K/s straight to the DB (stampede: request
coalescing, warm-up). ID range service down (servers keep their current range). Abuse: phishing
links, enumeration of sequential codes (rate limits, URL scanning, non-sequential codes).

**Common misses.** Not doing the 62^n check. Putting analytics writes on the redirect path.
Forgetting that reads are the hot path and writes are cheap. No abuse or expiry story.

</details>

---

## 02 · Rate limiter (distributed)

**Prompt.** Design a rate limiter that sits in an API gateway in front of many services. Limits
are per API key and per endpoint, for example 100 requests per minute. Over-limit calls get HTTP
429.

**Assume.**
- 1M requests/s at peak across 50 gateway nodes in one region
- 10M active API keys; rules change a few times a day
- Added latency p99 < 2 ms; the limiter must not take the API down

**Clarify.**
- Hard limit or soft (a small overshoot is fine)?
- Per key, per IP, per user, per endpoint, or combinations?
- Single region or global limits?
- Should clients see remaining quota (`X-RateLimit-Remaining`, `Retry-After`)?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
counter state  10M keys × ~100 B         ≈ 1 GB  → fits in memory
store ops      1M req/s × 1 atomic op     = 1M ops/s
Redis shards   ~100K ops/s per shard (rule of thumb) → ≥ 10 shards, more for headroom
```

**Core components.** Gateway middleware · rule store with push to gateways · sharded counter store
(Redis cluster, keyed by `key:endpoint`) · atomic check-and-update (Lua script or INCR + EXPIRE) ·
metrics on allowed/denied.

**Deep dives.**
1. Algorithm. Token bucket (allows bursts, two numbers per key) vs leaky bucket (smooth output)
   vs fixed window (cheap, double burst at window edge) vs sliding log (exact, memory per request)
   vs sliding window counter (weighted previous + current window, close to exact, cheap). Token
   bucket or sliding window counter is the usual pick.
2. Shared counters. Central store per request (accurate, adds a network hop) vs local counters
   synced every N ms (fast, can overshoot by nodes × sync interval). Race conditions need an atomic
   read-modify-write, not GET then SET.
3. Clock edges and fairness. Use the store's clock, not 50 gateway clocks. Window edges allow
   2× burst with fixed windows. One noisy key on one shard creates a hot shard.

**Failure modes.** Counter store down: fail open (availability) or fail closed (protection); usually
fail open with a local fallback limit. Hot keys. Rule push lag. Clients retrying on 429 without
backoff.

**Common misses.** Non-atomic increment. No decision on fail open vs closed. No headers telling
clients when to retry. Forgetting that the limiter itself needs capacity planning.

</details>

---

## 03 · Key-value store

**Prompt.** Design a distributed key-value store with `put(key, value)` and `get(key)`. It should
scale horizontally and keep working when some nodes fail.

**Assume.**
- 10 TB of data; values about 1 KB; keys < 256 B
- 100K reads/s and 20K writes/s at peak
- Replication factor 3; nodes hold 2 TB usable each; p99 read < 10 ms

**Clarify.**
- Strong or eventual consistency? Can the caller tune it per request?
- Is availability during a network partition more important than consistency?
- Value size limits? Range scans or only point lookups?
- Single data center or several?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
keys        10 TB / 1 KB            = 10B
raw storage 10 TB × 3 replicas      = 30 TB
nodes       30 TB / 2 TB            = 15, plus ~30% headroom → ~20 nodes
per node    100K reads / 20 nodes   ≈ 5K reads/s (quorum reads touch 2 replicas → ~10K)
```

**Core components.** Consistent-hash ring with virtual nodes · replication to the next N nodes ·
coordinator per request · gossip membership and failure detection · LSM storage engine
(commit log, memtable, SSTables, Bloom filters, compaction) · anti-entropy with Merkle trees.

**Deep dives.**
1. Quorums. N=3, W=2, R=2 gives R + W > N (read sees the latest acknowledged write, if no
   sloppy quorum). W=1/R=1 is faster but stale. Sloppy quorum + hinted handoff keeps writes
   available during failures at the cost of the overlap guarantee.
2. Conflicts. Last-write-wins by timestamp (simple, loses writes under clock skew) vs vector
   clocks (keep siblings, client merges) vs CRDTs for specific types.
3. Storage engine. LSM tree (fast writes, compaction cost, read amplification reduced by Bloom
   filters) vs B-tree (fast reads, in-place updates). Write-heavy KV stores usually choose LSM.

**Failure modes.** Node down (hinted handoff, then read repair and anti-entropy). Network
partition (CAP choice). Hot partition (split vnodes, cache). Compaction stalls raising p99.
Adding nodes moves only ~1/n of keys with consistent hashing.

**Common misses.** No answer for conflict resolution. Saying "strongly consistent and always
available". Forgetting failure detection and membership. No storage engine discussion.

</details>

---

## 04 · News feed

**Prompt.** Design the home feed of a social network. Users follow others and see recent posts from
the people they follow, newest or best first. Posting should feel instant.

**Assume.**
- 300M DAU; each opens the feed 10 times a day; peak = 2× average
- 60M new posts per day; average 200 followers; a few accounts have 50M+ followers
- Feed load p99 < 200 ms; a new post visible to followers within a few seconds

**Clarify.**
- Chronological or ranked?
- Text only, or media? Media served from a CDN?
- How far back can users scroll?
- Does unfollow have to remove posts immediately?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
feed reads   300M × 10 / 86,400     ≈ 34,700 /s     peak ≈ 70K /s
posts        60M / 86,400           ≈ 690 /s
fan-out      60M × 200 / 86,400     ≈ 139K feed inserts /s
feed cache   300M users × 500 post IDs × 8 B ≈ 1.2 TB in a cache cluster
```

**Core components.** Post service + post store · social graph store · fan-out workers fed by a
queue · per-user feed cache (list of post IDs) · feed service that hydrates IDs into posts, users,
counts · ranking service · media on blob storage + CDN.

**Deep dives.**
1. Fan-out on write (push: fast reads, expensive for celebrities, wasted on inactive users) vs on
   read (pull: cheap writes, slow reads) vs hybrid: push for normal accounts, pull celebrity posts
   at read time and merge.
2. Ranking hook. Fetch a few hundred candidates from the feed cache, score with a model, return
   top 20. Keep ranking separate from storage.
3. Pagination and hydration. Cursor by post ID or time, not offset. Hydrate with multi-get from
   caches; counts (likes) can be approximate and slightly stale.

**Failure modes.** Fan-out backlog after a celebrity post (queue lag alerts, the hybrid model).
Feed cache loss (rebuild on read from the graph + posts). Thundering herd on a viral post (cache
hot keys locally).

**Common misses.** Not quantifying the celebrity problem. Fanning out to inactive users. Using
offset pagination. Mixing ranking logic into the storage path.

</details>

---

## 05 · Chat system

**Prompt.** Design a chat app with one-to-one and group chats (up to 500 members), online presence
and delivery to offline users when they come back.

**Assume.**
- 50M DAU; 40 messages sent per user per day; peak = 3× average
- Average message 100 bytes; keep history forever
- Peak concurrent connections 10M; one server holds about 100K connections
- Delivery to an online recipient p99 < 500 ms

**Clarify.**
- Message ordering per chat required? Read receipts? Typing indicators?
- Multiple devices per user?
- End-to-end encryption in scope?
- Media messages, or text only?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
messages   50M × 40 = 2B /day → 23K /s     peak ≈ 70K /s
storage    2B × 100 B = 200 GB /day → 73 TB /year (before replication and indexes)
servers    10M connections / 100K per server = 100 chat servers (+ headroom)
```

**Core components.** WebSocket chat servers (stateful) · session registry (user → server) · message
service + store (wide-column such as Cassandra, partitioned by chat ID) · per-chat sequence IDs ·
presence service with heartbeats · push notification service for offline users · stateless HTTP
API for login, history, profiles.

**Deep dives.**
1. Ordering. Server-assigned per-chat monotonic sequence (single writer per chat or a counter in
   the store) vs client timestamps (skew). Global ordering is not needed; per-chat is.
2. Delivery. Message persisted before ack to sender; then routed to recipients' servers via the
   registry or a pub/sub layer. Offline users: store, push notify, sync from last seen sequence on
   reconnect. At-least-once delivery + client dedup by message ID.
3. Presence. Heartbeats every N seconds, mark offline after a timeout; fan out presence only to
   friends who are online, and batch it. Large groups: lazy presence.

**Failure modes.** Chat server crash drops 100K connections (clients reconnect with jitter, resync
by sequence). Registry stale. Hot group chats. Reconnect storms after a deploy.

**Common misses.** Acking before persisting. No resync protocol after disconnect. Presence fan-out
cost ignored. Treating chat servers as stateless.

</details>

---

## 06 · Notification system

**Prompt.** Design a service that other teams call to send notifications by push (iOS, Android),
SMS and email. It must respect user preferences and never spam a user.

**Assume.**
- 10M push, 1M SMS, 5M email per day
- Marketing campaigns can send 10M notifications within 10 minutes
- Transactional notifications (OTP, payment) delivered within 5 s; marketing within an hour

**Clarify.**
- Who calls it: internal services only? Templates owned by whom?
- Priorities: transactional vs marketing?
- Is at-least-once delivery acceptable? What about duplicates?
- Do we need delivery and open tracking?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
daily      16M / 86,400            ≈ 185 /s average
campaign   10M / 600 s             ≈ 16.7K /s burst
→ size workers and provider quotas for bursts, not for the average
```

**Core components.** Notification API (validates, idempotency key) · preference + contact store ·
template service · priority queues per channel (Kafka/SQS) · channel workers calling APNs, FCM,
SMS and email providers · retry with backoff + dead-letter queue · delivery log · rate limits per
user and per provider.

**Deep dives.**
1. Deduplication. Idempotency key from the caller, stored with TTL; at-least-once queues mean
   workers must check before sending. Exactly-once delivery to a phone is not possible; aim for
   effectively once.
2. Isolation and priority. Separate queues per channel and per priority, so a campaign does not
   delay OTPs. Provider outage on one channel must not block the others.
3. Preferences and fatigue. Opt-outs, quiet hours, time zones, frequency caps per user; checked at
   send time, not only at enqueue.

**Failure modes.** Provider outage or throttling (retries, failover provider for SMS). Retry
storms. Stale device tokens (prune on provider error). Duplicate sends after worker crash.

**Common misses.** One shared queue for everything. No idempotency. Ignoring provider rate limits.
No opt-out or quiet-hours check.

</details>

---

## 07 · Web crawler

**Prompt.** Design a crawler that downloads web pages for a search index. It must be polite to
sites, avoid duplicates and keep the index reasonably fresh.

**Assume.**
- 1B pages per month; average page 500 KB; keep 5 years
- Respect robots.txt; at most 1 request per second per host
- Peak = 2× average

**Clarify.**
- HTML only, or images and PDFs too?
- Freshness target: how often should popular pages be recrawled?
- Do we store raw pages or only extracted text?
- Need to handle JavaScript-rendered pages?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
fetch rate  1B / (30 × 86,400)     ≈ 386 pages /s     peak ≈ 800 /s
storage     1B × 500 KB            = 500 TB /month → 30 PB over 5 years (less with compression)
```

**Core components.** Seed URLs · URL frontier (priority queues + per-host politeness queues) · DNS
resolver cache · fetchers · robots.txt cache · parser and link extractor · URL dedup (Bloom filter
or hash set of normalized URLs) · content dedup (hash or SimHash) · blob store for pages.

**Deep dives.**
1. Frontier. Front queues by priority (PageRank, change rate), back queues one per host so a
   single worker owns a host and enforces delay. This solves politeness and priority together.
2. Dedup. URL normalization + Bloom filter (small, false positives skip a few pages) vs exact set
   in a KV store. Content near-duplicates with SimHash/MinHash.
3. Freshness. Recrawl by estimated change rate; conditional GETs (ETag, If-Modified-Since).

**Failure modes.** Spider traps (infinite calendars, session IDs: depth and URL-length limits).
Slow hosts tying up workers (timeouts, async I/O). DNS as a bottleneck. Crawler crash losing the
frontier (persist it).

**Common misses.** No per-host queue. Forgetting DNS. No trap defence. No content dedup.

</details>

---

## 08 · Search autocomplete

**Prompt.** Design the suggestion box for a search engine: as the user types, show the top 5
completions for the current prefix.

**Assume.**
- 10M DAU; 10 searches per user per day; about 20 characters typed per search, one request per
  character
- Suggestions in under 100 ms; peak = 2× average
- 20% of daily queries are new

**Clarify.**
- Ranked by popularity only, or personalized?
- How fresh: trending queries within minutes, or daily rebuilds are fine?
- Languages and character sets?
- Filtering of offensive suggestions?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
requests   10M × 10 × 20 / 86,400   ≈ 23K /s     peak ≈ 46K /s
new data   10M × 10 queries × 20 B × 20% ≈ 0.4 GB /day
```

**Core components.** Query log collector · aggregation job (counts per query per time window) ·
trie builder · trie or prefix index servers (sharded by prefix) · cache for top prefixes · browser
cache + debounce on the client · filter list.

**Deep dives.**
1. Data structure. Trie with top-k stored at each node (O(prefix length) lookup, big memory) vs
   prefix → top-k table in a KV store (simple, many keys) vs search engine prefix queries. Storing
   top-k per node is the key trick.
2. Freshness. Weekly or daily rebuild from logs (simple) plus a small real-time layer for trending
   queries merged at read time.
3. Sharding. By first characters, with uneven distribution fixed by a shard map built from
   historical counts.

**Failure modes.** Hot prefixes ("a", "how"): cache at the edge. Rebuild job failure (serve the
previous version). Harmful or manipulated suggestions (filters, spam detection on query logs).

**Common misses.** Walking the whole subtree at query time. No client debounce or caching.
Rebuilding the trie in place instead of swapping versions.

</details>

---

## 09 · File storage and sync

**Prompt.** Design a service like Dropbox: users upload files, they sync across devices, and they
can share files and folders.

**Assume.**
- 50M registered users, 10M DAU; 10 GB free quota each
- 2 uploads per DAU per day; average file 500 KB; max file 10 GB
- Peak = 2× average; durability target eleven nines

**Clarify.**
- Edit conflicts: last write wins, or keep both copies?
- Version history? For how long?
- Shared folders with many writers?
- Mobile clients on poor networks?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
allocated   50M × 10 GB           = 500 PB (actual use is far lower)
uploads     10M × 2 / 86,400      ≈ 231 /s     peak ≈ 460 /s
new data    20M × 500 KB          = 10 TB /day
```

**Core components.** Client with file watcher and chunker · block service (chunks of ~4 MB,
content-addressed by hash) · blob storage (S3-style) · metadata DB (files, versions, chunk lists;
relational) · sync/notification service (long poll or WebSocket) · sharing ACLs.

**Deep dives.**
1. Chunking. Fixed-size (simple, shifts break dedup) vs content-defined chunking (rolling hash,
   better dedup on inserts). Upload only changed chunks; resumable uploads.
2. Metadata consistency. Strong consistency in the metadata DB (transactions per file version);
   blob writes first, metadata commit last, garbage-collect orphan chunks.
3. Conflicts. Detect by base version; keep both ("conflicted copy") rather than silently losing
   edits.

**Failure modes.** Partial uploads (resume by chunk). Metadata DB hot spots for shared folders.
Notification lag. Orphaned chunks. Client bugs syncing deletions everywhere (soft delete, version
history).

**Common misses.** Uploading whole files on every change. Treating metadata and blobs as one
store. No conflict policy. Forgetting dedup across users and its privacy cost.

</details>

---

## 10 · Video streaming

**Prompt.** Design a video platform like YouTube: users upload videos, which are processed and
then streamed to viewers on any device and network.

**Assume.**
- 5M DAU; each watches 5 videos a day, 10 minutes each, average 3 Mbps
- 10% of DAU upload 1 video a day; average upload 300 MB
- Video start p95 < 2 s; uploads processed within minutes

**Clarify.**
- Live streaming in scope, or only on-demand?
- Which devices and resolutions?
- Do we keep the original upload?
- Global audience?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
upload    5M × 10% × 300 MB         = 150 TB /day (originals; transcodes add more)
views     5M × 5                    = 25M /day
egress    25M × 600 s × 3 Mbps / 8  ≈ 5.6 PB /day ≈ 520 Gbps average
→ egress dominates cost: the CDN is the system
```

**Core components.** Upload service with presigned, resumable uploads to blob storage · transcoding
pipeline (split into segments, a DAG of tasks on a worker pool) · multiple renditions (bitrate
ladder) · HLS/DASH manifests · CDN · metadata DB · view counter via event stream.

**Deep dives.**
1. Transcoding pipeline. Split into segments and transcode in parallel; DAG of steps (inspect,
   transcode, thumbnails, watermark); queue + workers; retries per segment.
2. Adaptive bitrate. Client switches renditions per segment based on throughput and buffer.
   Segment length trades start time vs efficiency.
3. CDN strategy. Popular videos pushed to edges; long tail served from origin or regional caches.
   Cost vs latency.

**Failure modes.** Transcoding backlog (autoscale workers, priority for popular uploaders). CDN
edge miss storms on a viral video. Corrupt uploads. Copyright and abuse (out of scope, but name it).

**Common misses.** Not computing egress. Serving video from app servers. Transcoding the whole
file serially. No resumable upload.

</details>

---

## 11 · Distributed job scheduler

**Prompt.** Design a service where teams register jobs to run once at a time, or on a cron schedule.
Jobs run on a worker fleet. Each job must run, and should not run twice at the same time.

**Assume.**
- 100M job executions per day; average run 30 s
- Strong spikes at the top of each minute and hour (up to 50× average)
- Start delay p99 < 5 s after the scheduled time; keep run history 30 days, ~1 KB per run

**Clarify.**
- Are jobs idempotent? Who owns that?
- Retries: how many, with what backoff?
- Dependencies between jobs (DAGs) in scope?
- Priorities and per-team quotas?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
executions  100M / 86,400           ≈ 1,160 /s; top-of-minute spikes up to ~58K /s
running     1,160 /s × 30 s         ≈ 35K jobs at once → worker slots
history     100M × 1 KB × 30 days   = 3 TB
```

**Core components.** Job API + job definition store · scheduler that turns schedules into due
executions (partitioned by time bucket and shard) · durable queue · workers that lease tasks ·
lease/heartbeat store · run history store · dead-letter queue and alerts.

**Deep dives.**
1. Exactly-once is an illusion. Queues give at-least-once; make jobs idempotent and use leases with
   fencing tokens so a zombie worker cannot commit after its lease expired.
2. Finding due jobs. Poll a DB index on `next_run_at` (simple, hot index) vs time-bucketed queues or
   timing wheels vs delayed messages in the queue. Shard by job ID; one scheduler owns each shard
   (leader election).
3. Spikes. Add jitter for cron jobs that do not need exact times, pre-enqueue a little ahead,
   per-tenant quotas to keep one team from starving others.

**Failure modes.** Scheduler leader dies (failover, missed-run catch-up policy). Worker dies mid-job
(lease expiry, retry). Poison jobs (max attempts, dead-letter). Clock skew between schedulers.

**Common misses.** Claiming exactly-once execution. No fencing tokens. No answer for missed runs
during an outage. Ignoring top-of-hour spikes.

</details>

---

## 12 · Payments-style ledger

**Prompt.** Design the ledger behind a payments product: it records money moving between accounts
(customers, merchants, fees) and must never lose or double-count money.

**Assume.**
- 10M payments per day; peak = 10× average
- About 4 ledger entries per payment (debit, credit, fee legs); 200 bytes per entry
- Keep 7 years; external payment processors confirm asynchronously

**Clarify.**
- Multi-currency?
- Is the ledger the source of truth for balances, or derived from processor reports?
- Can entries ever be edited? (They should not; corrections are new entries.)
- Required audit and reconciliation reports?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
payments   10M / 86,400            ≈ 116 /s     peak ≈ 1.2K /s
entries    10M × 4 × 200 B         = 8 GB /day ≈ 2.9 TB /year ≈ 20 TB over 7 years
→ modest volume: correctness, not scale, is the hard part
```

**Core components.** Payment API with idempotency keys · payment state machine (created, pending,
succeeded, failed, refunded) · ledger service writing double-entry, append-only entries in a
relational DB with serializable or carefully locked transactions · outbox to publish events ·
processor adapters with webhooks · reconciliation jobs · balance projections.

**Deep dives.**
1. Idempotency. Client sends a key; server stores key → result in the same transaction as the
   effect; retries return the stored result. Same idea toward processors.
2. Double-entry. Every transaction has entries summing to zero; balances derived from entries (or
   maintained with them in one transaction). Immutable entries; reversals are new entries.
3. Reconciliation. Daily match of internal ledger vs processor and bank reports; mismatches go to
   a queue for review. Catches bugs, missed webhooks, and fees.

**Failure modes.** Timeout after the processor charged (unknown state: query processor, never blind
retry without the same key). Duplicate webhooks. Partial failure between ledger and event publish
(outbox). Hot merchant accounts (lock contention: batch or sub-accounts).

**Common misses.** Floating point for money (use integer minor units). Updating balances in place
with no entries. No idempotency on webhooks. No reconciliation.

</details>

---

## 13 · Spam / content moderation

**Prompt.** Design a system that detects spam and policy-violating posts (text and images) on a
social platform, removes or limits them, and sends uncertain cases to human reviewers.

**Assume.**
- 500M new posts per day; peak = 3× average
- About 1% of posts violate policy; spam is adversarial and changes weekly
- Synchronous check before publishing p99 < 100 ms; heavier checks may run within minutes
- Human review capacity: about 1,000 reviewers × 500 items per day

**Clarify.**
- Which policies and which actions: remove, downrank, warn, ban?
- Is a false positive (removing a good post) or false negative worse for this policy?
- Languages and media types?
- Appeals process?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
posts       500M / 86,400          ≈ 5.8K /s     peak ≈ 17K /s
violations  1% × 500M              = 5M /day
review cap  1,000 × 500            = 500K /day → only 0.1% of posts can go to humans
```

**ML framing.** Multi-label classification (one head per policy) returning probabilities; actions
from per-policy thresholds. Labels: reviewer decisions, user reports (noisy, biased), appeals
outcomes. Features: text and image embeddings, account age and history, posting rate, network
signals (shared URLs, device, IP), prior strikes. Offline: PR-AUC, precision at a fixed recall per
policy, by language. Online: prevalence (violating views per 10K views), appeal overturn rate,
reviewer queue age. Serving: cheap model online pre-publish + heavier multimodal model async.
Monitoring: score distributions, label drift as spammers adapt, per-language precision.

**Core components.** Rules + hash matching for known bad content · fast classifier in the publish
path · async deep models · decision service with thresholds per policy · review queue ranked by
expected harm · enforcement service · label store feeding retraining.

**Deep dives.**
1. Thresholds and routing. High score auto-remove, middle band to reviewers, low pass. Capacity
   sets the band width.
2. Labels and leakage. Reviewer labels only exist for flagged items (selection bias); add random
   sampling for unbiased evaluation. Do not use features computed after the decision.
3. Adversaries. Fast retraining cadence, behaviour and network features that are harder to fake.

**Failure modes.** Model outage in the publish path (fail open with stricter async checks).
Coordinated spam waves. Over-removal in one language. Review backlog.

**Common misses.** Accuracy as a metric at 1% prevalence. No random sample for evaluation.
Ignoring reviewer capacity. One threshold for all policies.

</details>

---

## 14 · Fraud detection

**Prompt.** Design a system that scores card payments for fraud in real time and decides to approve,
decline or step up (for example a one-time code).

**Assume.**
- 50M transactions per day; peak = 5× average
- Fraud rate about 0.1%; chargeback labels arrive 30–90 days later
- Decision p99 < 100 ms inside the payment authorisation path

**Clarify.**
- Cost of a missed fraud vs cost of declining a good customer?
- Which actions are available: decline, step-up, manual review?
- Card-not-present only, or in-store too?
- Can we use third-party signals (device fingerprint, IP reputation)?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
traffic   50M / 86,400              ≈ 580 /s     peak ≈ 2.9K /s
fraud     0.1% × 50M                = 50K /day → 1:1,000 imbalance
latency   100 ms budget: feature fetch ~10–20 ms, model ~5–10 ms, rules, network
```

**ML framing.** Binary classification with cost-sensitive thresholds. Labels: chargebacks and
confirmed fraud (delayed), analyst decisions; recent data is unlabelled. Features: amount vs user
history, velocity counts (transactions per card/device/IP in 1 min, 1 h, 24 h), merchant risk,
geo distance from last transaction, device fingerprint, graph links between accounts. Offline:
PR-AUC, recall at a fixed false-positive rate, dollar-weighted recall. Online: fraud loss in
basis points, decline rate of good users, step-up completion. Serving: online, synchronous; GBDT
models are common for latency and tabular data. Monitoring: feature drift, decline rate, score
distribution, label maturity.

**Core components.** Scoring API in the auth path · rules engine · online feature store (streaming
aggregates in Redis or similar) · offline feature store with point-in-time correct joins · model
server · case management for analysts · label pipeline from chargebacks.

**Deep dives.**
1. Streaming features. Velocity counters computed in a stream processor (Flink/Kafka Streams);
   same definitions offline and online to avoid training/serving skew.
2. Delayed labels. Train on data old enough to be labelled; use faster proxy labels (analyst
   decisions) for monitoring; time-based splits, never random.
3. Rules plus model. Rules for known patterns and fast reaction; model for generalisation.

**Failure modes.** Feature store slow (default to rules-only path within budget). Fraud ring
switches pattern. Feedback loop: declined transactions never get labels (keep a small exploration
or holdout).

**Common misses.** Random train/test split. Ignoring label delay. No fallback within the latency
budget. Optimising AUC without a cost matrix.

</details>

---

## 15 · Video / feed recommendations

**Prompt.** Design the home-page recommendations for a video platform: each time a user opens the
app, show a personalised list of videos.

**Assume.**
- 200M DAU; 10 home-feed requests per user per day; peak = 2× average
- 100M videos in the catalogue, thousands added per minute
- p99 < 200 ms for the whole request; rank about 500 candidates per request

**Clarify.**
- What does success mean: watch time, satisfaction, retention?
- Cold-start users and new videos?
- Constraints: diversity, freshness, policy filters?
- Is a short-video product (strong per-swipe feedback) or long-form?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
requests   200M × 10 / 86,400     ≈ 23K /s     peak ≈ 46K /s
ANN index  100M × 128 dims × 4 B  = 51.2 GB fp32 (half with fp16, less with PQ)
ranking    46K /s × 500 candidates ≈ 23M scores /s at peak
```

**ML framing.** Two stages. Retrieval: two-tower model (user tower, video tower) trained on
watches with sampled negatives, served by ANN. Ranking: multi-task model predicting click, watch
time, like, skip; final score is a weighted combination. Labels: implicit feedback (watch time,
completion), explicit (likes, "not interested"). Features: user history embeddings, video
embeddings, context (time, device), freshness, creator stats. Offline: recall@k for retrieval,
NDCG / AUC per task for ranking. Online: watch time per user, retention, satisfaction surveys,
diversity. Serving: online; video embeddings precomputed, user embedding computed per request.
Monitoring: embedding freshness, CTR by segment, popularity concentration.

**Core components.** Candidate generators (two-tower ANN, followed creators, trending, fresh
uploads) · feature store · ranking service · re-ranker for diversity and policy · event logging
pipeline · training pipelines.

**Deep dives.**
1. Retrieval. Two-tower + ANN (HNSW, IVF-PQ) vs collaborative filtering vs several sources merged.
   Index refresh for new videos.
2. Objective. Click-only optimises clickbait; watch time and satisfaction are better. Multi-task
   weights are a product decision.
3. Cold start. New users: popular + onboarding signals. New videos: content embeddings and an
   exploration budget.

**Failure modes.** Feedback loops narrowing content. Stale index. Feature skew between training
and serving. Ranking timeout (serve a cached or simpler list).

**Common misses.** Scoring the whole catalogue. No logging design for training data. Only one
candidate source. No exploration.

</details>

---

## 16 · Product search

**Prompt.** Design search for a large e-commerce site: the user types a query and gets a ranked
list of products, with filters such as price and brand.

**Assume.**
- 100M products; 50M DAU, 5 searches each per day; peak = 3× average
- p99 < 200 ms; catalogue and stock change all the time
- About 2 KB of text per product; 256-dim product embeddings

**Clarify.**
- Optimise for revenue, conversion or relevance?
- Personalised results?
- Sponsored products mixed in?
- Languages, spelling mistakes, synonyms?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
queries    50M × 5 / 86,400         ≈ 2.9K /s     peak ≈ 8.7K /s
text       100M × 2 KB              = 200 GB raw (index is a multiple of that)
vectors    100M × 256 × 4 B         = 102.4 GB fp32
```

**ML framing.** Learning to rank. Retrieval: BM25 on an inverted index + embedding (semantic)
retrieval, merged. Ranking: GBDT or neural ranker with pointwise/pairwise/listwise loss. Labels:
clicks, add-to-cart, purchases (position-biased; correct with position features or randomisation),
human relevance ratings for a gold set. Features: query-product text match, embedding similarity,
price, ratings, sales, stock, query category. Offline: NDCG@10, MRR, recall of the retrieval stage.
Online: conversion rate, revenue per search, zero-result rate, reformulation rate. Serving:
online. Monitoring: zero-result queries, latency per stage, click-through by position.

**Core components.** Query understanding (spell correction, tokenisation, category and attribute
extraction, synonyms) · inverted index (sharded, replicated) · vector index · ranker · filters and
facets · indexing pipeline from catalogue change events.

**Deep dives.**
1. Query understanding. "red nike shoes size 10" → brand, colour, size filters. Rules vs a
   classifier vs an LLM offline for building synonym lists.
2. Hybrid retrieval. Lexical is precise for exact terms and SKUs; semantic handles vague queries.
   Merge with rank fusion or a learned ranker.
3. Freshness. Stock and price as fast-changing fields updated separately from the full document.

**Failure modes.** Index lag showing out-of-stock items. Shard slow (partial results with timeout).
Ranker overfitting to position bias.

**Common misses.** No query understanding. Training on raw clicks without position bias. No
zero-result handling. Forgetting facets and filters.

</details>

---

## 17 · Ads ranking

**Prompt.** Design the system that picks which ads to show on a feed or search page. Advertisers bid;
we choose ads to maximise value while keeping users happy.

**Assume.**
- 1B ad requests per day; peak = 2× average
- About 1,000 candidate ads scored per request; average CTR about 1%
- p99 < 100 ms for ad selection

**Clarify.**
- Pricing: cost per click, per impression or per conversion?
- Auction type: second-price, VCG, first-price?
- Budget pacing per advertiser?
- Targeting rules and privacy limits?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
requests     1B / 86,400            ≈ 11.6K /s     peak ≈ 23K /s
predictions  23K × 1,000            ≈ 23M /s at peak → light model or a two-stage funnel
clicks       1B × 1%                = 10M /day of positive labels
```

**ML framing.** Predict pCTR (and pConversion), calibrated, because the auction ranks by
bid × pCTR (expected value). Labels: clicks, conversions (delayed). Features: user, ad, advertiser,
context, cross features; high-cardinality IDs via embeddings or hashing. Offline: log loss,
normalised entropy, calibration (predicted vs observed CTR by bucket), AUC. Online: revenue,
CTR, advertiser ROI, user experience (hide rate). Serving: online, often a cheap first-stage model
then a heavier ranker. Monitoring: calibration drift, spend pacing, new-ad performance.

**Core components.** Ad index with targeting filters · budget and pacing service · candidate
retrieval · pCTR ranking model · auction · impression and click logging (with dedup and fraud
filters) · near-real-time training pipeline.

**Deep dives.**
1. Calibration. AUC can be fine while pCTR is off by 2×, which breaks the auction. Platt scaling or
   isotonic regression; correct for negative downsampling.
2. Freshness. Models retrained often (hourly or online) because ads and users change; new ads
   need exploration.
3. Feedback loops. Only shown ads get labels; exploration traffic and counterfactual logging.

**Failure modes.** Click fraud and bots. Over-delivery past budget. Model outage (fallback to
historical CTR priors). Logging pipeline lag.

**Common misses.** No calibration. Ranking by pCTR alone without bid. Ignoring budget pacing.
Forgetting delayed conversions.

</details>

---

## 18 · ETA prediction

**Prompt.** Design the service that predicts arrival time for a ride-hailing app: when a rider
requests a ride, and continuously during the trip.

**Assume.**
- 20M trips per day; about 1B ETA requests per day; peak = 3× average
- 1M active drivers at peak, each sends GPS every 4 s
- p99 < 50 ms per ETA; target mean absolute error under 10% of trip time

**Clarify.**
- Pickup ETA, trip ETA, or both?
- Is the ETA shown to riders, or used for pricing and dispatch too?
- Underestimates or overestimates: which hurts more?
- Do we own routing, or use a map provider?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
ETA calls  1B / 86,400              ≈ 11.6K /s     peak ≈ 35K /s
GPS        1M drivers / 4 s         = 250K location updates /s
```

**ML framing.** Regression on top of a routing engine: routing gives a path and a physics-based
time; the model predicts the residual or the full time. Labels: actual trip times (arrive within
minutes, so retraining is easy). Features: route segments, live segment speeds from GPS,
historical speeds by time of day and day of week, weather, events, pickup difficulty. Offline:
MAE, MAPE, error percentiles, bias by city and time. Online: rider cancellations, dispatch quality,
complaint rate. Serving: online, low latency; segment speeds precomputed in a fast store.
Monitoring: error by region and hour, drift after road changes or events.

**Core components.** Location ingestion (stream) · map matching · live traffic aggregator (speed per
road segment) · routing engine (contraction hierarchies or similar) · ETA model server · feature
store · training pipeline with daily or hourly retrains · A/B testing.

**Deep dives.**
1. Routing + ML. Pure graph shortest path misses lights and pickups; pure ML misses road
   structure. Residual model on top of routing is the common compromise.
2. Real-time features. Stream GPS → map-matched segment speeds in windows; freshness vs noise.
3. Rollout. Shadow deploy new models, compare errors on live trips, then A/B; retrain triggers on
   error drift.

**Failure modes.** GPS noise and tunnels. Traffic feed lag. A city-wide event making history
useless. Model server down (fallback to routing-only ETA).

**Common misses.** No baseline (routing-only). Optimising mean error and ignoring bias or tail.
No per-city monitoring. Forgetting the GPS ingestion volume.

</details>

---

## 19 · LLM inference service

**Prompt.** Design an internal service that serves an open-weights chat model over a streaming API
to many product teams, with latency SLOs and good GPU utilisation.

**Assume.**
- Model: Llama 3.1 8B Instruct, bf16, max context 8K tokens
- 10M requests per day; average 1,000 input + 250 output tokens; peak = 3× average
- SLOs: time to first token (TTFT) p95 < 500 ms; inter-token latency (ITL) p95 < 40 ms
- H100 80 GB; benchmark says one GPU sustains about 2,500 output tokens/s for this mix at the
  ITL target

**Clarify.**
- Interactive only, or also offline batch jobs?
- Per-team quotas and priorities?
- Do teams share long system prompts (prefix caching)?
- Any fine-tuned variants (LoRA adapters)?

<details><summary>Check after you design</summary>

**Key estimates** (Llama 3.1 8B config: 32 layers, hidden 4096, 32 query heads, 8 KV heads,
head_dim 128, about 8.03B parameters).
```text
weights      8.03B × 2 B                        ≈ 16.1 GB
KV / token   2 (K,V) × 32 layers × 8 heads × 128 × 2 B = 131,072 B = 128 KiB
per request  1,250 tokens × 128 KiB             ≈ 164 MB;  a full 8K context = 1 GiB
KV room      80 × 0.9 − 16.1 weights − ~3 activations ≈ 53 GB → ~404K tokens ≈ 320 requests
traffic      10M / 86,400 ≈ 116 req/s; peak ≈ 350 req/s
output       peak 350 × 250 ≈ 87K tokens/s → 87K / 2,500 ≈ 35 GPUs (+ headroom, + N+1 per zone)
concurrency  350 req/s × ~10 s per request ≈ 3,600 live sequences ≈ 100 per GPU (fits in 320)
decode floor 16.1 GB / 3.35 TB/s ≈ 4.8 ms per step (weights read once per step, any batch size)
```
Decode is memory-bandwidth bound, so batching many sequences per step is what makes it cheap.

**Targets.** TTFT p95 < 500 ms, ITL p95 < 40 ms (≥ 25 tokens/s per stream), throughput per GPU
measured at those SLOs, not at maximum batch.

**Core components.** API layer (auth, quotas, streaming over SSE) · request router (load and
prefix-cache aware) · inference engine replicas (vLLM-style: continuous batching, PagedAttention,
prefix caching) · autoscaler on queue depth and KV usage · model registry · metrics and tracing.

**Deep dives.**
1. Batching. Static batching wastes slots; continuous batching adds and removes sequences each
   step. Chunked prefill stops long prompts stalling decode; disaggregated prefill/decode separates
   them onto different GPUs at the cost of moving KV.
2. KV memory. PagedAttention allocates KV in blocks to avoid fragmentation; prefix caching reuses
   shared system prompts; when full, preempt (swap or recompute). Quantised KV (fp8) doubles room.
3. Autoscaling. Scale on queue depth, KV utilisation and TTFT, not CPU. Cold start = image pull +
   16 GB weight load; keep warm pools.

**Eval and guardrails.** Golden prompt set and benchmark replay on every engine or quantisation
change; compare outputs and latency. Input/output filters belong in the API layer; max tokens and
context limits enforced.

**Cost per 1M tokens.** With GPU cost C per hour: 2,500 tokens/s × 3,600 = 9M output tokens per
GPU-hour → C / 9 per 1M output tokens at full load; at 50% average utilisation, C / 4.5. Input
tokens are cheaper per token (prefill is compute bound and parallel); price them separately.

**Failure modes.** OOM from long contexts (admission control by KV budget). Head-of-line blocking
by long prompts. Noisy tenant. GPU node failure mid-stream (client retry, idempotent request ID).

**Common misses.** No KV maths. Scaling on CPU or request count. One SLO number for both TTFT and
ITL. Ignoring cold start time.

</details>

---

## 20 · Enterprise document search with RAG

**Prompt.** Design a question-answering search over a company's documents (wiki, drive, tickets).
Users ask in plain language and get an answer with citations, and must never see content they do
not have access to.

**Assume.**
- 10M documents, about 2,000 tokens each; 1% change per day
- Chunks of 500 tokens; embedding model BAAI/bge-base-en-v1.5 (768 dims, max 512 tokens)
- 100K employees, 5 questions each per day; peak = 4× average
- Generator: Llama 3.1 70B Instruct, bf16; prompt about 4,000 tokens, answer about 400 tokens
- Answer TTFT p95 < 2 s; new or changed documents searchable within 15 minutes

**Clarify.**
- Which sources, and do they expose permission APIs and change events?
- Answer, or just ranked documents, when retrieval confidence is low?
- Languages and file types (PDF, slides, scanned images)?
- Data residency or retention rules?

<details><summary>Check after you design</summary>

**Key estimates** (Llama 3.1 70B config: 80 layers, hidden 8192, 64 query heads, 8 KV heads,
head_dim 128, about 70.6B parameters).
```text
chunks       10M × 2,000 / 500              = 40M
vectors      40M × 768 × 4 B                ≈ 123 GB fp32 (61 GB fp16); HNSW links (M=16) ≈ +5 GB
churn        1% × 10M × 4 chunks            = 400K chunks re-embedded per day
queries      100K × 5 / 86,400              ≈ 5.8 /s; peak ≈ 23 /s
weights      70.6B × 2 B                    ≈ 141 GB → at least 2 × 80 GB; 4-way tensor parallel for KV room
KV / token   2 × 80 × 8 × 128 × 2 B         = 327,680 B = 320 KiB
per request  4,400 tokens × 320 KiB         ≈ 1.4 GB
prefill      23 /s × 4,000 tokens ≈ 92K tokens/s × 2 × 70.6B FLOPs ≈ 13 PFLOP/s
             → ~26 GPUs at 500 TFLOP/s effective, just for prefill
```
Prefill dominates in RAG: fewer, better chunks (reranking) or a smaller generator cut cost the most.

**Targets.** TTFT p95 < 2 s including retrieval (~200–400 ms) and reranking; ITL < 50 ms.

**Core components.** Connectors per source (webhooks or polling) · ingestion queue · parsing and
chunking · embedding workers · vector index + BM25 index (hybrid) · ACL store synced from sources ·
retriever with permission filter · cross-encoder reranker · prompt builder with citations ·
generator · feedback capture.

**Deep dives.**
1. Permissions. Store ACL principals on each chunk and filter inside the index query (early
   binding: fast, ACL changes need re-indexing of metadata) vs check with the source at query time
   (late binding: always correct, slow). Common: early binding + periodic ACL sync + post-check on
   the final top-k.
2. Retrieval quality. Chunk size and overlap, hybrid BM25 + dense, reranking top 50 → top 8,
   metadata filters (date, source). Measure recall@k on a labelled set before tuning prompts.
3. Freshness and deletes. Event-driven re-ingestion keyed by document ID and version; deletes and
   permission removals must propagate faster than edits.

**Eval and guardrails.** Golden questions with known source documents: retrieval recall@k,
answer faithfulness (every claim supported by a cited chunk), citation accuracy; model-graded with
a human-calibrated sample. Guardrails: answer only from context, refuse when retrieval is weak,
treat document text as data (prompt injection), PII handling.

**Cost per 1M tokens.** Input-heavy (4,000 in : 400 out), so cost is mostly prefill compute.
Prefix caching of the system prompt helps little because chunks differ per query; shrinking
context is the main lever.

**Failure modes.** Permission leak (worst case: test it explicitly). Stale index after connector
failure. Hallucinated citations. Index rebuild when changing embedding model (dual-write, backfill).

**Common misses.** Filtering permissions after generation. No eval set for retrieval. Forgetting
the 512-token limit of the embedding model. No delete path.

</details>

---

## 21 · LLM gateway

**Prompt.** Design a single gateway that all internal apps use to call LLMs from several external
providers and self-hosted models, with routing, fallbacks, quotas, caching and cost tracking.

**Assume.**
- 2,000 internal apps; 50M requests per day; peak = 3× average
- Average 1,500 input + 300 output tokens; about 10 s per streamed response
- Gateway overhead p99 < 20 ms (excluding model time); 99.95% availability
- Self-hosted fallback: Llama 3.1 8B Instruct, bf16, 32K context allowed

**Clarify.**
- Do apps choose a model, or a capability tier that the gateway maps to a model?
- Must prompts and responses be logged? For how long, with what redaction?
- Quotas in requests, tokens or money?
- Can a request fall back to a different model family?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
requests   50M / 86,400              ≈ 580 /s; peak ≈ 1,740 /s
tokens     75B input + 15B output per day
streams    1,740 /s × 10 s           ≈ 17K concurrent streaming connections
logs       50M × ~8 KB               ≈ 400 GB /day before compression
fallback   Llama 3.1 8B: 16.1 GB weights; KV 128 KiB/token → one 32K request = 4 GiB of KV
```

**Targets.** Overhead p99 < 20 ms; TTFT and ITL measured per provider and model; the gateway must
stream token by token without buffering.

**Core components.** Async proxy (connection pools, streaming) · auth and per-app keys · quota and
rate-limit service (tokens per minute, budget per month) · router (capability tier → model,
health-aware, cost-aware) · provider adapters with a unified schema · exact and semantic cache ·
retry and fallback policy with circuit breakers · usage metering and chargeback · logging and
tracing with redaction.

**Deep dives.**
1. Routing and fallback. Static map vs weighted vs health/latency-aware. Fallback across providers
   changes output quality; only allowed per policy, and not after streaming has started.
2. Quotas. Token counts are known only after the response; reserve estimated tokens up front,
   settle after. Distributed token bucket per app and per provider limit.
3. Caching. Exact-match cache (safe, low hit rate) vs semantic cache (higher hit rate, risk of
   wrong answers; scope per app and per prompt template, threshold tuned on labelled pairs).

**Eval and guardrails.** Shadow traffic to compare models before changing a route; per-route
quality checks on a golden set. Central PII redaction, prompt-injection and output filters as
optional policies per app.

**Cost per 1M tokens.** Per request: input tokens × input rate + output tokens × output rate for
the chosen model; blend across routes; cache hit rate h removes about h of that spend. Self-hosted
cost = GPU-hours / tokens served, so it only wins at high utilisation.

**Failure modes.** Provider outage or 429s (circuit breaker, fallback). Gateway becomes a single
point of failure (stateless replicas, multi-zone). Retry storms multiplying cost. Log store
holding sensitive data.

**Common misses.** Buffering streams. Retrying after partial output. Quotas in requests only.
No cost attribution per app.

</details>

---

## 22 · Customer-support chatbot

**Prompt.** Design a customer-support chatbot for an online store. It answers from help articles,
can look up orders and start refunds through tools, and hands off to a human agent when needed.

**Assume.**
- 200K conversations per day, 6 turns each; peak = 3× average
- Per turn: about 3,000 input tokens (instructions, history, retrieved articles) + 150 output
- Model: Llama 3.1 8B Instruct fine-tuned on past tickets, bf16; conversation context up to 4K tokens
- TTFT p95 < 1 s; ITL p95 < 50 ms; refunds above a set amount need human approval

**Clarify.**
- Which actions can the bot take alone, and which need confirmation?
- What counts as success: resolution without handoff, satisfaction, time to resolve?
- Languages and channels (web chat, email)?
- How does handoff work: same thread, with a summary?

<details><summary>Check after you design</summary>

**Key estimates.**
```text
turns      200K × 6 / 86,400        ≈ 14 /s; peak ≈ 42 /s
tokens     1.2M turns × 3,150       ≈ 3.8B tokens /day
KV         4,000 tokens × 128 KiB   ≈ 524 MB per conversation
live       42 /s × ~5 s per turn    ≈ 210 sequences × 524 MB ≈ 110 GB of KV → at least 3 GPUs
                                       by memory (53 GB KV room each), more for headroom
```

**Targets.** TTFT p95 < 1 s including retrieval and any tool call before the first token; tool
calls themselves with their own timeouts (for example 2 s).

**Core components.** Chat front end · conversation service and state store · orchestrator (plan →
retrieve → call tool → respond loop with a step limit) · RAG over help articles · tool layer with
schemas, auth on behalf of the user, timeouts · policy engine for risky actions · handoff to the
agent desk with a summary · LLM serving with prefix caching · eval and feedback pipeline.

**Deep dives.**
1. Tools and safety. The model proposes actions; the backend authorises them with the user's
   identity, limits, and confirmation for refunds. Never trust IDs taken from the conversation
   without checking ownership.
2. Handoff. Triggers: low confidence, user asks, repeated failure, sensitive topics, policy limits.
   Pass a summary and the full transcript; measure handoff rate and post-handoff resolution.
3. Context and caching. Keep the fixed instructions first so prefix caching reuses them across all
   conversations; summarise old turns past a budget.

**Eval and guardrails.** Offline: scenario suites with simulated users (order status, refund,
out-of-policy requests, injection attempts), graded on task success, correct tool calls, policy
compliance; model-graded with a calibrated human sample. Online: resolution rate, handoff rate,
satisfaction, re-contact within 7 days. Guardrails: topic limits, PII masking in logs, prompt
injection from user text and article text, refusal templates.

**Cost per 1M tokens.** Input dominates (3,000 : 150). Prefix caching of the instruction block and
earlier turns cuts prefill work; cost per resolved conversation is the number to report, not cost
per token.

**Failure modes.** Tool backend down (tell the user, hand off). Bot promising refunds it cannot
grant. Loops between tools (step limit). Model update changing tone or policy behaviour (regression
gate).

**Common misses.** Letting the model execute refunds directly. No handoff design. Evaluating single
answers instead of whole conversations. No per-turn latency budget for tool calls.

</details>

---

## 23 · Code completion service

**Prompt.** Design an inline code completion service for an IDE plugin: as the developer types,
suggest the rest of the line or block, fast enough to feel instant.

**Assume.**
- 1M daily developers; about 1,000 completion requests per developer per day after debounce;
  peak = 3× average
- End-to-end p95 < 200 ms; average completion 16 tokens
- Prompt about 2,000 tokens (prefix, suffix, snippets from other files) in fill-in-the-middle format
- Model: Qwen2.5-Coder-1.5B, bf16; option to compare with Qwen2.5-Coder-7B

**Clarify.**
- Single-line or multi-line completions?
- Is code allowed to leave the developer's machine or region?
- Which languages and editors?
- How is acceptance measured (accepted, then kept after 30 s)?

<details><summary>Check after you design</summary>

**Key estimates** (Qwen2.5-Coder-1.5B: 28 layers, hidden 1536, 12 query heads, 2 KV heads,
head_dim 128, about 1.54B parameters; 7B: 28 layers, hidden 3584, 28 query heads, 4 KV heads,
about 7.6B parameters).
```text
requests    1B / 86,400             ≈ 11.6K /s; peak ≈ 35K /s
weights     1.5B: 1.54B × 2 B ≈ 3.1 GB        7B: ≈ 15.2 GB
KV / token  1.5B: 2 × 28 × 2 × 128 × 2 B = 28 KiB     7B: 2 × 28 × 4 × 128 × 2 B = 56 KiB
per request 2,000 tokens → 57 MB (1.5B), 115 MB (7B)
prefill     35K × 2,000 = 69M tokens/s × 2 × 1.54B ≈ 214 PFLOP/s → ~430 GPUs at 500 TFLOP/s
            with 90% of prompt tokens served from prefix cache → ~43 GPUs
latency     network 30–60 ms + queue + prefill 10–30 ms + 16 tokens × ~5 ms ≈ 150–180 ms (rough)
```
Prefix reuse between keystrokes is what makes the budget affordable.

**Targets.** p95 end to end < 200 ms, so TTFT must be well under 100 ms; ITL matters less than the
total because completions are short.

**Core components.** IDE plugin (debounce, cancellation, local cache of recent completions,
context collector) · regional edge endpoints · context builder (current file prefix/suffix, open
tabs, similar snippets by local retrieval) · inference servers with prefix caching and
cancellation · post-processing (stop at line or block end, syntax check, dedupe with existing
code) · telemetry for acceptance.

**Deep dives.**
1. Latency budget. Small model near users, short outputs, stop sequences, speculative decoding,
   cancellation of stale requests when the user keeps typing (often a large share of requests).
2. Context building. What fits in 2,000 tokens: cursor neighbourhood first, then imports, then
   retrieved snippets. Ranking these is often worth more than a bigger model.
3. Caching. Server prefix cache with session-sticky routing; client cache when the typed characters
   match the start of the last suggestion.

**Eval and guardrails.** Offline: exact match and execution-based pass rate on held-out
fill-in-the-middle tasks from real repos. Online: acceptance rate, kept-after-30 s rate, latency
percentiles; A/B on model and context changes. Guardrails: secret and licence filters on outputs,
no telemetry of code without consent.

**Cost per 1M tokens.** Prompt tokens dwarf output (2,000 : 16), so cost per accepted completion
depends on prefix-cache hit rate and cancellation, not on decode speed.

**Failure modes.** Regional overload (shed load: skip completions rather than show them late).
Cache misses after routing changes. Suggestions with secrets or insecure code.

**Common misses.** No cancellation. Ignoring network RTT in the budget. No acceptance metric.
Picking the largest model by default.

</details>

---

## 24 · Eval and fine-tuning platform

**Prompt.** Design an internal platform where teams manage datasets, fine-tune open models, run
evaluation suites, and promote a model to production only if it passes regression gates.

**Assume.**
- 50 teams; 200 fine-tune jobs per month on Llama 3.1 8B, mostly LoRA
- Typical job: 100K examples × 1,000 tokens × 3 epochs
- 100 eval suites of about 5,000 examples; each example about 1,000 input + 300 output tokens
- H100 80 GB; assume 400 TFLOP/s effective in training

**Clarify.**
- Full fine-tuning, LoRA, or both? Who owns the base models?
- How are datasets versioned and audited (PII, licences)?
- Who sets gate thresholds, and can they be overridden?
- How do models reach serving: merged weights or adapters?

<details><summary>Check after you design</summary>

**Key estimates** (Llama 3.1 8B: 32 layers, hidden 4096, 8 KV heads × 128 = 1024 for K and V,
MLP 14,336, about 8.03B parameters).
```text
full FT      8.03B × 16 B (bf16 weights + grads, fp32 master + 2 Adam states) ≈ 128 GB
             + activations → several GPUs with FSDP/ZeRO
LoRA r=16    on q,k,v,o,gate,up,down: per layer 16 × [(4096+4096)×2 + (4096+1024)×2 + (4096+14336)×3]
             = 1,310,720 → × 32 layers ≈ 41.9M params (0.52% of the model)
LoRA memory  frozen base 16.1 GB + 41.9M × 16 B ≈ 0.67 GB + activations → one 80 GB GPU
adapter      41.9M × 2 B ≈ 84 MB per adapter on disk;  QLoRA base at 4-bit ≈ 4 GB
compute      6 × 8.03B × (100K × 1,000 × 3) ≈ 1.45 × 10^19 FLOPs ≈ 10 GPU-hours (upper bound)
eval run     5,000 × 1,300 tokens   = 6.5M tokens per suite per model
gate noise   pass rate 0.8, n = 5,000: 95% CI ≈ ±1.96 × √(0.8 × 0.2 / 5,000) ≈ ±1.1 points
```

**Targets.** Eval suite turnaround under an hour so gates do not block releases; serving targets
(TTFT, ITL) re-measured for every candidate, since a merged model or new adapter can change them.

**Core components.** Dataset registry (immutable versions, lineage, PII and licence scans) · job
service on a GPU scheduler with quotas · training workers (LoRA/QLoRA, FSDP for full fine-tunes) ·
experiment tracking · model and adapter registry · eval service (batch inference + graders) ·
gate service · rollout (shadow, canary, A/B) · dashboards.

**Deep dives.**
1. Versioning and reproducibility. Dataset version + base model hash + config + code commit + seed
   recorded for every run; no in-place edits to datasets.
2. Evaluation. Exact or programmatic checks where possible; model-graded rubrics calibrated
   against human labels (agreement, bias toward length or position); safety and refusal suites;
   contamination checks between train and eval sets.
3. Gates and rollout. Gate on per-suite deltas with confidence intervals, not raw averages; block
   on safety regressions. Then shadow traffic, canary, A/B on online metrics, quick rollback.
   Serve many LoRA adapters on one base (multi-LoRA serving) vs merge for latency.

**Eval and guardrails.** Golden sets owned by teams, frozen per version, with a held-out portion
never used for tuning prompts or data. Judge model and rubric versioned like code.

**Cost per 1M tokens.** Training: GPU-hours per job ÷ training tokens; eval: 6.5M tokens per suite
per candidate, multiplied by suites and judge calls, often larger than the training bill. Cache
eval outputs per model version.

**Failure modes.** Train/eval contamination. Judge drift after a judge model change. Gate
thresholds tuned until a model passes. GPU queue starvation. Adapter and base version mismatch at
serving.

**Common misses.** No dataset versioning. Treating a 0.5-point change on 5,000 examples as real.
Only offline gates, no online rollout. Ignoring eval cost.

</details>
