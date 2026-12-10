# Resources

A map of what to read, watch and practise for each phase of [PLAN.md](PLAN.md).
Every link below was checked on 2026-12-10. Free means the main material costs nothing.

## By phase

### Phase 0 · Maths and tools

| Resource | What to use it for | Link | Free? |
|---|---|---|---|
| **3Blue1Brown, Essence of linear algebra** | Week 1: geometric picture of matrices, rank, eigenvectors | [playlist](https://www.youtube.com/playlist?list=PLZHQObOWTQDPD3MizzM2xVFitgF8hE_ab) | Yes |
| 3Blue1Brown, Essence of calculus | Week 2: derivatives and the chain rule | [playlist](https://www.youtube.com/playlist?list=PLZHQObOWTQDMsr9K-rj53DwVRMYO3t5Yr) | Yes |
| Deisenroth et al., *Mathematics for Machine Learning* | Weeks 1–4: written derivations, probability, exercises | [mml-book.github.io](https://mml-book.github.io/) | Yes (PDF) |
| NumPy user guide | Week 5: broadcasting, indexing, vectorisation | [numpy.org/doc/stable/user](https://numpy.org/doc/stable/user/) | Yes |
| PyTorch tutorials | Week 6: tensors, autograd, `nn.Module`, data loading | [docs.pytorch.org/tutorials](https://docs.pytorch.org/tutorials/) | Yes |
| Karpathy, building micrograd (video) | Week 6: scalar autograd from scratch | [video](https://www.youtube.com/watch?v=VMj-3S1tku0) | Yes |
| Anki | Card reviews for the daily 10 minutes | [apps.ankiweb.net](https://apps.ankiweb.net/) | Yes (desktop) |

### Phase 1 · Classic ML

| Resource | What to use it for | Link | Free? |
|---|---|---|---|
| **Stanford CS229 lecture notes** | Derivations for regression, GLMs, trees, k-means, PCA | [main notes (PDF)](https://cs229.stanford.edu/main_notes.pdf) · [course site](https://cs229.stanford.edu/) | Yes |
| scikit-learn user guide | Reference behaviour to check your NumPy builds against; metrics, cross-validation | [user guide](https://scikit-learn.org/stable/user_guide.html) | Yes |
| Kaggle Learn | Short refreshers on pandas, feature engineering, leakage | [kaggle.com/learn](https://www.kaggle.com/learn) | Yes |

### Phase 2 · Deep learning core

| Resource | What to use it for | Link | Free? |
|---|---|---|---|
| **Karpathy, *Neural Networks: Zero to Hero*** | The main path: micrograd → makemore → GPT → tokenizer | [course page](https://karpathy.ai/zero-to-hero.html) · [playlist](https://www.youtube.com/playlist?list=PLAqhIrjkxbuWI23v9cThsA9GvCAUhRvKZ) | Yes |
| karpathy/micrograd | Reference after your own scalar autograd | [github](https://github.com/karpathy/micrograd) | Yes |
| karpathy/makemore | Reference for the bigram, MLP and WaveNet-style models | [github](https://github.com/karpathy/makemore) | Yes |
| Prince, *Understanding Deep Learning* | Theory behind each video: initialisation, optimisers, normalisation, attention | [udlbook.github.io/udlbook](https://udlbook.github.io/udlbook/) | Yes (PDF) |
| srush/Tensor-Puzzles | Tensor-only exercises, useful before writing layers without `nn.Linear` | [github](https://github.com/srush/Tensor-Puzzles) | Yes |

### Phase 3 · Transformers and LLMs from scratch

| Resource | What to use it for | Link | Free? |
|---|---|---|---|
| **Stanford CS336, current offering (spring 2026)** | Lectures, schedule and assignment handouts | [cs336.stanford.edu](https://cs336.stanford.edu/) · [lecture playlist](https://www.youtube.com/playlist?list=PLoROMvodv4rMqXOcazWaTUHhq-yembLCV) | Yes |
| Stanford CS336, spring 2025 archive | A complete earlier run, if the current one is mid-term | [archive](https://cs336.stanford.edu/spring2025/) · [lecture playlist](https://www.youtube.com/playlist?list=PLoROMvodv4rOY23Y0BoGoBGgQ1zmU_MT_) | Yes |
| CS336 assignments (stanford-cs336 org) | A1 basics, A3 scaling, A4 data; starter code and tests | [github.com/stanford-cs336](https://github.com/stanford-cs336) · [A1](https://github.com/stanford-cs336/assignment1-basics) · [A3](https://github.com/stanford-cs336/assignment3-scaling) · [A4](https://github.com/stanford-cs336/assignment4-data) | Yes |
| karpathy/minbpe | Reference BPE after your own tokenizer | [github](https://github.com/karpathy/minbpe) | Yes |
| karpathy/nanoGPT | Reference GPT training loop, after writing your own | [github](https://github.com/karpathy/nanoGPT) | Yes |
| karpathy/nanochat | Reference full pipeline: tokenizer, pretraining, fine-tuning, serving | [github](https://github.com/karpathy/nanochat) | Yes |

### Phase 4 · Systems and scale

| Resource | What to use it for | Link | Free? |
|---|---|---|---|
| **Hugging Face, *Ultra-Scale Playbook*** | DP, ZeRO, tensor, pipeline and context parallelism, with measurements | [huggingface.co/spaces/nanotron/ultrascale-playbook](https://huggingface.co/spaces/nanotron/ultrascale-playbook) | Yes |
| *How to Scale Your Model* (Google DeepMind) | Roofline model, sharding, communication cost | [jax-ml.github.io/scaling-book](https://jax-ml.github.io/scaling-book/) | Yes |
| CS336 assignment 2 (systems) | Profiling, Triton FlashAttention, DDP, optimizer sharding | [github](https://github.com/stanford-cs336/assignment2-systems) | Yes |
| Triton tutorials | Vector add → fused softmax → matmul → fused attention | [tutorials](https://triton-lang.org/main/getting-started/tutorials/index.html) | Yes |
| PyTorch profiler recipe | Finding the real bottleneck | [recipe](https://docs.pytorch.org/tutorials/recipes/recipes/profiler_recipe.html) | Yes |
| PyTorch DDP and FSDP tutorials | Running the multi-GPU project | [DDP](https://docs.pytorch.org/tutorials/intermediate/ddp_tutorial.html) · [FSDP](https://docs.pytorch.org/tutorials/intermediate/FSDP_tutorial.html) | Yes |
| srush/GPU-Puzzles | Short CUDA-style exercises on the GPU execution model | [github](https://github.com/srush/GPU-Puzzles) | Yes |

### Phase 5 · Post-training and RL

| Resource | What to use it for | Link | Free? |
|---|---|---|---|
| **CS336 assignment 5 (alignment)** | SFT, DPO and GRPO on maths with a verifiable reward | [github](https://github.com/stanford-cs336/assignment5-alignment) | Yes |
| Sutton & Barto, *Reinforcement Learning* (2nd ed.) | Chapters 1–6 and 13: MDPs, value methods, policy gradients | [incompleteideas.net](http://incompleteideas.net/book/the-book-2nd.html) | Yes (PDF) |
| OpenAI *Spinning Up* | Policy gradients and PPO, with clean reference code | [spinningup.openai.com](https://spinningup.openai.com/en/latest/) | Yes |
| Hugging Face LLM course | SFT, chat templates, fine-tuning workflow | [huggingface.co/learn/llm-course](https://huggingface.co/learn/llm-course) | Yes |
| TRL docs | Library versions of SFT, DPO, GRPO to compare against yours | [huggingface.co/docs/trl](https://huggingface.co/docs/trl/index) | Yes |
| PEFT docs | LoRA and QLoRA in practice | [huggingface.co/docs/peft](https://huggingface.co/docs/peft/index) | Yes |

### Phase 6 · Inference and production

| Resource | What to use it for | Link | Free? |
|---|---|---|---|
| **vLLM docs** | Serving, continuous batching, quantisation, speculative decoding | [docs.vllm.ai](https://docs.vllm.ai/en/latest/) | Yes |
| Transformers generation strategies | Greedy, beam, top-k, top-p, assisted decoding | [docs](https://huggingface.co/docs/transformers/generation_strategies) | Yes |

### Phase 7 · Frontier electives

| Resource | What to use it for | Link | Free? |
|---|---|---|---|
| **ARENA curriculum** | Interpretability: induction heads, circuits, superposition, SAEs | [arena.education](https://www.arena.education/) · [learn.arena.education](https://learn.arena.education/) · [github](https://github.com/callummcdougall/ARENA_3.0) | Yes |
| Transformer Circuits thread | Primary interpretability write-ups | [transformer-circuits.pub](https://transformer-circuits.pub/) | Yes |
| Other electives | Start from the paper list below (Switch, Mamba, ViT, CLIP, DDPM, CoT) | — | — |

### The card method

| Resource | What to use it for | Link | Free? |
|---|---|---|---|
| Michael Nielsen, *Augmenting Long-term Memory* | How to write and review cards that last | [augmentingcognition.com/ltm.html](https://augmentingcognition.com/ltm.html) | Yes |

## Paper list

In reading order. Rows marked * are the core list from PLAN.md.

| # | Paper | Year | arXiv link | Why it matters | Phase |
|---|---|---|---|---|---|
| 1 | Adam: A Method for Stochastic Optimization | 2014 | [1412.6980](https://arxiv.org/abs/1412.6980) | The default optimiser; derive its bias correction | 2 |
| 2 | Batch Normalization | 2015 | [1502.03167](https://arxiv.org/abs/1502.03167) | First normalisation layer; context for LayerNorm | 2 |
| 3 | Deep Residual Learning for Image Recognition | 2015 | [1512.03385](https://arxiv.org/abs/1512.03385) | Residual connections, used in every transformer | 2 |
| 4 | Layer Normalization | 2016 | [1607.06450](https://arxiv.org/abs/1607.06450) | The normalisation transformers use | 2 |
| 5 | Decoupled Weight Decay Regularization (AdamW) | 2017 | [1711.05101](https://arxiv.org/abs/1711.05101) | Why weight decay and L2 differ under Adam | 2 |
| 6 | Attention Is All You Need * | 2017 | [1706.03762](https://arxiv.org/abs/1706.03762) | The transformer | 2 |
| 7 | Language Models are Unsupervised Multitask Learners (GPT-2) * | 2019 | [OpenAI report (PDF)](https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf) | Decoder-only LM at scale; zero-shot transfer | 3 |
| 8 | Language Models are Few-Shot Learners (GPT-3) * | 2020 | [2005.14165](https://arxiv.org/abs/2005.14165) | In-context learning emerges with scale | 3 |
| 9 | Fast Transformer Decoding: One Write-Head is All You Need (MQA) | 2019 | [1911.02150](https://arxiv.org/abs/1911.02150) | Shrinks the KV cache for faster sampling | 3 |
| 10 | GQA: Generalized Multi-Query Transformer Models | 2023 | [2305.13245](https://arxiv.org/abs/2305.13245) | The middle ground between MHA and MQA used today | 3 |
| 11 | RoFormer: Rotary Position Embedding (RoPE) | 2021 | [2104.09864](https://arxiv.org/abs/2104.09864) | The standard positional encoding | 3 |
| 12 | Root Mean Square Layer Normalization | 2019 | [1910.07467](https://arxiv.org/abs/1910.07467) | RMSNorm, the cheaper LayerNorm in modern LLMs | 3 |
| 13 | Scaling Laws for Neural Language Models (Kaplan) * | 2020 | [2001.08361](https://arxiv.org/abs/2001.08361) | Loss as a power law in parameters, data, compute | 3 |
| 14 | Training Compute-Optimal Large Language Models (Chinchilla) * | 2022 | [2203.15556](https://arxiv.org/abs/2203.15556) | Corrects Kaplan: scale data with parameters | 3 |
| 15 | The Llama 3 Herd of Models * | 2024 | [2407.21783](https://arxiv.org/abs/2407.21783) | A full open recipe: data, scaling, post-training | 3 |
| 16 | Megatron-LM | 2019 | [1909.08053](https://arxiv.org/abs/1909.08053) | Tensor parallelism for transformer layers | 4 |
| 17 | ZeRO: Memory Optimizations Toward Training Trillion Parameter Models | 2019 | [1910.02054](https://arxiv.org/abs/1910.02054) | Sharding optimizer state, gradients, parameters | 4 |
| 18 | FlashAttention * | 2022 | [2205.14135](https://arxiv.org/abs/2205.14135) | IO-aware exact attention; tiling and recomputation | 4 |
| 19 | FlashAttention-2 | 2023 | [2307.08691](https://arxiv.org/abs/2307.08691) | Better work partitioning; what you implement in Triton | 4 |
| 20 | DeepSeek-V3 Technical Report * | 2024 | [2412.19437](https://arxiv.org/abs/2412.19437) | MoE, MLA and FP8 training at frontier scale | 4 |
| 21 | Proximal Policy Optimization Algorithms | 2017 | [1707.06347](https://arxiv.org/abs/1707.06347) | The RL algorithm behind classic RLHF | 5 |
| 22 | Training language models to follow instructions (InstructGPT) * | 2022 | [2203.02155](https://arxiv.org/abs/2203.02155) | SFT → reward model → PPO, the RLHF template | 5 |
| 23 | LoRA: Low-Rank Adaptation * | 2021 | [2106.09685](https://arxiv.org/abs/2106.09685) | Fine-tuning with a tiny fraction of parameters | 5 |
| 24 | QLoRA | 2023 | [2305.14314](https://arxiv.org/abs/2305.14314) | LoRA on a 4-bit base model, fits one GPU | 5 |
| 25 | Direct Preference Optimization (DPO) * | 2023 | [2305.18290](https://arxiv.org/abs/2305.18290) | Preference tuning without a reward model or RL | 5 |
| 26 | DeepSeekMath (introduces GRPO) | 2024 | [2402.03300](https://arxiv.org/abs/2402.03300) | GRPO: PPO without a value network | 5 |
| 27 | DeepSeek-R1 * | 2025 | [2501.12948](https://arxiv.org/abs/2501.12948) | Reasoning from RL with verifiable rewards | 5 |
| 28 | Fast Inference from Transformers via Speculative Decoding (Leviathan) | 2022 | [2211.17192](https://arxiv.org/abs/2211.17192) | Draft-and-verify sampling with the same output distribution | 6 |
| 29 | Efficient Memory Management for LLM Serving with PagedAttention (vLLM) | 2023 | [2309.06180](https://arxiv.org/abs/2309.06180) | Paged KV cache; why vLLM batches well | 6 |
| 30 | GPTQ | 2022 | [2210.17323](https://arxiv.org/abs/2210.17323) | Post-training weight quantisation to 3–4 bits | 6 |
| 31 | AWQ | 2023 | [2306.00978](https://arxiv.org/abs/2306.00978) | Activation-aware quantisation; protects salient weights | 6 |
| 32 | Switch Transformers | 2021 | [2101.03961](https://arxiv.org/abs/2101.03961) | Simple top-1 mixture-of-experts routing | 7 |
| 33 | Mamba: Linear-Time Sequence Modeling with Selective State Spaces | 2023 | [2312.00752](https://arxiv.org/abs/2312.00752) | The main state-space alternative to attention | 7 |
| 34 | Chain-of-Thought Prompting Elicits Reasoning | 2022 | [2201.11903](https://arxiv.org/abs/2201.11903) | Starting point for the reasoning elective | 7 |
| 35 | An Image is Worth 16x16 Words (ViT) | 2020 | [2010.11929](https://arxiv.org/abs/2010.11929) | Transformers on image patches | 7 |
| 36 | Learning Transferable Visual Models From Natural Language Supervision (CLIP) | 2021 | [2103.00020](https://arxiv.org/abs/2103.00020) | Contrastive image–text training | 7 |
| 37 | Denoising Diffusion Probabilistic Models (DDPM) | 2020 | [2006.11239](https://arxiv.org/abs/2006.11239) | The base for the small diffusion build | 7 |
| 38 | In-context Learning and Induction Heads | 2022 | [web](https://transformer-circuits.pub/2022/in-context-learning-and-induction-heads/index.html) | A circuit you can find in your own small model | 7 |
| 39 | Towards Monosemanticity (sparse autoencoders) | 2023 | [web](https://transformer-circuits.pub/2023/monosemantic-features/index.html) | Dictionary learning to pull features out of superposition | 7 |
| 40 | Constitutional AI: Harmlessness from AI Feedback | 2022 | [2212.08073](https://arxiv.org/abs/2212.08073) | AI feedback in place of human labels; for the alignment elective | 7 |

## Practice sites

| Site | What to use it for | Link | Free? |
|---|---|---|---|
| Kaggle | Phase 1 tabular project; datasets and past competitions with public baselines | [kaggle.com/competitions](https://www.kaggle.com/competitions) | Yes |
| Deep-ML | ML coding problems (NumPy, PyTorch) for the phase 8 coding round | [deep-ml.com](https://www.deep-ml.com/) | Free tier |
| LeetCode | General coding-round practice, paired with the DSA plan | [leetcode.com](https://leetcode.com/) | Free tier; Premium is paid |

## How to use

1. Each phase has one primary source, listed first and in bold. Work through it.
2. Use the other rows only when you are stuck or need a second explanation.
3. Read papers one a week, in the order of the paper list, three passes each.
4. Write your own implementation before you open a reference repo.
5. If a link breaks, search the title; do not swap in a new source mid-phase.
