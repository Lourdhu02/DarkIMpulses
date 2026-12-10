# Numbers

Fill this in yourself from your reading and your own measurements. Write each source next to its number.

## Powers and time

| Quantity | Value | Source |
|---|---|---|
| 2^10, 2^20, 2^30, 2^40 | | |
| Seconds in a day | | |
| Seconds in a month | | |
| 1M requests/day → requests/sec | | |

## Latency

| Operation | Time | Source |
|---|---|---|
| L1 cache reference | | |
| Main memory reference | | |
| Read 1 MB sequentially from memory | | |
| SSD random read | | |
| Read 1 MB sequentially from SSD | | |
| Round trip within a data center | | |
| Round trip across a continent | | |
| Your own measurement: `ping` to a nearby server | | |

## Storage sizes

| Item | Size | Source |
|---|---|---|
| A tweet-sized text row | | |
| A 1080p minute of video | | |
| A 768-dim float32 embedding | | |
| A 1024-dim float16 embedding | | |

## Throughput

| System | Rough capacity | Source |
|---|---|---|
| One PostgreSQL instance, simple reads/sec | | |
| One Redis instance, ops/sec | | |
| One Kafka partition, MB/sec | | |
| One nginx box, requests/sec | | |

## GPU and LLM

| Quantity | Value | Source |
|---|---|---|
| Memory of the GPUs you use | | |
| Weights of a 7B model at fp16 / int8 / int4 | | |
| KV cache per token for a 7B model | | |
| Tokens/sec per request, decode | | |
| Cost per 1M tokens, your chosen model | | |

## Formulas

```text
requests/sec        = daily requests / 86 400        (peak ≈ 2–3 × average)
storage per year    = writes/day × size × 365 × replicas
model weights       = parameters × bytes per parameter
KV cache per token  = 2 × layers × kv_heads × head_dim × bytes
KV cache total      = per token × context length × concurrent requests
```
