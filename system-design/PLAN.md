# System design · For an ML engineer

Goal: design any backend, ML or LLM system in a 45-minute interview, with numbers to back the
choices, and know which parts you could build yourself.

Pace: 1 hour a day. Horizon: about 7 months.
Builds on: [DSA](../dsa/PLAN.md), [networking](../networking/PLAN.md), [PostgreSQL](../postgresql/ROADMAP.md).

## The three rules

1. **Numbers before boxes.** Estimate QPS, storage, memory and cost before drawing anything.
2. **Every box has a reason.** For each component, say what breaks without it and what it costs.
3. **Build the core pieces.** A rate limiter, a hash ring, a vector index and a RAG pipeline are
   all small enough to write in Python. Writing them turns the diagrams into understanding.

```mermaid
flowchart LR
  A[Learn a building block] --> B[Build a small version]
  B --> C[Design a full case]
  C --> D[Timed mock, 45 min]
  D --> E[Re-design on a schedule]
  D -->|gaps| A
```

## The interview framework

Use the same 7 steps for every case, including ML and LLM ones.

```text
 1  Requirements      functional · non-functional (latency, scale, availability, cost)    5 min
 2  Estimates         users → QPS → storage → bandwidth → GPU memory / tokens             5 min
 3  API               endpoints, request/response, sync vs async, streaming               3 min
 4  Data              entities, schema, access patterns, SQL vs NoSQL vs vector           5 min
 5  High level        boxes and arrows, the happy path end to end                        10 min
 6  Deep dives        2–3 hardest parts: scaling, consistency, model serving, evals      12 min
 7  Wrap up           bottlenecks, failure modes, monitoring, what you'd do next          5 min
```

For ML cases, step 4 grows into: data sources → labels → features → model → offline metrics.
Step 7 adds online metrics, A/B tests and drift monitoring.

## Folder layout

```text
system-design/
  PLAN.md
  TEMPLATE.md          design doc template, copied for every case
  numbers.md           the estimation cheat sheet you build yourself
  blocks/              one note per building block, in your own words
  cases/               one design doc per case: NN-name.md
  build/               small Python implementations
  review.csv           cases due for re-design
```

## The daily hour

| Minutes | Block |
|---|---|
| 0–10 | Recall: redraw one old design from memory on paper, then compare it with your doc |
| 10–35 | Learn: one building block or one section of a case |
| 35–55 | Do: build or design |
| 55–60 | Update the case doc, `numbers.md` and `review.csv` |

Weekends with more time: one full 45-minute mock, timed, drawn on paper or in Excalidraw.
Cases come back after 3, 7, 14, 30 and 60 days.

## Phase 0 · Framework and estimation (1 week)

- The 7-step framework, practised on one tiny case: a URL shortener
- Back-of-envelope maths: powers of 2, seconds in a day (~10^5), requests per second from daily users, read/write ratio
- Latency numbers: L1/L2 cache, RAM, SSD, network inside a data center, across regions
- GPU numbers you'll need later: memory per GPU, model weights at fp16/int8/int4, tokens per second
- **Build:** `numbers.md` from your own reading and measurements, never copied whole

Done when: you can go from "100M daily users" to QPS, storage per year and servers needed in 5 minutes.

## Phase 1 · Building blocks (6 weeks)

Read *Designing Data-Intensive Applications* (2nd ed., 2026) alongside this phase.

| Week | Blocks | Build |
|---|---|---|
| 1 | DNS, load balancers (L4/L7), reverse proxies, CDN | — (covered in networking) |
| 2 | Caching: cache-aside, write-through, eviction, TTL, stampede, hot keys | `lru_ttl_cache.py` |
| 3 | Databases: SQL vs NoSQL, indexes, replication, read replicas, isolation levels | Use your PostgreSQL labs |
| 4 | Partitioning and sharding, consistent hashing, rebalancing; CAP and PACELC | `hash_ring.py` |
| 5 | Queues and logs: Kafka-style partitions, consumer groups, at-least-once, idempotency, outbox pattern | `mini_queue.py` |
| 6 | Rate limiting, API gateways, blob storage, search with inverted indexes, observability (metrics, logs, traces) | `rate_limiter.py` (token bucket and sliding window) |

Done when: for each block you can say when to use it, what it costs, and how it fails.

## Phase 2 · Classic designs (6 weeks, 2 a week)

| # | Case | The hard part |
|---|---|---|
| 01 | URL shortener | ID generation, caching reads, analytics |
| 02 | Rate limiter (distributed) | Shared counters, clock edges, fairness |
| 03 | Key-value store | Partitioning, replication, quorum reads and writes |
| 04 | News feed | Fan-out on write vs read, celebrities, ranking hooks |
| 05 | Chat system | WebSocket fan-out, presence, ordering, offline delivery |
| 06 | Notification system | Multiple channels, retries, deduplication, user preferences |
| 07 | Web crawler | Politeness, deduplication, frontier queue, scale |
| 08 | Search autocomplete | Trie vs prefix index, ranking, freshness |
| 09 | File storage and sync | Chunking, deduplication, metadata, conflicts |
| 10 | Video streaming | Transcoding pipeline, adaptive bitrate, CDN |
| 11 | Distributed job scheduler | Exactly-once illusions, leases, retries, cron at scale |
| 12 | Payments-style ledger | Idempotency keys, double-entry, reconciliation |

## Phase 3 · ML system design (6 weeks)

The ML lifecycle, end to end:

```mermaid
flowchart LR
  A[Business goal] --> B[ML task + metric]
  B --> C[Data + labels]
  C --> D[Features]
  D --> E[Train + offline eval]
  E --> F[Serve: batch or online]
  F --> G[A/B test]
  G --> H[Monitor: drift, quality, cost]
  H --> C
```

| Week | Topic | Case |
|---|---|---|
| 1 | Problem framing, metrics (offline vs online), labels, leakage | 13 · Spam / content moderation |
| 2 | Feature stores, training pipelines, batch vs streaming features | 14 · Fraud detection |
| 3 | Two-stage recommenders: candidate retrieval (two-tower, ANN) + ranking | 15 · Video / feed recommendations |
| 4 | Search ranking, learning to rank, query understanding | 16 · Product search |
| 5 | Ads and click-through-rate prediction, calibration, feedback loops | 17 · Ads ranking |
| 6 | Serving, A/B tests, drift, retraining triggers, shadow deploys | 18 · ETA prediction |

**Build:** `two_tower_toy.py`, a tiny two-tower retrieval model on a public dataset, with brute-force
nearest-neighbour search, then an index.

## Phase 4 · LLM systems (7 weeks)

| Week | Topic |
|---|---|
| 1 | Inference basics: prefill vs decode, the KV cache, **memory maths** (weights + KV per token × context × batch), TTFT, inter-token latency, throughput |
| 2 | Serving: continuous batching, PagedAttention (vLLM), prefix caching, quantization, speculative decoding, disaggregated prefill/decode |
| 3 | Scaling: GPU autoscaling, routing across models, multi-tenant LoRA adapters, cost per million tokens |
| 4 | RAG: ingestion, chunking, embeddings, vector indexes (HNSW, IVF), hybrid search with BM25, reranking, citations |
| 5 | Agents and tool use: planning loops, tool schemas, timeouts, sandboxing, state |
| 6 | Evaluation: golden sets, model-graded evals with calibration, faithfulness, online A/B, regression gates |
| 7 | Safety and operations: guardrails, prompt injection, PII, rate limits, semantic caching, tracing, cost control |

| # | Case | The hard part |
|---|---|---|
| 19 | LLM inference service | Batching, KV memory, autoscaling GPUs, SLOs |
| 20 | Enterprise document search with RAG | Ingestion at scale, permissions per document, freshness, citations |
| 21 | LLM gateway | Routing, fallbacks, quotas, caching, observability across providers |
| 22 | Customer-support chatbot | Retrieval + tools + handoff to humans, evals, guardrails |
| 23 | Code completion service | Latency budget under 200 ms, context building, caching |
| 24 | Eval and fine-tuning platform | Datasets, versioning, regression gates, rollout |

**Builds** (Python, local, no paid APIs needed):
- `vector_index.py`: brute force → IVF clustering; compare recall and speed
- `rag_local.py`: chunk your own `bash/` handbook, embed it, retrieve, cite sources
- `llm_gateway.py`: one HTTP endpoint with retries, timeouts, a cache and per-key rate limits (reuse `rate_limiter.py`)

## Phase 5 · Interview mode (ongoing)

- Once a week: one unseen case in 45 minutes, timed, explained out loud, drawn on paper.
- Score yourself afterwards on 6 axes, 1–4 each: requirements, numbers, design, deep dive, trade-offs, communication.
- Each case doc gets a "What I missed" section after every mock.

## Case doc template (TEMPLATE.md)

```text
# NN · Case name
## 1 Requirements      functional / non-functional / out of scope
## 2 Estimates         the maths, shown step by step
## 3 API
## 4 Data              schema + access patterns
## 5 High level        mermaid diagram + the happy path in 5 lines
## 6 Deep dives        2–3, each with options and the trade-off you chose
## 7 Failure modes     what breaks, how you'd notice, what you'd do
## What I missed       after each mock
```

## Sources

| Source | Use for |
|---|---|
| Kleppmann & Riccomini, *Designing Data-Intensive Applications*, 2nd ed. (O'Reilly, 2026) | Phase 1, the foundation |
| Alex Xu, *System Design Interview* vol. 1 and 2 | Phase 2 cases |
| Aminian & Xu, *Machine Learning System Design Interview* | Phase 3 cases |
| Chip Huyen, *Designing Machine Learning Systems* (O'Reilly, 2022) | Phase 3, the lifecycle |
| vLLM blog, "Inside vLLM: Anatomy of a High-Throughput LLM Inference System" (2025) | Phase 4, serving |
| donnemartin/system-design-primer (GitHub, free) | Quick reference for building blocks |

## Progress

- [ ] Phase 0: framework + `numbers.md`
- [ ] Phase 1: 6 weeks of blocks, 4 builds
- [ ] Phase 2: 12 classic cases
- [ ] Phase 3: 6 ML cases + two-tower build
- [ ] Phase 4: 6 LLM cases + 3 builds
- [ ] Phase 5: 10 timed mocks scored
