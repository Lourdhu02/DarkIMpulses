# Plan · From one loop to a production platform

Nine stages. Each ends in something that runs, and each has an exit test you can show.
Do them in order: every stage depends on the one before.

Pace: weekend sessions of 2+ hours. Roughly 2 weekends per stage.

```mermaid
flowchart LR
  S1[1 Loop] --> S2[2 Real model + tools]
  S2 --> S3[3 Evals]
  S3 --> S4[4 API + streaming]
  S4 --> S5[5 State + queue + worker]
  S5 --> S6[6 Gateway + guardrails]
  S6 --> S7[7 Observability]
  S7 --> S8[8 Containers + CI gate]
  S8 --> S9[9 Deploy + canary]
```

| Stage | Build | Folders | Exit test |
|---|---|---|---|
| 1 | The agent loop as a state machine, driving a real small model served locally on your GPU (Ollama, tool-calling model of 1–4B parameters, streamed). Two real tools: calculator and clock. Hard limits: max steps, timeout, token budget | `services/orchestrator`, `packages/core`, `tests/e2e` | E2E tests against the live model: direct answer, one tool call, chained tool calls, unknown tool, bad arguments, max steps, timeout. Each passes at least 9 of 10 runs |
| 2 | A model client behind one interface (local first, hosted later), streaming tokens, and three more real tools (search docs, look up a record, fetch a URL). Prompts as versioned files | `packages/tools`, `prompts/` | Answers 10 hand-written questions correctly in real time; time to first token and tokens per second are printed per run |
| 3 | Golden set of 50 tasks, scorers, a baseline report | `evals/` | One command prints success rate, tool accuracy, steps, cost, latency, and compares with the baseline |
| 4 | Public API: sessions, `POST /chat` streamed over SSE, `GET /runs/{id}`, `/health`, `/ready` | `services/api` | `curl` shows tokens arriving live; time to first token is measured |
| 5 | Postgres for users, sessions, runs and steps; Redis queue; worker with checkpoints and leases | `db/`, `services/worker` | Kill the worker mid-run; another resumes from the last checkpoint. A retried tool call does not act twice |
| 6 | LLM gateway: routing, fallback, cache, per-tenant budget. Guardrails on input and output. Tool permissions and approval queue | `services/llm-gateway`, `services/tool-router`, `packages/guardrails` | A failing model falls back; an over-budget tenant gets 429; an injected instruction in a document is ignored; a refund waits for approval |
| 7 | Tracing per run, metrics, structured logs, cost accounting, a dashboard | `packages/observability`, `infra/compose` | Open one run and see every step with tokens, cost and time |
| 8 | One image per service, the local stack in compose, CI with tests, the eval gate and an image scan | `infra/docker`, `infra/compose`, `.github/workflows` | `compose up` runs everything; a prompt change that lowers the score fails CI |
| 9 | Deploy to a VM or cluster with HTTPS, staging then prod, shadow then canary, auto rollback, runbooks | `infra/k8s`, `infra/terraform`, `docs/runbooks` | Reachable from your phone; a bad release rolls back on its own |

## Testing against a real model

No fake model anywhere. Every test talks to the real local model, the way production does.
A live model is not deterministic, so tests are written the way top teams write them:

| Practice | What it means |
|---|---|
| Assert behaviour, not wording | Check the tool chosen, the arguments, the step count, that the run stopped and why. Never compare full answer text |
| Pin what can be pinned | Temperature 0, a fixed seed, the exact model tag and quantisation recorded with every result |
| Repeat and count | Each e2e test runs N times; it passes at a threshold (for example 9 of 10). A flaky test is a finding, not noise |
| Real time is measured | Every run records time to first token, tokens per second, total latency |
| Contract tests at every boundary | The model's tool call must match the tool's schema; the API's stream must match its event format |
| Pyramid still applies | Pure logic (limit checks, schema validation, state transitions) gets fast unit tests without the model; everything that involves the model is e2e |
| Failures feed the golden set | Every failing run is saved with its trace and becomes a regression case in `evals/golden` |

## Before each stage

1. Write an ADR in `docs/adr/` for the main decision of the stage (which queue, which vector store, which tracing tool).
2. Draw the flow you are about to build on paper and compare it with `docs/architecture/flows.md`.
3. Write the tests first.

## Progress

- [ ] 1 · Loop with hard limits
- [ ] 2 · Real model and tools
- [ ] 3 · Evals and baseline
- [ ] 4 · API and streaming
- [ ] 5 · State, queue, worker
- [ ] 6 · Gateway, guardrails, approvals
- [ ] 7 · Observability
- [ ] 8 · Containers and CI gate
- [ ] 9 · Deploy and canary
