# System design

Backend, ML and LLM system design for interviews and for real work: estimate first, give every box
a reason, and build the core pieces in Python so the diagrams mean something.

The phases, the daily hour and the sources are in [PLAN.md](PLAN.md). This file is the map.

## Map

| Path | What it is | When you use it |
|---|---|---|
| [PLAN.md](PLAN.md) | The 7-step framework, phases 0 to 5, the daily hour, progress | Start of every week |
| [numbers.md](numbers.md) | Your estimation sheet: powers, latencies, sizes, throughput, GPU numbers, formulas | Phase 0, then every estimate |
| `blocks/` | One note per building block in your own words, plus the numbers from your builds | Phase 1 |
| [cases/CASES.md](cases/CASES.md) | Briefs for the 24 cases, with a check list folded away | Phases 2 to 4 |
| `cases/NN-name.md` | Your design doc for each case, copied from the template | Every case and every re-design |
| [TEMPLATE.md](TEMPLATE.md) | The design doc template: requirements to failure modes, plus "What I missed" | Each new case doc |
| [build/SPECS.md](build/SPECS.md) | Specs for the 8 Python builds: interface, behaviour, edge cases, what to measure | Before each build |
| `build/` | Your builds and their tests | Phases 1, 3 and 4 |
| Dashboard, Work, System design | The case list and the cases due for re-design | Every session |
| `../quiz/banks/system-design/` | One quiz per topic group; a topic is done when its quiz is passed | When a phase section is finished |

## How the pieces fit

```mermaid
flowchart LR
  N[numbers.md] --> B[Block note]
  B --> BU[Build + measure]
  BU --> B
  B --> C[Case doc, 45 min]
  N --> C
  C --> K[Check list in CASES.md]
  K --> M[What I missed]
  M --> R[Done in the dashboard]
  R -->|due| C
  C --> Q[Quiz]
  Q -->|pass| D[Topic done]
  Q -->|fail| B
```

1. **Numbers.** Fill `numbers.md` yourself in phase 0, with a source next to every value. Every
   case starts with estimates taken from it, and builds add measured numbers to it.
2. **Blocks and builds.** For each building block, write a note in `blocks/`. Where the plan names
   a build, write the tests from `build/SPECS.md` first, then the code, then record the measured
   numbers in the note the spec names.
3. **Cases.** Read a brief in `cases/CASES.md`, copy the template to `cases/NN-name.md`, design
   for 45 minutes, and only then open the check list. Gaps go into "What I missed" in your own
   words.
4. **Reviews.** Press Done on every finished case in the dashboard and re-design it from a blank page after
   3, 7, 14, 30 and 60 days. Columns: `id,case,phase,first_done,last_review,next_review,step,score`,
   where `score` is the mock score out of 24.
5. **Quiz.** A topic counts as done only when its quiz in `quiz/banks/system-design/` is passed.
   If you already know a topic, take its quiz first: passing it is the test-out path.

## Quizzes

| Quiz | Phase | Covers |
|---|---|---|
| 01–02 | 0 · Framework and estimation | The framework, QPS, storage, bandwidth, GPU memory, tokens and GPUs |
| 03–09 | 1 · Building blocks | Storage and indexes, replication, partitioning, caching, queues, load balancing and rate limiting, reliability |
| 10–11 | 2 · Classic designs | Trade-offs from cases 01–06 and 07–12 |
| 12 | 3 · ML system design | Two-stage recommenders, feature stores, skew, batch vs online inference |
| 13–15 | 4 · LLM systems | Serving and cost; RAG and tool use; gateways, evals and guardrails |

Explain questions are the heart of this track: say what you would choose, what it costs and how it
fails, then tick only the rubric points your answer really covered.
