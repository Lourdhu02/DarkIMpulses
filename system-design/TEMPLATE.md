# NN · Case name

Date: · Time taken: · Mock score: /24

## 1 · Requirements

Functional:
-

Non-functional (latency, scale, availability, consistency, cost):
-

Out of scope:
-

## 2 · Estimates

```text
daily users        =
requests per sec   =   peak =
read : write       =
storage per year   =
bandwidth          =
GPU memory/tokens  =
```

## 3 · API

```text
POST /...
GET  /...
```

## 4 · Data

| Entity | Key fields | Store | Why this store |
|---|---|---|---|
| | | | |

Access patterns:
-

## 5 · High level

```mermaid
flowchart LR
  C[Client] --> LB[Load balancer] --> S[Service] --> D[(Store)]
```

Happy path in 5 lines:
1.

## 6 · Deep dives

### 6.1 ·

| Option | Pros | Cons |
|---|---|---|
| | | |

Chosen, and why:

## 7 · Failure modes

| What breaks | How you notice | What you do |
|---|---|---|
| | | |

## What I missed

-
