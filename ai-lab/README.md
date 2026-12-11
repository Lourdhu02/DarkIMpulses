# ai-lab · A production agent platform, built by hand

A real-time agent platform laid out the way enterprise teams run one. It has streaming chat, an
orchestrated agent loop, an LLM gateway, permissioned tools, async workers, layered guardrails,
tracing, evals and a gated release pipeline.

This folder is a project root. Treat it as its own repository: every path below is relative to `ai-lab/`.

The build order and exit criteria are in [PLAN.md](PLAN.md); the system flows are in
[docs/architecture/flows.md](docs/architecture/flows.md).

## Layout

```text
ai-lab/
  services/                 deployable processes, one container each
    api/                    public HTTP API: auth context, sessions, SSE streaming, run endpoints
    orchestrator/           the agent loop as a state machine: plan, call model, call tool, stop
    worker/                 pulls long runs from the queue, checkpoints every step, resumes on crash
    llm-gateway/            one door to every model: routing, fallback, cache, budgets, audit
    tool-router/            validates tool calls, checks permissions, executes, approval queue
  packages/                 shared libraries imported by services, never deployed alone
    core/                   config loading, schemas, errors, ids, clock
    tools/                  one module per tool, each with a strict input and output schema
    guardrails/             input and output checks: size, PII, injection, policy
    retrieval/              chunking, embedding, vector search, reranking
    observability/          tracing, metrics, structured logging, cost accounting
  prompts/                  versioned prompt files, never inline strings
    system/                 system prompts per agent, one file per version
    tools/                  tool descriptions shown to the model
  evals/                    the gate before anything ships
    golden/                 real tasks with expected outcomes
    scorers/                task success, tool choice, arguments, steps, cost, latency
    reports/                eval results per commit, compared against the baseline
  tests/
    unit/                   fast, no network, fake model client
    integration/            real Postgres and Redis in containers, fake model
    e2e/                    the whole stack through the public API
    load/                   concurrency, time to first token, p95 latency, cost under load
  db/
    migrations/             schema changes, forward only, one file per change
    seeds/                  fixture data for dev and tests
  configs/                  settings per environment; secrets never live here
    dev/  staging/  prod/
  infra/
    docker/                 one image definition per service
    compose/                local stack: services, Postgres, Redis, vector DB, tracing UI
    k8s/                    manifests: base plus staging and prod overlays
    terraform/              cloud resources: network, database, cache, secrets, registry
  docs/
    architecture/           flows and component boundaries
    adr/                    architecture decision records, one per decision
    runbooks/               what to do when an alarm fires
  scripts/                  dev tasks: bootstrap, seed, run evals, load test
  .github/workflows/        CI: tests, evals gate, image build, scan, deploy
```

`.github/workflows/` only runs when `ai-lab` is the root of its own repository. Inside the
DarkIMpulses repo it is a placeholder.

## Rules

1. **Every box has one job.** A service that does two jobs gets split.
2. **Nothing ships without evals.** A prompt, model or tool change that lowers the golden-set score fails CI.
3. **Tool output is data, never instructions.** Every tool result is marked untrusted.
4. **Every action is traceable.** Each run has one trace: every model call and tool call, with tokens, cost and time.
5. **Irreversible actions need a human.** Refunds, deletes and outbound messages go through the approval queue.
6. **Secrets live in a secrets manager.** Never in configs, images or the repo.
7. **Every run has hard limits.** Maximum steps, wall-clock timeout, cost budget, tool allowlist.
8. **Write it by hand.** Specs say what to build; the code is yours.
