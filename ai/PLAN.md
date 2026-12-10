# AI · Research-engineer depth

Goal: understand modern ML from the maths up, build every core piece yourself, train and serve
real models, and pass the ML coding, theory and research rounds at top labs.

Language: Python, NumPy, PyTorch. Lab: WSL Ubuntu with your GPU.
Builds on: [DSA](../dsa/PLAN.md) · [system design](../system-design/PLAN.md) · [bash 13 · GPU](../bash/13-gpu-cuda.md).

## Honest timing

| Hours a day | Core path (phases 0–6) | With electives (phase 7) |
|---|---|---|
| 1 | ~20 months | ~26 months |
| 2 | ~10 months | ~13 months |
| 3+ | ~7 months | ~9 months |

Top-lab level isn't a reading list. It's hundreds of hours of building, debugging and training.
If you can, give this 2 hours a day.

## The four rules

1. **Build it before you use it.** Autograd, attention, a tokenizer, AdamW, a training loop: write each one yourself before reaching for the library.
2. **Rebuild from a blank file.** Every core implementation comes back on a schedule (3, 7, 14, 30, 60 days), with no notes.
3. **Cards for concepts.** Every idea worth keeping becomes 2–5 flashcards written in your own words, reviewed 10 minutes a day.
4. **Train real things.** Each phase ends with a model you trained, a number you measured, and a write-up of what went wrong.

```mermaid
flowchart LR
  A[Read / watch] --> B[Derive on paper]
  B --> C[Implement from scratch]
  C --> D[Train + measure]
  D --> E[Write it up]
  E --> F[Cards + rebuild schedule]
  F -->|forgot| B
```

## Folder layout

```text
ai/
  PLAN.md
  cards.md                 flashcards: Q :: A, one per line, tagged by phase
  rebuild.csv              implementations due for a blank-file rebuild
  scratch/                 from-scratch implementations, one folder per phase
  papers/                  one note per paper: question, method, result, critique
  projects/                one folder per trained model, with README results
  notes/                   derivations and explanations in your own words
```

## The daily hour

| Minutes | Block |
|---|---|
| 0–10 | Cards due today |
| 10–50 | The phase's work: derive, implement, train |
| 50–60 | Write 2–5 new cards and log what you learned |

Twice a week, swap the middle block for a **blank-file rebuild** of something due in `rebuild.csv`.
Once a week, read one paper (three passes) and write its note.

---

## Phase 0 · Maths and tools (6 weeks)

| Week | Topic | Build |
|---|---|---|
| 1 | Linear algebra: vectors, matrices, matrix multiply as composition, rank, eigen, SVD | SVD-based image compression in NumPy |
| 2 | Calculus: gradients, Jacobians, the chain rule, why backprop is the chain rule in order | Gradient check by finite differences |
| 3 | Probability: distributions, expectation, Bayes, MLE vs MAP | Fit a Gaussian by MLE, then MAP |
| 4 | Information theory: entropy, cross-entropy, KL; why the loss is cross-entropy | Compute them by hand and with NumPy |
| 5 | NumPy fluency: broadcasting, vectorisation, stable softmax and log-sum-exp | Softmax and cross-entropy that never overflow |
| 6 | PyTorch: tensors, autograd, `nn.Module`, data loaders, the GPU, `torch.compile` | **micrograd** (scalar autograd) from scratch |

Sources: 3Blue1Brown (linear algebra, calculus), *Mathematics for Machine Learning* (Deisenroth et al., free),
Karpathy's micrograd video.

## Phase 1 · Classic ML (5 weeks)

- Linear and logistic regression with gradient descent; regularisation (L1, L2)
- Bias–variance, cross-validation, leakage, metrics (precision/recall, ROC-AUC, calibration)
- Decision trees, random forests, gradient boosting (how XGBoost-style trees are fit)
- k-means, PCA, nearest neighbours; the curse of dimensionality

**Build (NumPy only):** logistic regression, a decision tree, k-means and PCA, each checked against scikit-learn.
**Project:** a tabular problem, end to end: baseline → features → gradient boosting → an honest evaluation.

## Phase 2 · Deep learning core (8 weeks)

- MLPs, backprop by hand for one layer; initialisation (Xavier, He) and why it matters
- Optimisers: SGD, momentum, RMSProp, Adam, **AdamW**; learning-rate schedules, warmup
- Normalisation: BatchNorm, LayerNorm, RMSNorm; residual connections
- Regularisation: dropout, weight decay, data augmentation
- CNNs, RNNs and LSTMs, and why they lost to attention
- **Attention** and the transformer block, derived on paper
- Debugging training: loss curves, gradient norms, dead units, overfit one batch first

**Follow:** Karpathy, *Neural Networks: Zero to Hero* (micrograd → makemore → GPT → tokenizer).
**Read:** Simon Prince, *Understanding Deep Learning* (free online).
**Build:** an MLP, AdamW, LayerNorm and a CNN from scratch in PyTorch, using tensors only (no `nn.Linear` / `torch.optim`).

## Phase 3 · Transformers and LLMs from scratch (10 weeks)

Follow **Stanford CS336: Language Modeling from Scratch** (free lectures and assignments).

| Weeks | Work |
|---|---|
| 1–3 | CS336 assignment 1: BPE tokenizer, transformer LM, AdamW, training loop; train on TinyStories |
| 4–5 | Positional encodings (RoPE), attention variants (multi-query, grouped-query), KV cache for sampling |
| 6–7 | Scaling laws (Kaplan, Chinchilla): run a small sweep yourself and fit the curve (CS336 assignment 3) |
| 8–9 | Data: deduplication, quality filtering, mixtures (CS336 assignment 4) |
| 10 | Evaluation: perplexity, benchmarks, contamination, what numbers actually mean |

**Project:** a small GPT trained end to end on your own data pipeline, with a write-up of every bug you hit.
Also study Karpathy's nanoGPT and nanochat code as reference designs, *after* writing your own.

## Phase 4 · Systems and scale (8 weeks)

- GPU architecture: SMs, warps, memory hierarchy, tensor cores; the roofline model
- Mixed precision (fp16, bf16, fp8), loss scaling, numerics that bite
- Profiling with the PyTorch profiler; finding the real bottleneck
- Kernels: write fused softmax and **FlashAttention** in Triton (CS336 assignment 2)
- Distributed: DDP, ZeRO / FSDP, tensor, pipeline and context parallelism, communication cost

**Read:** Hugging Face *Ultra-Scale Playbook* (free), *How to Scale Your Model* (Google DeepMind, free online).
**Project:** take your phase 3 model to multi-GPU (or simulate with several processes on one GPU) and measure the speed-up and memory per strategy.

## Phase 5 · Post-training and RL (6 weeks)

- Supervised fine-tuning (SFT), chat templates, LoRA and QLoRA
- RL basics: MDPs, policy gradients, PPO (Sutton & Barto ch. 1–6, 13; OpenAI *Spinning Up*)
- RLHF: reward models, PPO on language models, KL penalties, reward hacking
- DPO and its relatives; GRPO and RL with verifiable rewards for reasoning
- Evals for post-training: win rates, judge bias, regression suites

**Build:** DPO from the paper's equations; a GRPO loop on a maths dataset with a verifiable reward (CS336 assignment 5).

## Phase 6 · Inference and production (6 weeks)

- Sampling: temperature, top-k, top-p, beam search; constrained decoding
- KV cache, quantisation (int8, int4, GPTQ/AWQ ideas), speculative decoding, continuous batching
- Serving with vLLM; latency vs throughput; cost per million tokens
- RAG, tool use and agents; evaluation harnesses
- MLOps: experiment tracking, data and model versioning, CI for models, monitoring and drift

**Project:** serve your own fine-tuned model behind the gateway from system design, with evals in CI.
This phase pairs with [system design phase 4](../system-design/PLAN.md).

## Phase 7 · Frontier electives (pick 3, ~3 weeks each)

| Elective | Core resource |
|---|---|
| Mechanistic interpretability | ARENA curriculum: induction heads, circuits, superposition, sparse autoencoders |
| Multimodal | ViT, CLIP, then a small diffusion model from scratch |
| Alignment and evals | Building eval suites, red-teaming, measuring model behaviour |
| Efficient architectures | Mixture-of-experts, state-space models, long context |
| Reasoning | Chain-of-thought training, test-time compute, verifiers |

## Phase 8 · Interview and portfolio (ongoing from phase 3)

**ML coding round:** implement under a timer, with no internet:
softmax and cross-entropy (stable), multi-head attention, a transformer block, AdamW, backprop for
an MLP, k-means, beam search, top-p sampling, a KV cache, BPE merges.

**Theory round:** your `cards.md` is the question bank. Practise explaining out loud.

**Research round:** walk through one of your own projects in depth: what you tried, what failed, what you'd do next.

**Portfolio:** 3 deep projects with public write-ups, 1 paper reproduction, 1 open-source contribution to a real ML library.

## Paper reading

Three passes: (1) title, abstract, figures, conclusion: is it worth it? (2) the method, skipping proofs.
(3) re-derive the key equation and, for the important ones, reimplement it.

Core reading list, in order: *Attention Is All You Need* → GPT-2 → GPT-3 → Kaplan scaling laws →
Chinchilla → InstructGPT → LoRA → FlashAttention → DPO → Llama 3 report → DeepSeek-V3 / R1 reports.

## Sources

| Source | Phase |
|---|---|
| 3Blue1Brown; *Mathematics for Machine Learning* (free) | 0 |
| Karpathy, *Neural Networks: Zero to Hero* (free); nanoGPT, nanochat | 0, 2, 3 |
| Prince, *Understanding Deep Learning* (free) | 2 |
| Stanford CS336, *Language Modeling from Scratch* (free lectures + assignments) | 3, 4, 5 |
| Hugging Face, *Ultra-Scale Playbook* (free) | 4 |
| *How to Scale Your Model* (free online) | 4 |
| Sutton & Barto, *Reinforcement Learning* (free); OpenAI *Spinning Up* | 5 |
| ARENA curriculum (free) | 7 |
| Michael Nielsen, *Augmenting Long-term Memory* (essay) | The card method |

## Progress

- [ ] Phase 0 · micrograd
- [ ] Phase 1 · 4 classic models from scratch + tabular project
- [ ] Phase 2 · Zero to Hero + from-scratch layers and optimisers
- [ ] Phase 3 · CS336 A1, A3, A4 + your own small GPT
- [ ] Phase 4 · Triton FlashAttention + distributed measurements
- [ ] Phase 5 · DPO + GRPO
- [ ] Phase 6 · served model with evals in CI
- [ ] Phase 7 · 3 electives
- [ ] Phase 8 · coding-round list under a timer, 3 projects written up
