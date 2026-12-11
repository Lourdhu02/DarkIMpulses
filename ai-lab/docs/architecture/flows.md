# Architecture flows

How one message moves through the platform, how long runs survive crashes, and how a change
reaches production.

## 1. Components

```mermaid
flowchart TB
  U[User: web, mobile, chat app, API] --> CDN[CDN + WAF]
  CDN --> GW[API gateway<br/>auth, rate limit, routing]
  GW --> API[services/api<br/>sessions, SSE streaming]
  API --> ORCH[services/orchestrator<br/>agent loop, state machine]
  ORCH --> LLMGW[services/llm-gateway<br/>routing, fallback, cache, budgets]
  LLMGW --> M1[Hosted model A]
  LLMGW --> M2[Hosted model B]
  LLMGW --> M3[Self-hosted model on GPUs]
  ORCH --> TR[services/tool-router<br/>schemas, permissions]
  TR --> T1[Internal APIs]
  TR --> T2[packages/retrieval]
  TR --> T3[Code sandbox]
  TR --> HITL[Human approval queue]
  T2 --> VDB[(Vector DB)]
  ORCH --> Q[[Queue]]
  Q --> WK[services/worker<br/>long runs, checkpoints]
  ORCH --> PG[(Postgres<br/>users, sessions, runs, steps)]
  ORCH --> RC[(Redis<br/>state, locks, cache)]
  ORCH --> GR[packages/guardrails]
  ORCH -.-> OBS[packages/observability]
  OBS -.-> EV[evals + feedback]
```

## 2. One message, streamed

```mermaid
sequenceDiagram
  autonumber
  participant U as User
  participant G as API gateway
  participant A as services/api
  participant GR as guardrails
  participant O as orchestrator
  participant L as llm-gateway
  participant T as tool-router
  participant S as Order service
  participant DB as Postgres
  U->>G: POST /chat "where is my order 812?"
  G->>G: verify token, tenant, rate limit
  G->>A: forward with request id
  A->>DB: load session and history
  A->>GR: check input
  GR-->>A: ok
  A->>O: start run
  A-->>U: SSE open
  O->>L: prompt + tool schemas
  L-->>O: tool call get_order(id=812)
  O->>T: validate args, check user owns 812
  T->>S: GET /orders/812 with scoped token
  S-->>T: status shipped, eta Friday
  T-->>O: result, marked untrusted
  O->>L: history + tool result
  L-->>O: streamed tokens
  O->>GR: check output
  O-->>U: tokens streamed live
  O->>DB: save steps, tokens, cost
```

Real time means: tokens are streamed as they are generated, time to first token is the number
users feel, and every step is saved as it happens so a crash can resume.

## 3. The agent loop

```mermaid
stateDiagram-v2
  [*] --> Plan
  Plan --> CallModel
  CallModel --> ToolCall: model asks for a tool
  CallModel --> Answer: final answer
  ToolCall --> Validate
  Validate --> NeedsApproval: irreversible action
  Validate --> Execute: safe action
  Validate --> CallModel: invalid args, tell the model
  NeedsApproval --> Execute: approved
  NeedsApproval --> Answer: rejected
  Execute --> Observe
  Observe --> CallModel
  CallModel --> Stop: max steps, timeout or budget
  Answer --> OutputGuard
  OutputGuard --> [*]
  Stop --> [*]
```

## 4. Long runs through the queue

```mermaid
sequenceDiagram
  participant U as User
  participant A as services/api
  participant Q as Queue
  participant W as services/worker
  participant DB as Postgres
  participant N as Notifier
  U->>A: POST /runs
  A->>DB: create run, status queued
  A->>Q: enqueue run id
  A-->>U: 202 Accepted with run id
  W->>Q: pull run id
  W->>DB: status running, take lease
  loop each step
    W->>W: model call or tool call
    W->>DB: checkpoint
  end
  W->>DB: status done, result
  W->>N: webhook, email or push
  U->>A: GET /runs/{id}
  A-->>U: result and steps
```

If a worker dies its lease expires and another worker resumes from the last checkpoint.
Tools take idempotency keys, so a retry never acts twice.

## 5. LLM gateway

```mermaid
flowchart LR
  O[orchestrator] --> GW[llm-gateway]
  GW --> C{Cache hit?}
  C -->|yes| R[Return cached]
  C -->|no| B{Tenant budget left?}
  B -->|no| X[Reject 429]
  B -->|yes| RT{Route by task}
  RT -->|hard reasoning| BIG[Large model]
  RT -->|simple, classify| SMALL[Small fast model]
  RT -->|private data| SELF[Self-hosted model]
  BIG -->|error or timeout| FB[Fallback model]
  BIG --> LOG[Log tokens, cost, latency]
  SMALL --> LOG
  SELF --> LOG
  FB --> LOG
```

## 6. Safety layers

```mermaid
flowchart LR
  IN[User input] --> G1[Input guard<br/>size, PII, injection, policy]
  G1 --> AG[Agent]
  DOC[Docs, web, tool output] --> TAG[Marked untrusted]
  TAG --> AG
  AG --> PERM[Permission check<br/>user scope, allowlist]
  PERM --> RISK{Irreversible?}
  RISK -->|yes| HUMAN[Human approval]
  RISK -->|no| RUN[Execute]
  AG --> G2[Output guard<br/>PII, secrets, policy]
  G2 --> OUT[User]
  RUN -.-> AUDIT[(Audit log)]
  HUMAN -.-> AUDIT
```

## 7. Release

```mermaid
flowchart LR
  P[push] --> CI[Lint + unit tests]
  CI --> EV[Offline evals<br/>regression gate]
  EV -->|score drops| BLOCK[Block merge]
  EV -->|pass| IMG[Build image + scan]
  IMG --> STG[Staging + smoke tests]
  STG --> SH[Shadow: real traffic, answers hidden]
  SH --> CAN[Canary 5% then 25%]
  CAN -->|alarm| RB[Auto rollback]
  CAN -->|healthy| FULL[100%]
  FULL --> MON[Online evals + feedback]
  MON -->|bad runs| GOLD[Added to golden set]
  GOLD --> EV
```

## 8. Signals

| Signal | Example alarm |
|---|---|
| Task success rate | Drops 5 points in an hour |
| Time to first token, p95 latency | p95 above 8 s |
| Cost per run and per tenant | 2× the daily baseline |
| Tool error rate | Above 2% for any tool |
| Steps per run | Average rising: the agent is looping |
| Guardrail hits | Spike in injection attempts |
| Approvals pending | Oldest older than 10 minutes |
