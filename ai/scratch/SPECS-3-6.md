# Specs · phases 3–6 and the phase 8 drill list

What to build from scratch in phases 3–6, and how you will know it is right.
Each item gives the interface, the required behaviour, a test oracle with tolerances, edge cases,
library rules and a done-when line. It never says how to build it. The papers, your notes and
your own derivations are where the how comes from.

Paths are relative to `ai/`. Each item is one module and one test file:
`scratch/phaseK/<name>.py` and `scratch/phaseK/test_<name>.py`.

## How to work

1. **Read first.** Read the cited paper sections and the item. Do not open the source of nanoGPT,
   Hugging Face modelling code, Triton tutorials or any other reference implementation until your
   own version passes. Oracles are called as black boxes from the test file only.
2. **Tests before code.** Write `test_<name>.py` first: oracle comparisons, shape checks, the edge
   cases listed, and the property tests. Run it and watch every test fail. Then implement.
3. **Run with pytest.** `pytest -q scratch/phase3/test_rope.py`. Fix a seed in every test
   (`torch.manual_seed`, `np.random.default_rng`). Mark GPU-only tests with
   `pytest.mark.skipif(not torch.cuda.is_available(), ...)`.
4. **Compare with `torch.testing.assert_close`**, always with explicit `atol` and `rtol`.
5. **Tolerances.** Use these unless the item says otherwise.

   | Setting | atol | rtol | Use |
   |---|---|---|---|
   | float64, CPU | 1e-10 | 1e-8 | exact maths, gradient checks, loss formulas |
   | float32, CPU | 1e-5 | 1e-4 | most module-vs-oracle tests |
   | float32, GPU | 1e-4 | 1e-4 | with TF32 turned off |
   | TF32 matmuls (GPU default in some paths) | 1e-2 | 1e-2 | Triton `tl.dot` on fp32 by default |
   | bf16 / fp16 | 2e-2 | 2e-2 | compare against an fp32 oracle cast to the same dtype |
   | integers, token ids, schedules | exact | exact | tokenizers, samplers under greedy, schedulers |

   When a float32 test fails, rerun it in float64. If float64 passes tightly, the gap is rounding,
   not a bug; note it and set the float32 tolerance from the observed error, not from hope.
   Reductions over long axes (vocab of 50k, sequences of 4k) may need atol 1e-4 in float32.
6. **Gradients.** Anything with a custom backward gets `torch.autograd.gradcheck` in float64 on
   small shapes, plus a float32 comparison against the oracle's autograd gradients.
7. **Hardware.** Everything runs on CPU except P4.1 and P4.2 (Triton needs a CUDA GPU, in WSL).
   P4.4 bf16 and the P4 benchmarks are much more informative on a GPU. Multi-process items
   (P4.5–P4.7) run with the `gloo` backend on CPU when you have one GPU; their numbers are then
   relative only.
8. **Libraries, everywhere unless an item says otherwise.**
   - Allowed in implementations: `torch` tensors and tensor ops, `torch.nn.Module`,
     `nn.Parameter`, `nn.init`, `numpy`, `regex`, the standard library, `einops`, `jaxtyping`.
   - Banned in implementations: the library version of the thing you are building, and the layer
     classes it would hide (`nn.Linear`, `nn.Embedding`, `nn.LayerNorm`, `nn.RMSNorm`,
     `nn.MultiheadAttention`, `F.scaled_dot_product_attention`, `F.cross_entropy`,
     `torch.softmax` and `F.softmax` inside a module you are building, `torch.optim.*`).
     Use your phase 0 softmax and your phase 2 linear layer and AdamW.
   - Oracles (`transformers`, `tiktoken`, `peft`, `trl`, `torch.nn.functional`, `torch.optim`)
     are imported only inside test files.
9. **Done means done-when.** An item is finished when every line of its done-when holds. Then:
   - write 2–5 cards in `../cards.md` under its phase;
   - add a row to `../rebuild.csv`:
     `id,name,phase,first_built,last_rebuild,next_rebuild,step,minutes`, for example
     `P3.4,rope,3,2027-02-01,,2027-02-04,3,95`. `step` is the interval in days just scheduled
     (3, 7, 14, 30, 60); `minutes` is how long the build or the latest rebuild took.
     Rebuilds are from a blank file against your own test file, which you keep.
   - tick it in the checklist below.

## CS336 mapping

Checked against github.com/stanford-cs336 in December 2026. The `assignment1-basics` README is
titled Spring 2025 (last commit April 2026); `assignment2-systems`, `assignment3-scaling` and
`assignment5-alignment` are titled Spring 2026; `assignment4-data` also exists. Each repo has a
`tests/adapters.py`: wire your functions into it and run `uv run pytest` as a second oracle.

| Item | CS336 part | Adapter or handout section |
|---|---|---|
| P3.1 bpe_tokenizer | A1 | `run_train_bpe`, `get_tokenizer` |
| P3.2 embedding | A1 | `run_embedding` (and `run_linear` for your phase 2 linear) |
| P3.3 multihead_attention | A1 | `run_scaled_dot_product_attention`, `run_multihead_self_attention`, `run_softmax` |
| P3.4 rope | A1 | `run_rope`, `run_multihead_self_attention_with_rope` |
| P3.5 rmsnorm | A1 | `run_rmsnorm` |
| P3.6 swiglu | A1 | `run_swiglu`, `run_silu` |
| P3.7 transformer_block | A1 | `run_transformer_block` |
| P3.8 transformer_lm | A1 | `run_transformer_lm` |
| P3.9 cross_entropy | A1 | `run_cross_entropy` |
| P3.10 data_loader | A1 | `run_get_batch` |
| P3.11 train_loop | A1 | `get_adamw_cls`, `run_get_lr_cosine_schedule`, `run_gradient_clipping`, `run_save_checkpoint`, `run_load_checkpoint` |
| P3.12 sampling | A1 | decoding section of the handout (no adapter test) |
| P3.13 kv_cache, P3.14 grouped_query_attention | none | beyond the assignment |
| P3.15 scaling_sweep | A3 | the handout's IsoFLOP task, run locally instead of through the course API |
| P4.2 flash_attention_fwd | A2 | `get_flashattention_autograd_function_pytorch`, `..._triton` |
| P4.3 profiling, P4.4 mixed_precision | A2 | benchmarking, profiling and mixed-precision sections |
| P4.5 ddp | A2 | `get_ddp`, `ddp_on_after_backward` |
| P4.6 zero1_optimizer | A2 | `get_sharded_optimizer` (stretch: `get_fsdp`, `fsdp_gather_full_params`) |
| P4.1 fused_softmax, P4.7 tensor_parallel_linear | none | beyond the assignment |
| P5.1 sft | A5 | `run_tokenize_prompt_and_output`, `get_packed_sft_dataset`, `run_iterate_batches` |
| P5.4 dpo_loss | A5 | `run_compute_per_instance_dpo_loss` |
| P5.6 gsm8k_reward | A5 | `run_parse_gsm8k_response`, `run_compute_rollout_rewards` |
| P5.7 grpo | A5 | `run_get_response_log_probs`, `run_compute_group_normalized_rewards`, `run_compute_policy_gradient_loss`, `run_aggregate_loss_across_microbatch`, `run_grpo_train_step` |
| P5.2 lora, P5.3 reward_model, P5.5 ppo | A5 supplement or none | the A5 supplement covers RLHF; LoRA is beyond the assignment |
| Phase 6 | none | beyond the course |

CS336 A4 (data filtering and deduplication) and the phase 3 evaluation week have no item here;
follow the A4 handout directly.

## Progress

Phase 3
- [ ] P3.1 bpe_tokenizer
- [ ] P3.2 embedding
- [ ] P3.3 multihead_attention
- [ ] P3.4 rope
- [ ] P3.5 rmsnorm
- [ ] P3.6 swiglu
- [ ] P3.7 transformer_block
- [ ] P3.8 transformer_lm
- [ ] P3.9 cross_entropy
- [ ] P3.10 data_loader
- [ ] P3.11 train_loop
- [ ] P3.12 sampling
- [ ] P3.13 kv_cache
- [ ] P3.14 grouped_query_attention
- [ ] P3.15 scaling_sweep

Phase 4
- [ ] P4.1 fused_softmax
- [ ] P4.2 flash_attention_fwd
- [ ] P4.3 profiling
- [ ] P4.4 mixed_precision
- [ ] P4.5 ddp
- [ ] P4.6 zero1_optimizer
- [ ] P4.7 tensor_parallel_linear

Phase 5
- [ ] P5.1 sft
- [ ] P5.2 lora
- [ ] P5.3 reward_model
- [ ] P5.4 dpo_loss
- [ ] P5.5 ppo
- [ ] P5.6 gsm8k_reward
- [ ] P5.7 grpo

Phase 6
- [ ] P6.1 beam_search
- [ ] P6.2 speculative_decoding
- [ ] P6.3 int8_linear
- [ ] P6.4 continuous_batching
- [ ] P6.5 eval_harness

Phase 8
- [ ] every drill passed once inside its time limit

---

## Phase 3 · Transformers and LLMs from scratch

Shape names used below: B batch, T sequence, C model width (`d_model`), H query heads,
H_kv key/value heads, D head width (C / H), V vocabulary, F feed-forward width (`d_ff`).

### P3.1 · bpe_tokenizer

Path: `scratch/phase3/bpe_tokenizer.py`, `scratch/phase3/test_bpe_tokenizer.py`

**Read.** Sennrich, Haddow, Birch, *Neural Machine Translation of Rare Words with Subword Units*,
2016, arXiv:1508.07909. Radford et al., *Language Models are Unsupervised Multitask Learners*,
2019 (GPT-2 report, not on arXiv), section on input representation. CS336 A1 handout, BPE section.

**Interface.**

```python
def train_bpe(
    input_path: str | os.PathLike,
    vocab_size: int,
    special_tokens: list[str],
) -> tuple[dict[int, bytes], list[tuple[bytes, bytes]]]: ...

class Tokenizer:
    def __init__(self, vocab: dict[int, bytes], merges: list[tuple[bytes, bytes]],
                 special_tokens: list[str] | None = None) -> None: ...
    @classmethod
    def from_files(cls, vocab_path: str, merges_path: str,
                   special_tokens: list[str] | None = None) -> "Tokenizer": ...
    def encode(self, text: str) -> list[int]: ...
    def encode_iterable(self, chunks: Iterable[str]) -> Iterator[int]: ...
    def decode(self, ids: list[int]) -> str: ...
```

**Behaviour.**
- Byte-level: the initial vocabulary is all 256 single bytes plus each special token. Assign ids in
  the order the A1 handout specifies, so the A1 tests apply unchanged.
- `vocab_size` counts bytes, special tokens and merges together. Merges are returned in the order
  they were learned.
- Text is pre-tokenized with the GPT-2 pre-tokenizer pattern given in the A1 handout. Merges never
  cross a pre-token boundary.
- Special tokens split the text before pre-tokenization. They are never merged with anything and
  never counted as ordinary bytes during training.
- Ties in pair frequency are broken by the lexicographically greater pair (compared as bytes), as
  the A1 handout specifies.
- `encode` applies merges in the order they were learned. With overlapping special tokens, the
  longest match wins.
- `decode` concatenates bytes and decodes as UTF-8, replacing invalid sequences with U+FFFD.
- `encode_iterable` never holds the whole input in memory, and gives the same ids as `encode` on
  the joined text when chunks are lines of a file.

**Oracle.**
- Load the GPT-2 vocabulary and merges from the A1 fixtures (`tests/fixtures/gpt2_vocab.json`,
  `gpt2_merges.txt`) into your `Tokenizer`. Ids must equal `tiktoken.get_encoding("gpt2")` exactly
  for: empty string, one ASCII character, one multibyte character, an ASCII paragraph, a Unicode
  paragraph with emoji, and text containing `<|endoftext|>` (pass it to tiktoken through
  `allowed_special`).
- Training: on the A1 fixture `corpus.en` with `vocab_size=500` and
  `special_tokens=["<|endoftext|>"]`, your merges must equal `train-bpe-reference-merges.txt`
  exactly, and your vocabulary values must equal the reference vocabulary as a set.
- Round trip: `decode(encode(s)) == s` for every test string.
- Hugging Face `tokenizers` is not an oracle for merge lists: its pre-tokenizer and tie-breaking
  differ. Use it only for round-trip comparisons if at all.

**Edge cases.** Empty input. Text that is only special tokens. Two special tokens back to back.
A special token next to whitespace. `special_tokens` empty, so `<|endoftext|>` is ordinary text.
`vocab_size` at or below the initial vocabulary size (no merges). `\r\n` line endings. Decoding a
slice of ids that ends in the middle of a multibyte character.

**Libraries.** `regex` (needed for `\p{L}`), `multiprocessing`, `collections`. Banned:
`tiktoken`, `tokenizers`, `sentencepiece` in the implementation.

**Done when.**
- All oracle tests and the A1 tokenizer and BPE-training tests pass.
- A 10,000-token vocabulary trained on TinyStories in under 30 minutes on CPU, with peak memory
  noted.
- Recorded: longest token, compression ratio (bytes per token) on a held-out sample, and encode
  throughput in bytes per second.

### P3.2 · embedding

Path: `scratch/phase3/embedding.py`, `scratch/phase3/test_embedding.py`

**Interface.**

```python
class Embedding(nn.Module):
    def __init__(self, num_embeddings: int, embedding_dim: int,
                 device: torch.device | None = None, dtype: torch.dtype | None = None) -> None: ...
    def forward(self, token_ids: Int[Tensor, "..."]) -> Float[Tensor, "... C"]: ...
```

**Behaviour.** One parameter named `weight` of shape (V, C), initialised as the A1 handout says.
Accepts any number of leading dimensions and both `int64` and `int32` ids. Reuse your phase 2
linear layer for every projection in phase 3; it needs a no-bias mode with weight shape
(out, in), which is what `run_linear` expects.

**Oracle.** `torch.nn.functional.embedding` with the same weight: exact equality. Gradient on
`weight` equal to the oracle's, exact, including repeated ids in one batch.

**Edge cases.** Id equal to V or negative raises. Empty id tensor. Repeated ids.

**Libraries.** Banned: `nn.Embedding`, `F.embedding`.

**Done when.** Oracle and A1 `run_embedding` tests pass.

### P3.3 · multihead_attention

Path: `scratch/phase3/multihead_attention.py`, `scratch/phase3/test_multihead_attention.py`

**Read.** Vaswani et al., *Attention Is All You Need*, 2017, arXiv:1706.03762, section 3.2.

**Interface.**

```python
def scaled_dot_product_attention(
    q: Float[Tensor, "... Tq D"],
    k: Float[Tensor, "... Tk D"],
    v: Float[Tensor, "... Tk Dv"],
    mask: Bool[Tensor, "... Tq Tk"] | None = None,
) -> Float[Tensor, "... Tq Dv"]: ...

class MultiHeadSelfAttention(nn.Module):
    def __init__(self, d_model: int, num_heads: int,
                 rope: "RotaryPositionalEmbedding | None" = None) -> None: ...
    def forward(self, x: Float[Tensor, "B T C"],
                token_positions: Int[Tensor, "B T"] | None = None) -> Float[Tensor, "B T C"]: ...
```

**Behaviour.**
- In `mask`, `True` means the query may attend to that key (the same meaning as a boolean
  `attn_mask` in PyTorch's SDPA).
- The module is causal. Parameters `q_proj`, `k_proj`, `v_proj`, `output_proj`, each (C, C), no
  bias. `d_model % num_heads != 0` raises.
- No inf or NaN for inputs scaled to magnitude 1e4.

**Oracle.**
- Function: `F.scaled_dot_product_attention(q, k, v, attn_mask=mask)` and, for the causal case,
  `is_causal=True`. float32 atol 1e-5, float64 atol 1e-10.
- Module: `nn.MultiheadAttention(C, H, bias=False, batch_first=True)` with your weights copied
  into it (its `in_proj_weight` is q, k, v stacked), called with a causal mask. float32 atol 1e-5.
- Gradients of q, k, v against the oracle's autograd in float64.
- A1 tests `run_scaled_dot_product_attention`, `run_multihead_self_attention`.

**Edge cases.** T = 1. Batch dims beyond one (`(B, H, T, D)` and `(B, T, D)`). A mask row that is
all `False`: decide the behaviour, document it, and test it; a causal mask never produces one.
Large logits.

**Libraries.** Banned: SDPA, `nn.MultiheadAttention`, `torch.softmax`. Use your phase 0 softmax.

**Done when.** All oracle tests and the A1 attention tests pass.

### P3.4 · rope

Path: `scratch/phase3/rope.py`, `scratch/phase3/test_rope.py`

**Read.** Su et al., *RoFormer: Enhanced Transformer with Rotary Position Embedding*, 2021,
arXiv:2104.09864, section 3.

**Interface.**

```python
class RotaryPositionalEmbedding(nn.Module):
    def __init__(self, theta: float, d_k: int, max_seq_len: int,
                 device: torch.device | None = None) -> None: ...
    def forward(self, x: Float[Tensor, "... T D"],
                token_positions: Int[Tensor, "... T"]) -> Float[Tensor, "... T D"]: ...
```

**Behaviour.**
- No learnable parameters. Any precomputed tables are buffers that are not saved in `state_dict`.
- Positions are arbitrary integers in `[0, max_seq_len)`, not necessarily `0..T-1` (the KV cache
  depends on this). `token_positions` broadcasts against `x.shape[:-1]`, so `(B, T)` positions
  work with `(B, H, T, D)` inputs.
- Odd `d_k` raises. Position outside the range raises.
- Pairing convention: RoFormer and CS336 rotate adjacent pairs of dimensions. Hugging Face Llama
  pairs dimension i with dimension i + D/2. State in the test which fixed permutation of the last
  dimension maps one convention to the other, and apply it to inputs and outputs when comparing.

**Oracle.**
- `transformers.models.llama.modeling_llama`: `LlamaRotaryEmbedding` (default rope type,
  `rope_theta = theta`) and `apply_rotary_pos_emb`, under the permutation above. float32 atol 1e-5.
- Property tests: position 0 is the identity; the norm of each rotated pair is preserved
  (atol 1e-6); the dot product of a rotated query at position m and a rotated key at position n is
  unchanged when both positions shift by the same amount (float32 atol 1e-4).
- A1 tests `run_rope`, `run_multihead_self_attention_with_rope`.

**Edge cases.** T = 1. Non-contiguous input. bf16 input: output dtype equals input dtype.

**Done when.** All tests pass, and attention in P3.3 accepts this module.

### P3.5 · rmsnorm

Path: `scratch/phase3/rmsnorm.py`, `scratch/phase3/test_rmsnorm.py`

**Read.** Zhang, Sennrich, *Root Mean Square Layer Normalization*, 2019, arXiv:1910.07467.

**Interface.**

```python
class RMSNorm(nn.Module):
    def __init__(self, d_model: int, eps: float = 1e-5,
                 device: torch.device | None = None, dtype: torch.dtype | None = None) -> None: ...
    def forward(self, x: Float[Tensor, "... C"]) -> Float[Tensor, "... C"]: ...
```

**Behaviour.** One gain parameter `weight` of shape (C,), initialised to ones. Internal arithmetic
in float32 when the input is bf16 or fp16; the output has the input's dtype.

**Oracle.** `torch.nn.functional.rms_norm(x, (C,), weight, eps)` and `LlamaRMSNorm` from
`transformers`: float32 atol 1e-6. bf16 input: compare with the oracle run in float32 and cast,
atol 2e-2. Gradients in float64 via `gradcheck`.

**Edge cases.** All-zero input row (finite output). eps actually used (test with a tiny input).
One leading dim and three leading dims.

**Done when.** Oracle and A1 `run_rmsnorm` tests pass.

### P3.6 · swiglu

Path: `scratch/phase3/swiglu.py`, `scratch/phase3/test_swiglu.py`

**Read.** Shazeer, *GLU Variants Improve Transformer*, 2020, arXiv:2002.05202.

**Interface.**

```python
def silu(x: Float[Tensor, "..."]) -> Float[Tensor, "..."]: ...

class SwiGLU(nn.Module):
    def __init__(self, d_model: int, d_ff: int | None = None) -> None: ...
    def forward(self, x: Float[Tensor, "... C"]) -> Float[Tensor, "... C"]: ...
```

**Behaviour.** Parameters `w1` (F, C), `w2` (C, F), `w3` (F, C), no bias, named as in the A1
handout. When `d_ff` is None, use the default width rule in the A1 handout.

**Oracle.** `silu` against `F.silu`, float32 atol 1e-6. The module against `LlamaMLP` with
`hidden_act="silu"` and copied weights (`gate_proj` = w1, `up_proj` = w3, `down_proj` = w2),
float32 atol 1e-5.

**Libraries.** `torch.sigmoid` allowed. Banned: `F.silu` in the implementation.

**Done when.** Oracle and A1 `run_swiglu`, `run_silu` tests pass.

### P3.7 · transformer_block

Path: `scratch/phase3/transformer_block.py`, `scratch/phase3/test_transformer_block.py`

**Read.** Xiong et al., *On Layer Normalization in the Transformer Architecture*, 2020,
arXiv:2002.04745 (pre-norm). A1 handout, transformer block section.

**Interface.**

```python
class TransformerBlock(nn.Module):
    def __init__(self, d_model: int, num_heads: int, d_ff: int,
                 max_seq_len: int, theta: float) -> None: ...
    def forward(self, x: Float[Tensor, "B T C"],
                token_positions: Int[Tensor, "B T"] | None = None) -> Float[Tensor, "B T C"]: ...
```

**Behaviour.** Pre-norm: two residual sublayers, causal multi-head self-attention with RoPE
(P3.3, P3.4) and SwiGLU (P3.6), each preceded by its own RMSNorm (P3.5). When
`token_positions` is None, positions are `0..T-1`.

**Oracle.**
- `LlamaDecoderLayer` from `transformers`, built from a `LlamaConfig` with matching width, heads,
  `num_key_value_heads = num_heads`, `intermediate_size = d_ff`, `rms_norm_eps`, `rope_theta`, and
  no biases. Copy your weights in; the RoPE convention difference from P3.4 applies to the rows of
  `q_proj` and `k_proj` within each head. Check the layer's current `forward` signature: it takes
  precomputed position embeddings from `LlamaRotaryEmbedding`. float32 atol 1e-4.
- Causality: changing tokens after position t leaves outputs at positions up to t unchanged
  (atol 1e-6).
- A1 test `run_transformer_block`.

**Done when.** All tests pass.

### P3.8 · transformer_lm

Path: `scratch/phase3/transformer_lm.py`, `scratch/phase3/test_transformer_lm.py`

**Interface.**

```python
class TransformerLM(nn.Module):
    def __init__(self, vocab_size: int, context_length: int, d_model: int, num_layers: int,
                 num_heads: int, d_ff: int, rope_theta: float, tie_embeddings: bool = False) -> None: ...
    def forward(self, token_ids: Int[Tensor, "B T"]) -> Float[Tensor, "B T V"]: ...

def count_parameters(model: nn.Module) -> int: ...
def forward_flops(vocab_size: int, context_length: int, d_model: int, num_layers: int,
                  num_heads: int, d_ff: int) -> dict[str, int]: ...
```

**Behaviour.** Embedding, `num_layers` blocks, final RMSNorm, output projection. Returns
unnormalised logits. T > `context_length` raises. `forward_flops` returns matmul FLOPs per
forward pass broken down by component (attention projections, attention scores, feed-forward,
output projection).

**Oracle.**
- `LlamaForCausalLM` from a tiny `LlamaConfig` (for example V = 97, C = 64, 2 layers, 4 heads)
  with your weights copied in: logits float32 atol 1e-4.
- `count_parameters` equals `sum(p.numel())` and equals the number you derive by hand for the A1
  TinyStories configuration; write that hand-derived number into the test as a constant.
- `forward_flops` total is within 1 percent of a count from `torch.utils.flop_counter.FlopCounterMode`
  on the same configuration.
- A1 test `run_transformer_lm`.

**Edge cases.** T = 1. T = `context_length`. `tie_embeddings=True` gives one shared tensor.

**Done when.** All tests pass, and the A1 handout's resource-accounting questions for the GPT-2
configurations are answered in `notes/` using `forward_flops`.

### P3.9 · cross_entropy

Path: `scratch/phase3/cross_entropy.py`, `scratch/phase3/test_cross_entropy.py`

**Interface.**

```python
def cross_entropy(
    logits: Float[Tensor, "... V"],
    targets: Int[Tensor, "..."],
    ignore_index: int | None = -100,
    reduction: Literal["mean", "sum", "none"] = "mean",
) -> Float[Tensor, ""] | Float[Tensor, "..."]: ...

def perplexity(mean_loss: float) -> float: ...
```

**Behaviour.** Mean over non-ignored positions. Finite for logits of magnitude 1e4 in float32.
Does not materialise a full softmax probability tensor in float64.

**Oracle.** `F.cross_entropy(logits.reshape(-1, V), targets.reshape(-1), ignore_index=-100,
reduction=...)`. float32 atol 1e-5 rtol 1e-5; float64 atol 1e-12. Gradients against the oracle's
autograd. A1 test `run_cross_entropy`.

**Edge cases.** V = 50,257. Every target ignored with `reduction="mean"`: match the oracle's
result (NaN) or raise, and document which. Targets of dtype int32. A single position.

**Done when.** All tests pass.

### P3.10 · data_loader

Path: `scratch/phase3/data_loader.py`, `scratch/phase3/test_data_loader.py`

**Interface.**

```python
def write_tokens(path: str | os.PathLike, ids: Iterable[int], dtype: np.dtype = np.uint16) -> int: ...
def open_tokens(path: str | os.PathLike, dtype: np.dtype = np.uint16) -> np.memmap: ...
def get_batch(
    dataset: npt.NDArray, batch_size: int, context_length: int, device: str,
    rng: np.random.Generator | None = None,
) -> tuple[Int[Tensor, "B T"], Int[Tensor, "B T"]]: ...
```

**Behaviour.**
- Tokens are stored on disk as a flat array; `uint16` when V < 65,536, otherwise `uint32`
  (`write_tokens` raises if an id does not fit).
- `get_batch` reads only the windows it needs from a memmap. It returns `int64` inputs and
  next-token targets on `device`. Start positions are uniform over every valid start.
- Same `rng` state gives the same batch.

**Oracle.** No external oracle. Property tests:
- `y[:, :-1] == x[:, 1:]` and every row of `x` followed by the last element of `y` is a
  contiguous window of `dataset`.
- Over 20,000 draws from a dataset of length 50 with T = 8, every valid start appears and the
  first and last valid starts are both reachable; a chi-square test of start counts against
  uniform has p > 0.001.
- On a 1 GB token file, process memory grows by far less than the file size while sampling.
- A1 test `run_get_batch`.

**Edge cases.** Dataset length exactly T + 1 (one valid start). Length at most T raises.
`device="cuda"` when available.

**Done when.** All tests pass, and TinyStories train and validation splits are tokenized with
P3.1 and stored as token files.

### P3.11 · train_loop

Path: `scratch/phase3/train_loop.py`, `scratch/phase3/test_train_loop.py`

**Read.** Loshchilov, Hutter, *Decoupled Weight Decay Regularization*, 2017, arXiv:1711.05101.
A1 handout sections on the learning-rate schedule, gradient clipping and checkpointing.

**Interface.**

```python
def lr_cosine_schedule(it: int, max_learning_rate: float, min_learning_rate: float,
                       warmup_iters: int, cosine_cycle_iters: int) -> float: ...
def clip_gradients(parameters: Iterable[nn.Parameter], max_l2_norm: float,
                   eps: float = 1e-6) -> float: ...       # returns the norm before clipping
def save_checkpoint(model: nn.Module, optimizer: torch.optim.Optimizer, iteration: int,
                    out: str | os.PathLike | BinaryIO, extra: dict | None = None) -> None: ...
def load_checkpoint(src: str | os.PathLike | BinaryIO, model: nn.Module,
                    optimizer: torch.optim.Optimizer) -> tuple[int, dict]: ...

@dataclass
class TrainConfig: ...   # paths, model shape, batch size, steps, lr schedule, clip norm,
                         # weight decay, betas, eval and checkpoint intervals, seed, device, dtype
def train(cfg: TrainConfig) -> None: ...
```

**Behaviour.**
- The optimizer is your phase 2 AdamW (a `torch.optim.Optimizer` subclass you wrote).
- Clipping uses the global L2 norm over all gradients; parameters without gradients are skipped.
- A checkpoint holds model, optimizer, iteration, the data-sampling RNG state and the config, so a
  resumed run continues exactly.
- `train` logs train loss, validation loss and perplexity, learning rate, gradient norm,
  tokens per second, and wall time, to a CSV or to a tracker.

**Oracle.**
- AdamW: 50 steps on the same small model and data as `torch.optim.AdamW` with identical
  hyperparameters; parameters float32 atol 1e-6 on CPU. A1 `get_adamw_cls` test.
- Clipping: gradients after your function equal those after `torch.nn.utils.clip_grad_norm_`
  (atol 1e-6), and the returned norm matches; A1 `run_gradient_clipping`.
- Schedule: values at iteration 0, the end of warmup, mid-cosine, the end of the cycle and beyond
  it, against numbers you computed by hand and wrote into the test (atol 1e-12);
  A1 `run_get_lr_cosine_schedule`.
- Resume: 20 steps straight versus 10 steps, save, new objects, load, 10 steps. Parameters are
  bit-identical on CPU. A1 checkpoint tests.
- Overfit: a single batch of 8 sequences reaches loss below 0.1 within 500 steps.

**Edge cases.** `warmup_iters = 0`. Loss NaN: training stops with a clear error and the last good
checkpoint kept. Resume from the last checkpoint after a killed process.

**Done when.**
- All tests pass.
- TinyStories run with the A1 model configuration reaches the validation loss target stated in the
  current A1 handout (1.45 at the time of writing). Record the token budget, wall time and
  hardware.
- A learning-rate sweep of at least 5 values, including one that diverges, with the curves saved
  and the edge of stability noted.

### P3.12 · sampling

Path: `scratch/phase3/sampling.py`, `scratch/phase3/test_sampling.py`

**Read.** Holtzman et al., *The Curious Case of Neural Text Degeneration*, 2019,
arXiv:1904.09751, section 3.1 (nucleus sampling).

**Interface.**

```python
def filter_logits(logits: Float[Tensor, "B V"], temperature: float = 1.0,
                  top_k: int | None = None, top_p: float | None = None) -> Float[Tensor, "B V"]: ...
def sample_next(logits: Float[Tensor, "B V"], temperature: float = 1.0,
                top_k: int | None = None, top_p: float | None = None,
                generator: torch.Generator | None = None) -> Int[Tensor, "B"]: ...
def generate(model: nn.Module, prompt_ids: Int[Tensor, "B T0"], max_new_tokens: int,
             eos_id: int | None = None, **sampling_kwargs) -> list[list[int]]: ...
```

**Behaviour.**
- `filter_logits` returns logits with excluded tokens at `-inf`. Order: temperature, then top-k,
  then top-p.
- `temperature = 0` means greedy, ties to the lowest index.
- Top-k keeps every token whose logit equals the k-th largest (ties kept). Top-p keeps the
  smallest set of highest-probability tokens whose total probability reaches p, and always at least
  one token.
- `generate` stops each sequence at `eos_id` independently and never extends a finished sequence.
  It truncates the context to the model's `context_length`.

**Oracle.**
- `transformers.generation.logits_process`: `TemperatureLogitsWarper`, `TopKLogitsWarper`,
  `TopPLogitsWarper` applied in the same order. The set of kept tokens must be identical and the
  renormalised probabilities equal (atol 1e-6), on random logits with no ties at the top-p
  boundary.
- Statistical: 200,000 draws from a fixed 10-token distribution after filtering; the largest
  absolute difference between empirical and target probability is below 0.005.

**Edge cases.** `top_p = 1.0` and `top_k >= V` change nothing. `top_k = 1` equals greedy.
Very small `top_p` keeps exactly one token. Logits that already contain `-inf`. Batch rows with
different temperatures are not required.

**Done when.** All tests pass, and 10 samples from your TinyStories model at three temperatures
and two top-p values are saved with one line on what changed.

### P3.13 · kv_cache

Path: `scratch/phase3/kv_cache.py`, `scratch/phase3/test_kv_cache.py`

**Interface.**

```python
class KVCache:
    def __init__(self, num_layers: int, batch_size: int, max_seq_len: int, num_kv_heads: int,
                 head_dim: int, device: torch.device, dtype: torch.dtype) -> None: ...
    def update(self, layer: int, k_new: Float[Tensor, "B H_kv T_new D"],
               v_new: Float[Tensor, "B H_kv T_new D"]) -> tuple[Tensor, Tensor]: ...
    @property
    def seq_len(self) -> int: ...
    def reset(self) -> None: ...
    def nbytes(self) -> int: ...

# in TransformerLM:
def forward(self, token_ids: Int[Tensor, "B T_new"], cache: KVCache | None = None,
            start_pos: int = 0) -> Float[Tensor, "B T_new V"]: ...
```

**Behaviour.**
- Storage is allocated once, at construction. `update` returns keys and values for every position
  so far, without copying the whole history each step.
- A prompt is prefilled in one call; then one token per call. RoPE positions start at `start_pos`.
- The new block attends causally to itself and fully to the cached positions. PyTorch's
  `is_causal=True` aligns the mask to the top-left when query and key lengths differ, so it is not
  a valid mask here; tests use an explicit mask.
- Exceeding `max_seq_len` raises.

**Oracle.** Full recompute is the oracle. For 50 greedy steps from a random prompt, the logits at
every step equal the last-position logits of a forward pass over the whole sequence without a
cache: float32 atol 1e-5 on CPU, 1e-4 on GPU; generated tokens identical. Optional second oracle:
`LlamaForCausalLM` with `use_cache=True` on weights copied from P3.8.

**Edge cases.** Prompt of length 1. Prefill in two chunks equals prefill in one. `reset` and
reuse. Batch of prompts with different lengths: support it, or raise with a clear message and
document the restriction.

**Done when.** All tests pass, and a table of tokens per second with and without the cache for
generated lengths 128, 256, 512, 1024 is in `notes/`, alongside `nbytes()` compared with your
hand-computed cache size.

### P3.14 · grouped_query_attention

Path: `scratch/phase3/grouped_query_attention.py`, `scratch/phase3/test_grouped_query_attention.py`

**Read.** Ainslie et al., *GQA: Training Generalized Multi-Query Transformer Models from
Multi-Head Checkpoints*, 2023, arXiv:2305.13245. Shazeer, *Fast Transformer Decoding: One
Write-Head is All You Need*, 2019, arXiv:1911.02150.

**Interface.**

```python
class GroupedQueryAttention(nn.Module):
    def __init__(self, d_model: int, num_heads: int, num_kv_heads: int,
                 rope: RotaryPositionalEmbedding | None = None) -> None: ...
    def forward(self, x: Float[Tensor, "B T C"], token_positions: Int[Tensor, "B T"] | None = None,
                cache: KVCache | None = None, layer: int = 0) -> Float[Tensor, "B T C"]: ...
```

**Behaviour.** `q_proj` (C, C); `k_proj`, `v_proj` (H_kv·D, C); `output_proj` (C, C).
`num_heads % num_kv_heads != 0` raises. `num_kv_heads == num_heads` gives exactly P3.3's output
with the same weights; `num_kv_heads == 1` is multi-query attention. The cache stores H_kv heads,
not H.

**Oracle.**
- `F.scaled_dot_product_attention(..., is_causal=True, enable_gqa=True)` (documented as
  experimental; if it is unavailable on your device, expand K and V to H heads inside the test and
  call SDPA without it). float32 atol 1e-5.
- `LlamaAttention` with `num_key_value_heads = H_kv` and copied weights (RoPE permutation applies).
- With `num_kv_heads == num_heads`: equal to P3.3 (atol 1e-6).
- With a cache: matches full recompute as in P3.13.

**Done when.** All tests pass, and cache bytes for H_kv in {H, H/4, 1} are measured and shown to
scale as expected.

### P3.15 · scaling_sweep

Path: `scratch/phase3/scaling_sweep.py`, `scratch/phase3/test_scaling_sweep.py`,
write-up in `notes/phase3-scaling.md`.

**Read.** Kaplan et al., *Scaling Laws for Neural Language Models*, 2020, arXiv:2001.08361,
sections 2 and 6. Hoffmann et al., *Training Compute-Optimal Large Language Models*, 2022,
arXiv:2203.15556, section 3 (the three approaches). CS336 A3 handout.

**What to run.**
- Your P3.8 model, P3.1 tokenizer and P3.11 loop on TinyStories or an OpenWebText sample, with
  the same data order for every run.
- 4 or 5 compute budgets spaced about 3 times apart, chosen so the whole sweep fits about 20 GPU
  hours. Use the training-compute estimate from Kaplan et al. section 2.1 and state it.
- For each budget, 5 or 6 model sizes spanning about 10 times in non-embedding parameters (an
  IsoFLOP profile, approach 2 in Hoffmann et al.), each trained to exactly the budget with a cosine
  schedule that ends at the budget.
- Tune the learning rate at the smallest and largest model of the smallest budget; state the rule
  you used for the others.

**What to fit.**
- For each budget, the size with the lowest final validation loss (from a fitted curve in log
  model size, not the raw minimum).
- Power laws of optimal parameters and optimal tokens against compute, fitted in log space, with
  bootstrap 95 percent intervals on the exponents.
- Optional: the parametric loss fit of Hoffmann et al. approach 3.

**Interface.**

```python
def fit_isoflop_minimum(n_params: npt.NDArray, losses: npt.NDArray) -> tuple[float, float]: ...
def fit_power_law(x: npt.NDArray, y: npt.NDArray) -> tuple[float, float]: ...   # (coefficient, exponent)
def bootstrap_exponent(x: npt.NDArray, y: npt.NDArray, n: int = 1000,
                       seed: int = 0) -> tuple[float, float]: ...           # 95 percent interval
```

**Oracle.** Fit functions recover known coefficient and exponent from synthetic data generated
with them plus 1 percent noise (relative error below 5 percent); `scipy.optimize.curve_fit` on the
same data as a second check.

**What to report.** Table of every run (size, tokens, compute, final loss, wall time). IsoFLOP
plot. Optimal-size and optimal-tokens plots with fitted lines. Your exponents beside those
reported by Hoffmann et al. and Kaplan et al., with reasons they differ. A prediction for a budget
3 to 10 times above your largest, then one training run at that budget: predicted against actual
loss.

**Libraries.** `numpy`, `scipy`, `matplotlib`.

**Done when.** The write-up has every item above, including the prediction check.

---

## Phase 4 · Systems and scale

### P4.1 · fused_softmax

Path: `scratch/phase4/fused_softmax.py`, `scratch/phase4/test_fused_softmax.py`

**Read.** Milakov, Gimelshein, *Online normalizer calculation for softmax*, 2018,
arXiv:1805.02867. Triton language reference at triton-lang.org (`triton.jit`, `triton.language`).
The Triton tutorial *Fused Softmax* exists and is close to a solution: read it only after your
version passes, then compare.

**Interface.**

```python
def softmax(x: Float[Tensor, "M N"]) -> Float[Tensor, "M N"]: ...   # CUDA, row-wise over N
```

**Behaviour.** fp32, fp16 and bf16 input; output in the input dtype; internal accumulation in
fp32. Any N from 1 to 32,768, including non-powers of two. Non-contiguous input is either handled
or rejected with a clear error.

**Oracle.** `torch.softmax(x, dim=-1)`: fp32 atol 1e-6 rtol 1e-5; bf16 and fp16 atol 1e-2.

**Edge cases.** Rows containing `-inf`. A row that is entirely `-inf` (match torch or document).
Values of magnitude 1e4. M = 1. N = 1.

**Benchmark.** `triton.testing.do_bench` for yours, `torch.softmax`, and a naive softmax written
from separate torch ops, for N from 128 to 32,768 at fixed M. Report achieved GB/s against your
GPU's peak memory bandwidth.

**Libraries.** `triton`, `triton.language`. Banned: calling torch softmax inside the kernel path.

**Done when.** Tests pass, the benchmark table and plot are in `notes/`, and you can say in one
sentence why the fused kernel is faster for the sizes where it is.

### P4.2 · flash_attention_fwd

Path: `scratch/phase4/flash_attention.py`, `scratch/phase4/test_flash_attention.py`

**Read.** Dao et al., *FlashAttention: Fast and Memory-Efficient Exact Attention with
IO-Awareness*, 2022, arXiv:2205.14135. Dao, *FlashAttention-2: Faster Attention with Better
Parallelism and Work Partitioning*, 2023, arXiv:2307.08691 (Algorithm 1 is the forward pass).
CS336 A2 handout. The Triton tutorial *Fused Attention* (FlashAttention-2) exists: read it only
after your version passes.

**Interface.** Two `torch.autograd.Function` classes with the same signature, as in A2. Heads are
folded into the batch dimension.

```python
class FlashAttentionPytorch(torch.autograd.Function):
    @staticmethod
    def forward(ctx, q: Float[Tensor, "B Tq D"], k: Float[Tensor, "B Tk D"],
                v: Float[Tensor, "B Tk D"], is_causal: bool = False) -> Float[Tensor, "B Tq D"]: ...
    @staticmethod
    def backward(ctx, grad_out: Float[Tensor, "B Tq D"]) -> tuple: ...

class FlashAttentionTriton(torch.autograd.Function): ...   # same signature
```

**Behaviour.**
- The PyTorch version is tiled with configurable tile sizes and never forms the full (Tq, Tk)
  score matrix. It is your reference for the Triton version.
- The Triton forward is one kernel. It saves the per-row log-sum-exp, shape (B, Tq), for the
  backward pass.
- Backward may be written in PyTorch (with `torch.compile` allowed) using the saved log-sum-exp;
  a Triton backward is a stretch goal.
- `is_causal` supports Tq == Tk only; other shapes with `is_causal=True` raise.
- Peak memory grows linearly in T, not quadratically.

**Oracle.**
- Output against `F.scaled_dot_product_attention(q, k, v, is_causal=...)`. `tl.dot` on fp32
  inputs uses TF32 by default (`input_precision="tf32"`); with `input_precision="ieee"` use fp32
  atol 1e-4, otherwise atol 1e-2 rtol 1e-2. bf16 atol 2e-2.
- Saved log-sum-exp against `torch.logsumexp` of the scaled scores (masked when causal),
  atol 1e-4 in fp32.
- Gradients of q, k, v against SDPA autograd, same tolerances.
- A2 FlashAttention tests.

**Edge cases.** T not a multiple of the tile size. T smaller than one tile. D in {16, 32, 64, 128}.
Causal tiles that are entirely masked. Large logits.

**Benchmark.** `triton.testing.do_bench`, forward and forward plus backward, for yours, a naive
PyTorch attention and SDPA, with T from 128 to 16,384, D in {16, 64, 128}, bf16 and fp32, causal.
Report a table and the largest T at which naive attention still fits in memory.

**Libraries.** `triton`, `triton.language`, `torch`. Banned in the implementation: SDPA,
`flash_attn`, `xformers`.

**Done when.** Tests pass and the benchmark table is in `notes/` with one paragraph on where the
speed-up comes from.

### P4.3 · profiling

Write-up: `notes/phase4-profiling.md`. Script: `scratch/phase4/profile_lm.py`.

**Read.** PyTorch profiler documentation (`torch.profiler.profile`, `ProfilerActivity`,
`record_function`). CS336 A2 handout, benchmarking and profiling sections, including its table of
model sizes.

**What to measure**, on your P3.8 model at the A2 sizes that fit your GPU, context lengths 128 to
1,024:

1. Wall-clock time of forward, backward and optimizer step separately: warmup steps first,
   `torch.cuda.synchronize()` around each timed region, mean and standard deviation over at least
   10 steps. Show what happens with no warmup.
2. With `torch.profiler`: the top 10 CUDA kernels by total time for forward and for backward; the
   share of time in matrix multiplies against everything else.
3. Inside attention: time in the score and output matmuls against the softmax, compared with their
   FLOP ratio.
4. Memory: peak allocated memory against context length, and a memory snapshot
   (`torch.cuda.memory._record_memory_history`, viewed in the PyTorch memory visualiser) for one
   training step.
5. The same model with `torch.compile`: step time and the change in the top kernels.
6. Model FLOPs utilisation: achieved FLOP/s from `forward_flops` (P3.8) divided by your GPU's
   peak for the dtype.
7. Optional: NVTX ranges and an Nsight Systems timeline.

**Done when.** All seven measurements are in the write-up in tables, two repeated runs agree
within 5 percent, and one paragraph names the bottleneck at each size.

### P4.4 · mixed_precision

Path: `scratch/phase4/mixed_precision.py`, `scratch/phase4/test_mixed_precision.py`,
write-up in `notes/phase4-mixed-precision.md`.

**Read.** Micikevicius et al., *Mixed Precision Training*, 2017, arXiv:1710.03740, sections 3.1
to 3.3. PyTorch documentation for `torch.autocast` and `torch.amp.GradScaler`.

**Interface.**

```python
class DynamicLossScaler:
    def __init__(self, init_scale: float = 2.0**16, growth_factor: float = 2.0,
                 backoff_factor: float = 0.5, growth_interval: int = 2000) -> None: ...
    def scale(self, loss: Tensor) -> Tensor: ...
    def step(self, optimizer: torch.optim.Optimizer) -> bool: ...   # False when the step was skipped
    def update(self) -> None: ...
    @property
    def current_scale(self) -> float: ...

def train_step(model: nn.Module, batch: tuple[Tensor, Tensor], optimizer: torch.optim.Optimizer,
               dtype: torch.dtype, scaler: DynamicLossScaler | None) -> dict[str, float]: ...
```

**Behaviour.** The scaler skips the optimizer step when any gradient is inf or NaN, backs off the
scale, and grows it after `growth_interval` clean steps. Gradients seen by the optimizer are
unscaled. `train_step` runs forward under `torch.autocast` in `dtype` and uses the scaler only for
fp16.

**Oracle.** Feed the same sequence of finite and overflowing gradients to your scaler and to
`torch.amp.GradScaler` with the same settings: the scale after every step and the skip decisions
are identical. Parameters after 20 steps of a toy model match GradScaler's (atol 1e-6 in fp32
master weights).

**Tasks.**
1. Dtype table: for a small model (linear, ReLU, LayerNorm, linear) under autocast fp16 and bf16,
   the dtype of parameters, each activation, the logits, the loss and the gradients. A test asserts
   the table, using forward hooks.
2. Accumulation: add 0.01 to an accumulator 1,000 times in fp32, fp16, bf16, and fp16 values into
   an fp32 accumulator. Report the four results and explain each.
3. Underflow: train the P3.8 model in fp16 with and without loss scaling; report the fraction of
   gradient elements that are exactly zero and the loss curves.
4. bf16 against fp32 on the P3.8 model, same seed, 2,000 steps: validation loss curves, step time,
   peak memory.
5. Write-up, about one page in your own words: why fp16 needs loss scaling and bf16 usually does
   not, what dynamic scaling does on overflow, which operations autocast keeps in fp32 and why.

**Done when.** Tests pass and all five tasks are in the write-up.

### P4.5 · ddp

Path: `scratch/phase4/ddp.py`, `scratch/phase4/test_ddp.py`

**Read.** CS336 A2 handout, distributed data parallel section. PyTorch `torch.distributed`
documentation (process groups, collectives, `gloo` and `nccl`).

**Interface.**

```python
class DDP(nn.Module):
    def __init__(self, module: nn.Module, bucket_size_mb: float | None = None) -> None: ...
    def forward(self, *args, **kwargs): ...
    def finish_gradient_synchronization(self) -> None: ...

def benchmark_all_reduce(sizes_bytes: list[int], world_size: int, backend: str) -> list[dict]: ...
```

**Behaviour.**
- On construction, every rank receives rank 0's parameters and buffers.
- After backward and `finish_gradient_synchronization`, every rank's gradients are the average
  across ranks.
- Three variants selectable by flag: (a) one all-reduce per parameter after backward,
  (b) communication overlapped with backward, (c) overlapped and bucketed by `bucket_size_mb`.
- Parameters with `requires_grad=False` or without a gradient in this step are handled.

**Oracle.** Single-process training on the full batch is the oracle. With world size 2 and 4 on
`gloo`, each rank taking its shard of the batch, parameters after 10 steps of AdamW equal the
single-process parameters (fp32 atol 1e-6). Also equal to `torch.nn.parallel.DistributedDataParallel`
on the same setup. A2 DDP tests. Launch with `torch.multiprocessing.spawn` or `torchrun`.

**Edge cases.** Tied weights. A parameter unused in forward. World size 1. Batch size not
divisible by world size (raise or document).

**Benchmark.** All-reduce time for 1 MB to 1 GB at world sizes 2 and 4 (`gloo` on CPU; `nccl` if
you have more than one GPU). Step time and communication share for variants a, b and c, with
bucket sizes 1, 10, 100 and 1,000 MB.

**Done when.** Tests pass and the benchmark tables are in `notes/`.

### P4.6 · zero1_optimizer

Path: `scratch/phase4/zero1_optimizer.py`, `scratch/phase4/test_zero1_optimizer.py`

**Read.** Rajbhandari et al., *ZeRO: Memory Optimizations Toward Training Trillion Parameter
Models*, 2019, arXiv:1910.02054, sections 5.1 and 7. Zhao et al., *PyTorch FSDP: Experiences on
Scaling Fully Sharded Data Parallel*, 2023, arXiv:2304.11277 (for the stretch goal).

**Interface.**

```python
class ShardedOptimizer(torch.optim.Optimizer):
    def __init__(self, params, optimizer_cls: type[torch.optim.Optimizer], **kwargs) -> None: ...
    def step(self, closure=None): ...
    def add_param_group(self, param_group: dict) -> None: ...
    def state_bytes(self) -> int: ...   # optimizer-state bytes held on this rank
```

**Behaviour.** Each rank owns optimizer state for a disjoint subset of parameters that together
cover all of them, balanced by element count. After `step`, every rank holds identical updated
parameters. Works with any `optimizer_cls`, including your AdamW and `torch.optim.SGD`. Composes
with P4.5.

**Oracle.** Unsharded AdamW in one process: parameters after 10 steps equal (fp32 atol 1e-6) at
world sizes 2 and 4. `torch.distributed.optim.ZeroRedundancyOptimizer` with the same settings as a
second oracle. A2 sharded-optimizer test.

**Edge cases.** Fewer parameters than ranks. One parameter much larger than the rest (report the
imbalance). World size 1.

**Report.** `state_bytes()` per rank against the unsharded optimizer, and peak memory per rank on
GPU if available, for the A2 model sizes that fit.

**Stretch.** Parameter and gradient sharding (FSDP-style, A2 `get_fsdp`), checked against
`torch.distributed.fsdp.fully_shard` on the same model.

**Done when.** Tests pass and the memory table is in `notes/`.

### P4.7 · tensor_parallel_linear

Path: `scratch/phase4/tensor_parallel.py`, `scratch/phase4/test_tensor_parallel.py`

**Read.** Shoeybi et al., *Megatron-LM: Training Multi-Billion Parameter Language Models Using
Model Parallelism*, 2019, arXiv:1909.08053, section 3.

**Interface.**

```python
class ColumnParallelLinear(nn.Module):
    def __init__(self, in_features: int, out_features: int, bias: bool = True,
                 gather_output: bool = True, group=None) -> None: ...
    @classmethod
    def from_full(cls, weight: Tensor, bias: Tensor | None, **kwargs) -> "ColumnParallelLinear": ...
    def forward(self, x: Float[Tensor, "... in"]) -> Float[Tensor, "... out_or_out_shard"]: ...

class RowParallelLinear(nn.Module):
    def __init__(self, in_features: int, out_features: int, bias: bool = True,
                 input_is_parallel: bool = True, group=None) -> None: ...
    @classmethod
    def from_full(cls, weight: Tensor, bias: Tensor | None, **kwargs) -> "RowParallelLinear": ...
    def forward(self, x: Float[Tensor, "... in_or_in_shard"]) -> Float[Tensor, "... out"]: ...

class ParallelMLP(nn.Module): ...   # column-parallel, activation, row-parallel
```

**Behaviour.**
- Column-parallel shards the weight along the output dimension; row-parallel along the input
  dimension. Each rank stores only its shard.
- The bias of the row-parallel layer is applied once, not once per rank.
- `ParallelMLP` (column with `gather_output=False`, activation, row with
  `input_is_parallel=True`) performs exactly one collective in forward.
- Gradients with respect to weights and input are correct across ranks.
- A dimension not divisible by the world size raises.

**Oracle.** Single-process `nn.Linear` and an unsharded MLP built from the same full weights:
outputs, input gradients and gathered weight gradients equal at world sizes 2 and 4 on `gloo`
(fp32 atol 1e-5). Count collectives in the test by wrapping `torch.distributed.all_reduce` and
`all_gather`. Optional second oracle: `torch.distributed.tensor.parallel.parallelize_module` with
`ColwiseParallel` and `RowwiseParallel`.

**Done when.** Tests pass, and `notes/` has a short table of per-rank parameter memory and
collectives per forward and backward for the MLP.

---

## Phase 5 · Post-training and RL

Models: your P3 model for the mechanics, and a small open base model (at most 1.5B parameters,
loaded with `transformers`) for the runs that need language ability. CS336 A5 uses a 1.5B
maths-tuned base model and vLLM for rollouts; follow the current handout if you have the GPU for it.

### P5.1 · sft

Path: `scratch/phase5/sft.py`, `scratch/phase5/test_sft.py`

**Read.** Ouyang et al., *Training language models to follow instructions with human feedback*,
2022, arXiv:2203.02155, section 3.5 (SFT). CS336 A5 handout, SFT section.

**Interface.**

```python
Message = dict[str, str]   # {"role": "system" | "user" | "assistant", "content": str}

def render_chat(messages: list[Message], add_generation_prompt: bool = False) -> str: ...
def tokenize_with_mask(messages: list[Message], tokenizer) -> dict[str, Int[Tensor, "T"]]:
    ...   # input_ids, labels (-100 where not trained on)
def collate(examples: list[dict], pad_id: int) -> dict[str, Int[Tensor, "B T"]]:
    ...   # input_ids, labels, attention_mask
def sft_loss(logits: Float[Tensor, "B T V"], labels: Int[Tensor, "B T"],
             normalize: Literal["tokens", "sequences"] = "tokens") -> Float[Tensor, ""]: ...
```

**Behaviour.**
- Your own chat template with explicit role markers and an end-of-turn marker; document it.
- Labels are -100 on system and user content, on every template marker that opens a turn, and on
  padding. Assistant content and the assistant's end-of-turn marker are trained on.
- Next-token alignment is done once, inside `sft_loss`.
- `normalize="tokens"` averages over all labelled tokens in the batch; `"sequences"` averages per
  sequence first. Document the choice you train with.

**Oracle.**
- Decoding only the labelled tokens of a three-turn conversation gives exactly the assistant
  replies each followed by the end-of-turn marker.
- `sft_loss` equals `F.cross_entropy` with `ignore_index=-100` on shifted tensors (float32
  atol 1e-6).
- Changing a user token's label to a random id has no effect on the loss; changing an assistant
  token's label does.
- A5 tests `run_tokenize_prompt_and_output`, `get_packed_sft_dataset`, `run_iterate_batches`.

**Edge cases.** Conversation with a system message. Several assistant turns. A conversation longer
than the context: truncation keeps the mask aligned. Tokenizer boundary effects where a reply
starts without a leading space.

**Done when.** Tests pass. A small base model fine-tuned on a few thousand chat conversations:
assistant-token loss curve, and outputs before and after on 20 held-out prompts saved.

### P5.2 · lora

Path: `scratch/phase5/lora.py`, `scratch/phase5/test_lora.py`

**Read.** Hu et al., *LoRA: Low-Rank Adaptation of Large Language Models*, 2021,
arXiv:2106.09685, section 4. Dettmers et al., *QLoRA: Efficient Finetuning of Quantized LLMs*,
2023, arXiv:2305.14314 (background).

**Interface.**

```python
class LoRALinear(nn.Module):
    def __init__(self, base: nn.Module, r: int, alpha: float, dropout: float = 0.0) -> None: ...
    def forward(self, x: Float[Tensor, "... in"]) -> Float[Tensor, "... out"]: ...
    def merge(self) -> None: ...
    def unmerge(self) -> None: ...
    @property
    def merged(self) -> bool: ...

def apply_lora(model: nn.Module, target_names: tuple[str, ...] = ("q_proj", "k_proj", "v_proj", "output_proj"),
               r: int = 8, alpha: float = 16.0, dropout: float = 0.0) -> nn.Module: ...
def lora_state_dict(model: nn.Module) -> dict[str, Tensor]: ...
def count_trainable(model: nn.Module) -> tuple[int, int]: ...   # (trainable, total)
```

**Behaviour.**
- Base weights are frozen; only adapter parameters require gradients.
- Initialisation follows the paper, so a freshly wrapped model's output equals the base output.
- Scaling of the update follows the paper's use of alpha and r.
- `merge` folds the update into the base weight; `unmerge` restores it. Merging twice or
  unmerging an unmerged layer raises.
- Dropout applies only in training mode.

**Oracle.**
- Fresh wrap: output equals base exactly (atol 0) in fp32.
- With both adapter matrices randomised: merged output equals unmerged output (fp32 atol 1e-5);
  after `unmerge`, base weight equals the original (fp32 atol 1e-6). Report the drift in bf16 after
  100 merge and unmerge cycles.
- `peft`: `LoraConfig(r=..., lora_alpha=..., target_modules=[...], lora_dropout=0.0)` on a tiny
  `LlamaForCausalLM`, with your adapter weights copied into PEFT's: logits equal (fp32 atol 1e-5).
- After one backward pass, every base parameter has `grad is None`.

**Edge cases.** r larger than either dimension raises. r = 1. Saving and loading adapters only.

**Done when.** Tests pass. P5.1 repeated with LoRA at r = 8 and r = 64 on attention projections:
validation loss, trainable parameter count, peak memory and step time against full fine-tuning in
one table.

### P5.3 · reward_model

Path: `scratch/phase5/reward_model.py`, `scratch/phase5/test_reward_model.py`

**Read.** Ouyang et al. 2022, arXiv:2203.02155, section 3.5 (reward modeling). Stiennon et al.,
*Learning to summarize from human feedback*, 2020, arXiv:2009.01325, section 3.4. Bradley and
Terry, *Rank Analysis of Incomplete Block Designs*, Biometrika, 1952 (not on arXiv).

**Interface.**

```python
class RewardModel(nn.Module):
    def __init__(self, backbone: nn.Module, hidden_size: int) -> None: ...
    def forward(self, input_ids: Int[Tensor, "B T"],
                attention_mask: Int[Tensor, "B T"]) -> Float[Tensor, "B"]: ...

def pairwise_loss(r_chosen: Float[Tensor, "B"], r_rejected: Float[Tensor, "B"]) -> Float[Tensor, ""]: ...
def pairwise_accuracy(r_chosen: Float[Tensor, "B"], r_rejected: Float[Tensor, "B"]) -> float: ...
```

**Behaviour.** The backbone is a P5.1 model without its output projection; a scalar head reads the
hidden state at the last non-padding token. `pairwise_loss` is the Bradley–Terry negative
log-likelihood as stated in the InstructGPT reward-model loss, averaged over pairs (one pair per
prompt, not the paper's K-choose-2 batching).

**Oracle.**
- Loss against the reference formula in Ouyang et al. section 3.5, evaluated in float64 on fixed
  values written into the test (atol 1e-12).
- Equal rewards give a loss of log 2; swapping chosen and rejected changes the sign of the margin's
  gradient.
- Margins of plus and minus 1e4 give finite loss and gradients.
- Right-padded and left-padded versions of the same input give the same reward (fp32 atol 1e-5).

**Data.** `Anthropic/hh-rlhf` on Hugging Face, or the preference data used in the A5 supplement.

**Done when.** Tests pass; held-out pairwise accuracy reported with the train accuracy and the
distribution of margins; 10 examples where the model disagrees with the label, read and annotated.

### P5.4 · dpo_loss

Path: `scratch/phase5/dpo.py`, `scratch/phase5/test_dpo.py`

**Read.** Rafailov et al., *Direct Preference Optimization: Your Language Model is Secretly a
Reward Model*, 2023, arXiv:2305.18290. The DPO objective is equation 7 in section 4; the implicit
reward is defined in the gradient discussion in section 4. These are the reference text for the
oracle.

**Interface.**

```python
def sequence_logprobs(model: nn.Module, input_ids: Int[Tensor, "B T"],
                      labels: Int[Tensor, "B T"]) -> Float[Tensor, "B"]: ...   # summed over labelled tokens

def dpo_loss(
    policy_chosen_logps: Float[Tensor, "B"], policy_rejected_logps: Float[Tensor, "B"],
    ref_chosen_logps: Float[Tensor, "B"], ref_rejected_logps: Float[Tensor, "B"],
    beta: float,
) -> tuple[Float[Tensor, ""], Float[Tensor, "B"], Float[Tensor, "B"]]: ...   # loss, chosen and rejected implicit rewards
```

**Behaviour.** Labels mask the prompt as in P5.1. The reference model is frozen, in eval mode, and
no gradient flows into it. Finite for log-probability differences of plus and minus 1e3.

**Oracle.**
- Equation 7 of the paper evaluated by hand in float64 for three fixed input sets written into
  the test (atol 1e-12).
- Policy equal to reference gives a loss of log 2.
- The sign of the gradient with respect to `policy_chosen_logps` is negative and with respect to
  `policy_rejected_logps` positive.
- A5 test `run_compute_per_instance_dpo_loss`.
- Optional: `trl.DPOTrainer` with loss type `sigmoid` on the same tiny batch.

**Edge cases.** Chosen and rejected sharing a prompt but tokenized jointly: the prompt mask must be
identical for both. Responses of very different lengths. beta in {0.01, 0.1, 0.5}.

**Done when.** Tests pass. DPO run from the P5.1 model on a preference dataset, logging loss,
reward accuracy, chosen and rejected implicit rewards and their margin, and a KL estimate to the
reference; win rate against the SFT model with the P6.5 harness.

### P5.5 · ppo

Path: `scratch/phase5/ppo.py`, `scratch/phase5/test_ppo.py`, write-up in `notes/phase5-ppo.md`.

**Read.** Schulman et al., *Proximal Policy Optimization Algorithms*, 2017, arXiv:1707.06347,
section 3 (clipped surrogate objective) and section 5. Ziegler et al., *Fine-Tuning Language Models
from Human Preferences*, 2019, arXiv:1909.08593. Ouyang et al. 2022, section 3.5 (RL).
OpenAI Spinning Up, PPO page. Sutton and Barto chapter 13.

**Stage 1: a control task.** PPO with GAE on CartPole (`gymnasium`) before any language model.
Done when the return reaches the environment's solved threshold in three seeds.

**Stage 2: language model outline.** The pieces, each with its own test:

```python
def gae(rewards: Float[Tensor, "B T"], values: Float[Tensor, "B T1"], mask: Bool[Tensor, "B T"],
        gamma: float, lam: float) -> tuple[Float[Tensor, "B T"], Float[Tensor, "B T"]]: ...  # advantages, returns
def ppo_policy_loss(logprobs: Tensor, old_logprobs: Tensor, advantages: Tensor, mask: Tensor,
                    clip_range: float) -> tuple[Tensor, dict[str, float]]: ...
def value_loss(values: Tensor, old_values: Tensor, returns: Tensor, mask: Tensor,
               clip_range: float) -> Tensor: ...
def kl_penalised_rewards(rm_score: Float[Tensor, "B"], logprobs: Tensor, ref_logprobs: Tensor,
                         mask: Tensor, kl_coef: float) -> Float[Tensor, "B T"]: ...
```

Policy: the P5.1 model with a value head. Reward: P5.3 at the final token, minus a per-token KL
penalty to the frozen reference. Rollouts from P3.12 sampling.

**Oracle.** `gae` against hand-computed values for a 2 x 4 example in float64, written into the
test (atol 1e-12), including a terminated sequence. `ppo_policy_loss` against the clipped objective
in section 3 of the paper, evaluated by hand on fixed inputs. With new and old log-probs equal, the
clip fraction is 0 and the ratio is exactly 1.

**What to log, every step.** Mean reward-model score; mean KL from the reference per sequence
(state the estimator); policy entropy per token; clip fraction; approximate KL between old and new
policy; value loss; explained variance of the value head; advantage mean and standard deviation
before normalisation; response length; gradient norm; learning rate. Every 20 steps: 4 sampled
responses to fixed prompts.

**Done when.** Both stages run, the dashboard of logged metrics is saved, and the write-up
describes one failure you caused on purpose (a KL coefficient of 0, then reward hacking or
collapse) and what in the logs showed it first.

### P5.6 · gsm8k_reward

Path: `scratch/phase5/gsm8k_reward.py`, `scratch/phase5/test_gsm8k_reward.py`

**Read.** Cobbe et al., *Training Verifiers to Solve Math Word Problems*, 2021,
arXiv:2110.14168. DeepSeek-AI, *DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via
Reinforcement Learning*, 2025, arXiv:2501.12948 (prompt template and rule-based rewards).

**Data.** `openai/gsm8k` on Hugging Face, config `main`: 7,473 train and 1,319 test examples,
fields `question` and `answer`. The final answer follows a line beginning with `#### `.

**Interface.**

```python
def extract_gold(answer_field: str) -> str: ...
def extract_prediction(completion: str, style: Literal["answer_tag", "last_number"]) -> str | None: ...
def normalize_number(s: str) -> Decimal | None: ...
def reward(completion: str, gold: str, style: Literal["answer_tag", "last_number"] = "answer_tag") -> dict[str, float]:
    ...   # {"format_reward", "answer_reward", "reward"}
```

**Behaviour.**
- `"answer_tag"` style requires the completion to follow your prompt format (reasoning, then the
  final answer inside answer tags, as in the R1-Zero template). Format reward is 1 only if the
  format is followed.
- Numbers compare as values: commas, a leading `$`, a trailing period, a leading `+`, trailing
  zeros after a decimal point and surrounding whitespace do not matter.
- More than one answer tag, or an empty tag, earns no answer reward.
- No model is used to judge.

**Oracle.** A hand-labelled fixture of at least 40 completions you write yourself, covering every
rule above plus adversarial cases: the right number only in the reasoning, the answer written as
`#### 72`, a unicode minus sign, `72.0`, `7.2e1`, a percentage, a fraction. Expected rewards are in
the fixture. A5 tests `run_parse_gsm8k_response`, `run_compute_rollout_rewards`.

**Done when.** Tests pass. Zero-shot accuracy and format rate of a small base model on the 1,319
test problems, and a manual check of 50 graded outputs with the parser's false-positive and
false-negative counts (target: both under 2 percent).

### P5.7 · grpo

Path: `scratch/phase5/grpo.py`, `scratch/phase5/test_grpo.py`, write-up in `notes/phase5-grpo.md`.

**Read.** Shao et al., *DeepSeekMath: Pushing the Limits of Mathematical Reasoning in Open
Language Models*, 2024, arXiv:2402.03300, section 4.1 (GRPO: objective equation 3, KL estimator
equation 4, outcome supervision in 4.1.2). Liu et al., *Understanding R1-Zero-Like Training: A
Critical Perspective*, 2025, arXiv:2503.20783 (normalisation biases). CS336 A5 handout.

**Interface** (aligned with the A5 adapters).

```python
def compute_group_normalized_rewards(
    reward_fn: Callable[[str, str], dict[str, float]], rollout_responses: list[str],
    repeated_ground_truths: list[str], group_size: int, advantage_eps: float, normalize_by_std: bool,
) -> tuple[Float[Tensor, "N"], Float[Tensor, "N"], dict[str, float]]: ...   # advantages, raw rewards, metadata

def get_response_log_probs(model: nn.Module, input_ids: Int[Tensor, "B T"], labels: Int[Tensor, "B T"],
                           return_token_entropy: bool = False) -> dict[str, Float[Tensor, "B T"]]: ...

def compute_policy_gradient_loss(
    policy_log_probs: Float[Tensor, "B T"],
    loss_type: Literal["no_baseline", "reinforce_with_baseline", "grpo_clip"],
    raw_rewards: Float[Tensor, "B 1"] | None, advantages: Float[Tensor, "B 1"] | None,
    old_log_probs: Float[Tensor, "B T"] | None, cliprange: float | None,
) -> tuple[Float[Tensor, "B T"], dict[str, Tensor]]: ...

def masked_mean(x: Tensor, mask: Tensor, dim: int | None = None) -> Tensor: ...
def masked_normalize(x: Tensor, mask: Tensor, normalize_constant: float, dim: int | None = None) -> Tensor: ...

def grpo_train_step(...) -> tuple[Float[Tensor, ""], dict[str, Tensor]]: ...
```

**Behaviour.**
- Rollouts are grouped by prompt; `N = num_prompts * group_size`, groups contiguous.
- A group whose rewards are all equal gives zero advantages, never NaN.
- `normalize_by_std=False` and the choice of `masked_mean` against `masked_normalize` are both
  supported, so the biases discussed by Liu et al. can be ablated.
- On-policy (one gradient step per batch of rollouts) and off-policy (several epochs with clipping)
  both work. Gradient accumulation over microbatches gives the same update as one large batch.
- An optional KL penalty to a frozen reference using the estimator in DeepSeekMath equation 4;
  `beta = 0` disables it.

**Oracle.** A5 tests for every adapter listed in the mapping table. Hand-computed float64 fixtures
for group normalisation (three groups of four, one constant), written into the test. The
`grpo_clip` loss against DeepSeekMath equation 3 evaluated by hand on fixed inputs. Microbatch
accumulation equals one full batch (fp32 atol 1e-6). Optional: compare advantages with
`trl.GRPOTrainer` on the same rewards.

**What to log.** Mean total, format and answer reward; response length; token entropy; clip
fraction; KL to reference; gradient norm; validation accuracy on a fixed 500-problem GSM8K subset
every N steps; sample rollouts.

**Done when.** Tests pass. A GRPO run on GSM8K train with P5.6 rewards improves test accuracy over
the zero-shot and SFT baselines; one ablation (std normalisation on or off, or length
normalisation) with curves and a paragraph on what changed.

---

## Phase 6 · Inference and production

### P6.1 · beam_search

Path: `scratch/phase6/beam_search.py`, `scratch/phase6/test_beam_search.py`

**Interface.**

```python
def beam_search(
    step_logprobs: Callable[[Int[Tensor, "K T"]], Float[Tensor, "K V"]],
    prompt_ids: list[int], beam_width: int, max_new_tokens: int, eos_id: int | None,
    length_penalty: float = 1.0,
) -> list[tuple[list[int], float]]: ...   # finished hypotheses, best first, with scores
```

**Behaviour.** Scores are sums of log-probabilities divided by length raised to `length_penalty`.
Finished hypotheses (EOS) leave the beam and are kept; the search stops when `beam_width`
hypotheses are finished and none of the live beams can beat the worst of them under the length
penalty, or at `max_new_tokens`. Returns at most `beam_width` hypotheses. Works with P3.13's KV
cache in a second entry point that reorders the cache when beams are selected.

**Oracle.**
- Exhaustive search: with a toy model (V = 5, a fixed random table of next-token distributions
  that depends on the last two tokens) and 4 new tokens, `beam_width = 5**3` returns the same best
  sequence and score as enumerating all sequences (float64 atol 1e-12).
- `beam_width = 1` equals greedy decoding.
- `transformers`: `generate(num_beams=K, do_sample=False, length_penalty=..., early_stopping=True)`
  on a tiny `LlamaForCausalLM` with weights copied from P3.8. The best sequence is identical and
  its score matches (atol 1e-4) on prompts without score ties.
- With the cache: identical output to the no-cache version.

**Edge cases.** EOS as the first generated token. `beam_width` larger than V. All beams finishing
at different steps.

**Done when.** Tests pass.

### P6.2 · speculative_decoding

Path: `scratch/phase6/speculative.py`, `scratch/phase6/test_speculative.py`

**Read.** Leviathan, Kalman, Matias, *Fast Inference from Transformers via Speculative Decoding*,
2022, arXiv:2211.17192 (Algorithm 1; correctness in appendix A.1; expected tokens per run in
section 3.1). Chen et al., *Accelerating Large Language Model Decoding with Speculative Sampling*,
2023, arXiv:2302.01318.

**Interface.**

```python
def speculative_generate(
    target: Callable[[Int[Tensor, "1 T"]], Float[Tensor, "1 T V"]],
    draft: Callable[[Int[Tensor, "1 T"]], Float[Tensor, "1 T V"]],
    prompt_ids: list[int], max_new_tokens: int, gamma: int,
    temperature: float = 1.0, generator: torch.Generator | None = None,
) -> tuple[list[int], dict[str, float]]: ...   # tokens, stats: acceptance rate, target calls, draft calls
```

**Behaviour.** Each iteration drafts `gamma` tokens and makes one target call. Output tokens are
distributed exactly as sampling from the target alone. `temperature = 0` gives the target's greedy
output token for token. Never returns more than `max_new_tokens` tokens.

**Oracle.**
- Distribution: toy target and draft as fixed bigram tables with V = 6 and different
  distributions. The exact distribution of the first 3 generated tokens under the target is
  computed by enumeration in the test; 200,000 runs of `speculative_generate` give an empirical
  distribution with total variation distance below 0.01 from it. Repeat with `gamma` in {1, 3, 5}.
- Draft equal to target: acceptance rate 1.
- `temperature = 0`: identical to the target's greedy output on P3.8 models.
- Measured acceptance rate against the expected number of tokens per run from section 3.1, using
  the acceptance rate you measured.

**Report.** With your P3 models (a large target and a small draft trained on the same data):
acceptance rate, tokens per target call and wall-clock speed-up for `gamma` in {1, 2, 4, 8}.

**Done when.** Tests pass and the report table is in `notes/`.

### P6.3 · int8_linear

Path: `scratch/phase6/int8_linear.py`, `scratch/phase6/test_int8_linear.py`,
report in `notes/phase6-int8.md`.

**Read.** Dettmers et al., *LLM.int8(): 8-bit Matrix Multiplication for Transformers at Scale*,
2022, arXiv:2208.07339, sections 2 and 3. Background only: Frantar et al., *GPTQ*, 2022,
arXiv:2210.17323; Lin et al., *AWQ*, 2023, arXiv:2306.00978.

**Interface.**

```python
def quantize_weight(w: Float[Tensor, "out in"], group_size: int | None = None
                    ) -> tuple[Int8[Tensor, "out in"], Float[Tensor, "out G"]]: ...   # G = 1 per channel
def dequantize_weight(q: Int8[Tensor, "out in"], scale: Float[Tensor, "out G"]) -> Float[Tensor, "out in"]: ...

class Int8Linear(nn.Module):
    @classmethod
    def from_float(cls, linear: nn.Module, group_size: int | None = None) -> "Int8Linear": ...
    def forward(self, x: Float[Tensor, "... in"]) -> Float[Tensor, "... out"]: ...

def quantize_model(model: nn.Module, skip: tuple[str, ...] = ("output",)) -> nn.Module: ...
```

**Behaviour.** Symmetric absmax quantization per output channel, or per group of `group_size`
input elements. Weights stored as `int8`, scales in the activation dtype or fp32. Activations stay
in floating point. Output dtype equals input dtype.

**Oracle.**
- Every element of `w - dequantize_weight(*quantize_weight(w))` is at most half its scale
  (plus 1e-7).
- `Int8Linear` output equals `x @ dequantize_weight(...).T + bias` computed in fp32
  (atol 1e-5).
- A weight of all zeros and a row of all zeros give no NaN.

**Error report.** For your trained P3 model: per layer, relative Frobenius error of the weight and
mean squared error of the output on real activations; validation loss and perplexity before and
after, per-tensor against per-channel against group size 128; model bytes before and after. Then
plant one outlier (one weight set to 100 times the row's largest) and show what happens to each
scheme.

**Done when.** Tests pass and the report is written.

### P6.4 · continuous_batching

Path: `scratch/phase6/continuous_batching.py`, `scratch/phase6/test_continuous_batching.py`

**Read.** Kwon et al., *Efficient Memory Management for Large Language Model Serving with
PagedAttention*, 2023, arXiv:2309.06180, sections 3 and 4. Yu et al., *Orca: A Distributed
Serving System for Transformer-Based Generative Models*, OSDI 2022 (not on arXiv), on
iteration-level scheduling.

**Scope.** The scheduler only. The model is a cost function; no tensors are computed.

**Interface.**

```python
@dataclass
class Request:
    id: int
    arrival_time: float
    prompt_len: int
    output_len: int          # tokens until this request stops

@dataclass
class CostModel:
    per_prefill_token: float
    per_decode_seq: float
    per_step_overhead: float

class Scheduler(Protocol):
    def add(self, req: Request, now: float) -> None: ...
    def next_batch(self, now: float) -> list[tuple[int, int, Literal["prefill", "decode"]]]: ...  # (req id, tokens this step, phase)
    def on_step_done(self, now: float) -> list[int]: ...   # ids finished this step

class StaticBatchScheduler: ...       # waits for a full batch, runs it to completion
class ContinuousBatchScheduler: ...   # admits and retires requests between steps

def simulate(requests: list[Request], scheduler: Scheduler, cost: CostModel,
             max_batch_tokens: int, max_num_seqs: int, kv_capacity_tokens: int) -> dict: ...
```

**Behaviour.**
- KV memory in use never exceeds `kv_capacity_tokens`; a finished request frees its memory in the
  same step.
- When memory runs out, the most recently admitted running request is preempted and later
  recomputed; preemptions are counted.
- First come, first served: no request waits forever.
- `simulate` returns per-request time to first token, time per output token and end-to-end
  latency, plus throughput, KV utilisation over time and the preemption count.

**Oracle.** Three hand-worked traces of 3 to 4 requests, with the expected batch at every step
written into the test by hand. Invariants checked on 1,000 random traces: memory never over
capacity, every request generates exactly `output_len` tokens, total tokens conserved. With all
requests arriving at time 0 with identical lengths, static and continuous give the same throughput.

**Report.** Throughput and p50 and p99 time to first token against Poisson arrival rate, static
against continuous, with mixed output lengths; one plot each.

**Done when.** Tests pass and the plots are in `notes/`.

### P6.5 · eval_harness

Path: `scratch/phase6/eval_harness.py`, `scratch/phase6/test_eval_harness.py`

**Read.** Zheng et al., *Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena*, 2023,
arXiv:2306.05685, section 3 (judge biases).

**Interface.**

```python
@dataclass
class GoldenItem:
    id: str
    input: str
    expected: str
    tags: list[str]          # e.g. "critical", "math", "format"

class Judge(Protocol):
    def score(self, input: str, output: str, reference: str) -> dict[str, float | str]: ...  # score in [0, 1], rationale

class StubJudge: ...         # deterministic, no model; rules or a fixed lookup

def load_golden(path: str) -> list[GoldenItem]: ...            # JSONL
def exact_match(output: str, expected: str, normalizers: list[Callable[[str], str]]) -> bool: ...
def run_eval(generate: Callable[[str], str], items: list[GoldenItem], judge: Judge | None,
             cache_dir: str | None) -> dict: ...               # per-item and aggregate results
def gate(candidate: dict, baseline: dict, max_drop: float, ci_level: float = 0.95) -> tuple[bool, list[str]]: ...
```

Command line: `python -m eval_harness run --golden PATH --model NAME --out results.json` and
`python -m eval_harness gate --candidate results.json --baseline baseline.json`, exiting with
status 1 when the gate fails.

**Behaviour.**
- Results record the model name, generation parameters, golden-set hash and timestamp.
- Outputs are cached by a hash of model, input and parameters.
- Aggregates: exact-match rate and mean judge score, overall and per tag, with bootstrap
  confidence intervals.
- The gate fails if the overall score drops by more than `max_drop` with the interval excluding
  zero, or if any `critical` item passes in the baseline and fails in the candidate. It returns the
  reasons.
- A judge interface that a real model judge can implement later; the stub is what the tests use.

**Oracle.** A 10-item fixture with outputs and metrics computed by hand. Gate tests built from
crafted pairs of baseline and candidate results: a pass, a small drop inside the interval, a large
drop, one critical regression. Cache test: the second run makes no `generate` calls.

**Done when.** Tests pass, and the harness gates the phase 6 project's CI on a golden set of at
least 100 items.

---

## Phase 8 · Timed drills

Blank file, no internet, no notes, CPU only. Start the timer, write the implementation, stop the
timer, then run the item's existing test file. A drill passes when every test passes and the time
is within the limit. Record the time in the item's `minutes` column in `../rebuild.csv`. Begin in
phase 3 with the drills whose items you have finished.

| # | Drill | Limit | Reuses |
|---|---|---|---|
| 1 | Stable softmax and cross-entropy, forward only | 10 min | P3.9 |
| 2 | Two-layer MLP: forward and backward by hand, checked against autograd | 20 min | phase 2 MLP |
| 3 | AdamW step as a `torch.optim.Optimizer` | 15 min | P3.11 (phase 2 AdamW) |
| 4 | RMSNorm and SwiGLU | 10 min | P3.5, P3.6 |
| 5 | Causal multi-head self-attention | 20 min | P3.3 |
| 6 | RoPE | 15 min | P3.4 |
| 7 | Pre-norm transformer block | 30 min | P3.7 |
| 8 | k-means with k-means++ initialisation, NumPy | 15 min | phase 1 k-means |
| 9 | Temperature, top-k and top-p filtering and sampling | 10 min | P3.12 |
| 10 | Beam search with length penalty | 20 min | P6.1 |
| 11 | KV cache with incremental decoding | 25 min | P3.13 |
| 12 | BPE training (merges only) on a short string | 25 min | P3.1 |
| 13 | LoRA linear layer with merge and unmerge | 15 min | P5.2 |
| 14 | DPO loss | 10 min | P5.4 |
| 15 | GRPO group-normalised advantages and clipped loss | 15 min | P5.7 |

For drill 12, run only the BPE-training tests on the small fixtures; for drill 11, run the
full-recompute equivalence test on a two-layer model.
