# Specs · phases 0, 1, 2

What to build from scratch in phases 0–2, and how to know it is right. Each item gives the interface,
the required behaviour, the oracle to test against, and a "Done when" list. It does not say how to
implement anything, and it does not derive any gradient. That part is yours.

API names below were checked against the PyTorch 2.15 docs (docs.pytorch.org), the scikit-learn 1.10
docs (scikit-learn.org) and the SciPy docs (docs.scipy.org) in December 2026. If your installed
versions differ, check the signature in your version before writing the test.

## How to work

1. Read the item. Read the paper or chapter it points to. Derive anything that needs deriving on
   paper, in `notes/`.
2. Write `test_<name>.py` first, from this spec, against the oracle. Run it and watch it fail.
3. Write `<name>.py` until the tests pass. No looking at reference implementations while you do this.
4. Do the measurement the item asks for. Record the numbers and one or two sentences on what surprised
   you in `notes/phaseK.md`, under a heading with the item id.
5. Press Done on the item in the dashboard (Work, AI).

Running tests, from `ai/scratch/`:

```text
pytest phase0 -q
pytest phase1/test_kmeans.py -q
```

Put an empty `__init__.py` in each `phaseK/` folder and a `pytest.ini` in `scratch/` with
`pythonpath = .` under `[pytest]`, so later phases can import earlier ones
(`from phase0.stable_softmax import log_softmax`). Reusing your own earlier code is encouraged.

General rules for every item:

- Seed everything: `np.random.default_rng(seed)` in NumPy, `torch.Generator().manual_seed(seed)` or
  `torch.manual_seed(seed)` in PyTorch. Functions that use randomness take an `rng` or `generator`
  argument; no hidden global state.
- Validate inputs at the public boundary: wrong shapes, wrong dtypes, out-of-range hyperparameters raise
  `ValueError` with a message that names the problem. Tests check this.
- Never mutate inputs unless the spec says the function works in place.
- Libraries named "banned" are banned inside `<name>.py`. Anything is allowed inside `test_<name>.py`.

## Tolerance conventions

Run correctness checks in float64 (`np.float64`, `torch.float64`). Use float32 only where a spec asks
for a float32 check.

Assertions: `np.testing.assert_allclose(actual, desired, rtol=..., atol=...)` for NumPy and
`torch.testing.assert_close(actual, expected, rtol=..., atol=...)` for tensors. Pass both tolerances
explicitly; do not rely on defaults (for reference, `assert_close` defaults to rtol 1e-7, atol 1e-7
for float64 and rtol 1.3e-6, atol 1e-5 for float32).

| Kind of comparison | rtol | atol |
|---|---|---|
| Same closed-form quantity, float64 | 1e-10 | 1e-12 |
| Same algorithm and conventions as the oracle, float64 (optimisers, layers, conv) | 1e-7 | 1e-9 |
| Same algorithm, float32 | 1e-5 | 1e-6 |
| Your iterative solver vs the oracle's different solver (GD vs L-BFGS), after convergence | 1e-4 | 1e-6 |
| Finite differences vs analytic gradient, float64 | relative error below 1e-7 | |
| Random quantities (init statistics, dropout masks) | within 4 standard errors of the expected value | |

If a test only passes with a looser tolerance than the table allows, the gap is a finding: find out
why before loosening it, and write the reason in the test as a comment.

## Rebuild log

When an item passes all its tests, press Done on it in the dashboard. It comes back as a review after 1, 3, 7, 14, 30 and 60 days.

```text
id,name,phase,first_built,last_rebuild,next_rebuild,step,minutes
P0.5,stable_softmax,0,2027-01-12,,2027-01-15,1,45
```

- `id` and `name` as in the item heading; `phase` is 0, 1 or 2.
- `first_built` is the day the tests first passed. `next_rebuild` is that day plus 3.
- `step` is the position in the schedule 3, 7, 14, 30, 60 days (1 to 5) of the next rebuild.
- `minutes` is how long the last build or rebuild took.

A rebuild means: move `<name>.py` out of the way, open a blank file, write it again with no notes, and
run the existing `test_<name>.py`. The test file is the acceptance check and is kept. If the rebuild
passes, set `last_rebuild` to today, advance `step`, and set `next_rebuild` to today plus the next
interval. If it fails, write down what you forgot, make cards for it, and keep `step` where it is.

## Progress

Phase 0 · maths and tools
- [ ] P0.1 svd_compress
- [ ] P0.2 grad_check
- [ ] P0.3 mle_map
- [ ] P0.4 info_theory
- [ ] P0.5 stable_softmax
- [ ] P0.6 micrograd

Phase 1 · classic ML
- [ ] P1.1 linear_regression
- [ ] P1.2 logistic_regression
- [ ] P1.3 decision_tree
- [ ] P1.4 kmeans
- [ ] P1.5 pca
- [ ] P1.6 knn
- [ ] P1.7 metrics

Phase 2 · deep learning core
- [ ] P2.1 linear
- [ ] P2.2 mlp
- [ ] P2.3 sgd_momentum
- [ ] P2.4 adam
- [ ] P2.5 adamw
- [ ] P2.6 lr_schedule
- [ ] P2.7 layernorm
- [ ] P2.8 rmsnorm
- [ ] P2.9 dropout
- [ ] P2.10 conv2d
- [ ] P2.11 batchnorm
- [ ] P2.12 overfit_one_batch

Zero to Hero milestones (reference only)
- [ ] micrograd
- [ ] makemore: bigram
- [ ] makemore: MLP
- [ ] makemore: activations and BatchNorm
- [ ] makemore: backprop ninja
- [ ] makemore: WaveNet
- [ ] GPT from scratch
- [ ] GPT tokenizer

---

## Phase 0 · maths and tools

Allowed in implementations: Python standard library, NumPy. Pillow or `imageio` for reading images
only. Banned: SciPy, PyTorch, scikit-learn (tests may use all of them).

### P0.1 · svd_compress

File `scratch/phase0/svd_compress.py`, tests `scratch/phase0/test_svd_compress.py`.

Low-rank approximation of an image with the SVD, and a measurement of error against rank.
`np.linalg.svd` is allowed: the exercise is the approximation and its error, not the decomposition.

Interface:

```python
def rank_k_approx(A: np.ndarray, k: int) -> np.ndarray:
    """A: (m, n) float. Returns the best rank-k approximation, shape (m, n)."""

def compress_image(img: np.ndarray, k: int) -> np.ndarray:
    """img: (H, W) or (H, W, 3), floats in [0, 1]. Colour images are approximated per channel.
    Returns the same shape and dtype, clipped to [0, 1]."""

def relative_error(A: np.ndarray, A_hat: np.ndarray) -> float:
    """Frobenius norm of (A - A_hat) divided by Frobenius norm of A."""

def psnr(img: np.ndarray, img_hat: np.ndarray) -> float:
    """Peak signal-to-noise ratio in dB for images in [0, 1]."""

def storage_ratio(m: int, n: int, k: int) -> float:
    """Numbers stored by the rank-k factors divided by m * n."""

def error_curve(A: np.ndarray, ranks: list[int]) -> list[tuple[int, float]]:
    """(k, relative_error) for each k in ranks. Must compute the SVD once, not once per k."""
```

Required behaviour:
- `k` must satisfy `1 <= k <= min(m, n)`; otherwise `ValueError`.
- `k == min(m, n)` reproduces `A` to float64 round-off.
- The rank of the result (`np.linalg.matrix_rank`) is at most `k`.

Oracle:
- Eckart–Young–Mirsky theorem: the Frobenius error of the best rank-k approximation is determined by
  the discarded singular values. Compute that value from `np.linalg.svd(A, compute_uv=False)` and
  compare with `relative_error`, rtol 1e-10.
- Optimality spot check: for 100 random rank-k matrices `B` of the same shape, the error of your
  approximation is never larger than that of `B`.

Edge cases: a rank-1 matrix (error 0 at k = 1); a matrix with repeated singular values; tall and wide
matrices; an all-zero matrix (define and test `relative_error` for it rather than dividing by zero).

Measurement: take one photograph (grayscale, at least 256 by 256). Plot relative error and PSNR
against k for k in 1..min(H, W). Record the k needed for 30 dB PSNR, the storage ratio at that k,
and the k at which 90% and 99% of the squared singular-value mass is captured. Save the image grid
for k in {5, 20, 50, 100} under `notes/`.

Done when:
- [ ] All interface functions exist with the shapes above and pass the tests.
- [ ] Eckart–Young check passes on random matrices of at least 4 different shapes.
- [ ] `error_curve` calls the SVD once (test it with a counter or a mock).
- [ ] Numbers and figure recorded in `notes/phase0.md`.

### P0.2 · grad_check

File `scratch/phase0/grad_check.py`, tests `scratch/phase0/test_grad_check.py`.

A finite-difference gradient checker for any scalar-valued function of one or more arrays. Every later
item that computes a gradient by hand is checked with this.

Interface:

```python
def numerical_grad(f: Callable[..., float], inputs: list[np.ndarray], eps: float = 1e-6) -> list[np.ndarray]:
    """f(*inputs) returns a Python float or 0-d array. Returns one array per input, same shapes."""

def relative_error(a: np.ndarray, b: np.ndarray) -> float:
    """Max over elements of |a - b| / max(|a|, |b|, tiny), with tiny = 1e-12."""

def check_grad(f: Callable[..., float], grad_f: Callable[..., list[np.ndarray]],
               inputs: list[np.ndarray], eps: float = 1e-6, tol: float = 1e-7) -> tuple[bool, list[float]]:
    """Compares grad_f(*inputs) with numerical_grad. Returns (passed, per-input relative errors)."""
```

Required behaviour:
- Works for inputs of any shape, including 0-d arrays and several inputs of different shapes.
- Leaves every input array exactly as it found it (bit-for-bit), even if `f` raises part-way.
- Truncation error is second order in `eps`: on a smooth test function, halving `eps` (in the range
  where round-off does not dominate) reduces the error by roughly a factor of 4. Test this.
- Rejects non-float64 inputs with `ValueError` (finite differences in float32 are not meaningful at
  this `eps`).

Oracle:
- Hand-known gradients: `sum(x**2)`, `sum(sin(x) * y)`, `log(det(A))` for a symmetric positive
  definite `A`, the quadratic form `x @ A @ x` with a non-symmetric `A`.
- `torch.autograd.grad` on the same functions written in torch, float64. Compare
  `numerical_grad` with autograd at relative error below 1e-7.
- For orientation only: `torch.autograd.gradcheck` uses `eps=1e-6, atol=1e-05, rtol=0.001` by
  default and warns that it is meant for double precision.

Edge cases: a function with a kink (`abs`, `relu`) evaluated exactly at the kink, which should be
reported as a failure rather than crash; a function of a single scalar; a planted bug (a gradient
that is off by a factor of 2 in one element) must be caught.

Measurement: for one smooth function, plot relative error against `eps` for `eps` in 1e-1 .. 1e-12 on
a log-log scale. Record the `eps` that minimises error and explain the two regimes in your notes.

Done when:
- [ ] All hand-known gradients and the autograd comparison pass.
- [ ] Input-unchanged test and second-order test pass.
- [ ] The planted bug is detected.
- [ ] Error-vs-eps plot and explanation recorded.

### P0.3 · mle_map

File `scratch/phase0/mle_map.py`, tests `scratch/phase0/test_mle_map.py`.

Maximum-likelihood and maximum-a-posteriori estimates for a Gaussian, with a conjugate prior.

Interface:

```python
def gaussian_mle(x: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """x: (n,) or (n, d). Returns (mean, variance) for (n,) as 0-d arrays,
    or (mean (d,), covariance (d, d)) for (n, d). Maximum-likelihood, not unbiased."""

def gaussian_log_likelihood(x: np.ndarray, mean: float, var: float) -> float:
    """Total log-likelihood of 1-d data x: (n,) under N(mean, var)."""

def map_mean_known_var(x: np.ndarray, var: float, prior_mean: float, prior_var: float) -> tuple[float, float]:
    """1-d data, known noise variance, Normal prior on the mean.
    Returns (MAP estimate of the mean, posterior variance of the mean)."""
```

Stretch: `map_normal_inverse_gamma(x, mu0, kappa0, alpha0, beta0) -> tuple[float, float]`, the joint
MAP (mode) of mean and variance under a Normal-Inverse-Gamma prior (Murphy, *Conjugate Bayesian
analysis of the Gaussian distribution*, 2007, for the parameterisation).

Required behaviour:
- `n == 0` with a prior returns the prior; `gaussian_mle` with `n == 0` raises `ValueError`.
- Variances must be positive; `ValueError` otherwise.

Oracle:
- `gaussian_mle` (1-d): `scipy.stats.norm.fit(x)` returns the MLE `(loc, scale)`; compare `mean` and
  `scale**2`, rtol 1e-10. (n, d): `np.mean` and `np.cov(x, rowvar=False, bias=True)`.
- `gaussian_log_likelihood`: `scipy.stats.norm.logpdf(x, loc, scale).sum()`.
- `map_mean_known_var`: minimise the negative log posterior numerically with
  `scipy.optimize.minimize_scalar`, writing the log prior and log likelihood with
  `scipy.stats.norm.logpdf`. Compare, atol 1e-6. This oracle does not need the closed form.
- Posterior variance: compare with the inverse of a finite-difference second derivative of the
  negative log posterior at the mode (use your P0.2 code twice, or a 3-point stencil), rtol 1e-5.

Properties to test:
- As `prior_var` grows (1e12), MAP approaches the MLE.
- As `prior_var` shrinks (1e-12), MAP approaches `prior_mean`.
- For fixed prior, the MAP estimate moves monotonically toward the MLE as `n` grows (same data
  stream, prefixes of increasing length).
- Posterior variance does not depend on the data values, only on `n` (check two datasets, same `n`).

Measurement: true mean 2, variance 1; prior N(0, 1). For n in {1, 2, 5, 10, 50, 500}, over 2000
repetitions, record mean squared error of MLE and MAP. Note where MAP wins and where the difference
vanishes. Repeat with a badly wrong prior N(-5, 0.1) and record the result.

Done when:
- [ ] All oracle comparisons pass.
- [ ] All four properties pass.
- [ ] MSE table for both priors recorded.

### P0.4 · info_theory

File `scratch/phase0/info_theory.py`, tests `scratch/phase0/test_info_theory.py`.

Entropy, cross-entropy and KL divergence for discrete distributions, in nats by default.

Interface:

```python
def entropy(p: np.ndarray, base: float | None = None) -> np.ndarray:
    """p: (..., K), each row a distribution. Returns shape (...)."""

def cross_entropy(p: np.ndarray, q: np.ndarray, base: float | None = None) -> np.ndarray:
    """p, q: (..., K), broadcastable. Returns shape (...)."""

def kl_divergence(p: np.ndarray, q: np.ndarray, base: float | None = None) -> np.ndarray:
    """KL(p || q). Same shapes as cross_entropy."""

def mutual_information(joint: np.ndarray, base: float | None = None) -> float:
    """joint: (A, B) joint distribution of two discrete variables."""
```

Required behaviour:
- Distributions are along the last axis. Inputs with negative entries, or rows that do not sum to 1
  within 1e-8, raise `ValueError`. No silent normalisation.
- Convention 0 · log 0 = 0. `kl_divergence` is `+inf` where `p > 0` and `q == 0`, and finite where
  only `q > 0`. No `RuntimeWarning` in any of these cases (run the tests with `-W error`).
- `base=None` means natural log; `base=2` gives bits.

Oracle:
- `scipy.stats.entropy(pk, qk=None, base=None, axis=0)`: entropy when `qk` is omitted, KL when it is
  given. Note it normalises its inputs and uses `axis=0` by default; pass `axis=-1`.
- `scipy.special.rel_entr` summed over the last axis for KL.
- `sklearn.metrics.mutual_info_score(labels_true, labels_pred, contingency=None)` with a
  contingency table built from integer counts, for `mutual_information` (it returns nats).

Properties to test (random distributions, at least 1000 rows, several K):
- Entropy is non-negative and at most log K, with the upper bound reached only by the uniform
  distribution and 0 reached by one-hot rows.
- KL is non-negative, zero iff `p == q`, and not symmetric (find and keep a concrete example).
- Cross-entropy equals entropy plus KL, rtol 1e-10.
- Mutual information is non-negative, zero for a product of marginals, and equals the entropy of
  either variable when one is a deterministic function of the other.
- Changing base scales every quantity by the same constant.

Measurement: by hand on paper, then with the code, for p = (1/2, 1/4, 1/4) and q = uniform on 3:
entropy in bits, both KL directions, cross-entropy. Write one paragraph on why minimising
cross-entropy over q with p fixed is the same as minimising KL.

Done when:
- [ ] Oracle comparisons pass for random inputs with batch dimensions.
- [ ] All properties pass, under `-W error`.
- [ ] The hand computation matches the code and is recorded.

### P0.5 · stable_softmax

File `scratch/phase0/stable_softmax.py`, tests `scratch/phase0/test_stable_softmax.py`.

Softmax, log-softmax, log-sum-exp and cross-entropy from logits, that never overflow or produce NaN
for finite inputs.

Interface:

```python
def logsumexp(x: np.ndarray, axis: int = -1, keepdims: bool = False) -> np.ndarray: ...
def softmax(x: np.ndarray, axis: int = -1) -> np.ndarray: ...
def log_softmax(x: np.ndarray, axis: int = -1) -> np.ndarray: ...

def cross_entropy(logits: np.ndarray, targets: np.ndarray, reduction: str = "mean") -> np.ndarray | float:
    """logits: (N, C) float. targets: (N,) int in [0, C).
    reduction in {"mean", "sum", "none"}; "none" returns (N,)."""

def cross_entropy_grad(logits: np.ndarray, targets: np.ndarray) -> np.ndarray:
    """Gradient of the mean cross-entropy with respect to logits, shape (N, C)."""
```

Required behaviour:
- For finite inputs of any magnitude, outputs are finite (except `log_softmax` may be very negative)
  and no `RuntimeWarning` is emitted. Test under `np.errstate(all="raise")`.
- `softmax` rows sum to 1 within 1e-12 and are non-negative.
- A row of all `-inf` gives `logsumexp == -inf`; a single `-inf` entry among finite ones gives a
  softmax probability of exactly 0 for that entry and no NaN anywhere.
- Out-of-range targets and unknown `reduction` raise `ValueError`.

Oracle (float64):
- `scipy.special.logsumexp(a, axis=None, b=None, keepdims=False, return_sign=False)`.
- `scipy.special.softmax` and `scipy.special.log_softmax`.
- `torch.nn.functional.cross_entropy(input, target, reduction=...)` on the same logits as a float64
  tensor.
- `cross_entropy_grad`: `torch.autograd` through `F.cross_entropy`, and your `check_grad` from P0.2.

Test inputs must include:
- Logits of magnitude 1e4: rows like `[1e4, 0, -1e4]`, `[1e4, 1e4 + 1, 1e4 - 1]`, `[-1e4] * C`.
- Shift invariance: softmax of `x` and of `x + c` agree for scalar `c` in {-1e4, 1, 1e4}, rtol 1e-8
  (the shift itself costs some precision in `x + c`; write down how much in your notes).
- Shapes (C,), (N, C), (B, T, C) with `axis=-1`, and one case with `axis=0`.

Measurement: show that a naive `exp`-then-normalise version overflows at logits around 710 in float64
and around 89 in float32; record the exact thresholds you find and why they are those numbers.

Done when:
- [ ] All oracle comparisons pass, including at 1e4 magnitude, under `errstate(all="raise")`.
- [ ] `cross_entropy_grad` matches autograd and passes `check_grad`.
- [ ] Overflow thresholds recorded.

### P0.6 · micrograd

File `scratch/phase0/micrograd.py`, tests `scratch/phase0/test_micrograd.py`.

A scalar-valued reverse-mode autograd engine and a small neural-network library on top of it.
Reference: Karpathy, *The spelled-out intro to neural networks and backpropagation: building
micrograd*. Watch it first, then build from a blank file without the video or the repo open.

Interface:

```python
class Value:
    data: float
    grad: float
    def __init__(self, data: float, _children: tuple["Value", ...] = (), _op: str = ""): ...
    # binary ops with Value, int or float on either side:
    def __add__(self, other) -> "Value": ...     # and __radd__
    def __mul__(self, other) -> "Value": ...     # and __rmul__
    def __pow__(self, k: int | float) -> "Value": ...   # constant exponent only
    def __neg__(self) -> "Value": ...
    def __sub__(self, other) -> "Value": ...     # and __rsub__
    def __truediv__(self, other) -> "Value": ... # and __rtruediv__
    def exp(self) -> "Value": ...
    def log(self) -> "Value": ...
    def tanh(self) -> "Value": ...
    def relu(self) -> "Value": ...
    def backward(self) -> None: ...

class Neuron:
    def __init__(self, nin: int, nonlin: bool = True, rng: random.Random | None = None): ...
    def __call__(self, x: list[Value | float]) -> Value: ...
    def parameters(self) -> list[Value]: ...

class Layer:
    def __init__(self, nin: int, nout: int, **kwargs): ...
    def __call__(self, x: list[Value | float]) -> Value | list[Value]: ...
    def parameters(self) -> list[Value]: ...

class MLP:
    def __init__(self, nin: int, nouts: list[int], rng: random.Random | None = None): ...
    def __call__(self, x: list[Value | float]) -> Value | list[Value]: ...
    def parameters(self) -> list[Value]: ...
    def zero_grad(self) -> None: ...
```

Required behaviour:
- `backward()` is called on a scalar output, sets its gradient to 1, and fills `.grad` of every node
  in the graph, visiting nodes in reverse topological order.
- Gradients accumulate: a node used more than once (for example `a * a`, or `b` feeding two
  branches) gets the full gradient. Calling `backward()` twice without zeroing doubles every leaf
  gradient (the same as torch with `retain_graph=True`).
- `backward()` works on a graph 10 000 nodes deep (a long chain of additions) without
  `RecursionError`.
- `log` of a non-positive value raises `ValueError`. The derivative of `relu` at exactly 0 is 0, as in
  torch.
- Subtraction and division are built from the primitive ops, not given their own backward rules.
- Only the standard library (`math`, `random`) is used. No NumPy in `micrograd.py`.

Oracle: `torch.autograd`. For each test expression, build the same expression from
`torch.tensor(..., dtype=torch.float64, requires_grad=True)` leaves, call `.backward()`, and
compare the output value and every leaf gradient, rtol 1e-10, atol 1e-12. Expressions must include:
- every op on its own, with Python numbers on the left and right;
- Karpathy's two sanity-check expressions from the micrograd repository's test file (rewrite them
  yourself from the video, do not copy the file);
- reuse: `a * a`, `a + a`, `(a * b + b) * a`;
- a random expression generator: random DAGs of 50 to 200 ops over 5 leaves, 200 seeds, ops chosen
  from the list above with inputs kept in the valid domain.

Tiny MLP training: `sklearn.datasets.make_moons(n_samples=100, noise=0.1, random_state=0)` (data
only), `MLP(2, [16, 16, 1])`, a loss of your choice (record which and why), plain gradient descent.

Done when:
- [ ] Every oracle comparison passes, including 200 random DAGs.
- [ ] Reuse, double-backward and 10 000-deep tests pass.
- [ ] The MLP reaches at least 95% training accuracy on the moons data; plot the decision boundary
      and save it under `notes/`.
- [ ] Loss curve and the number of steps to reach 95% recorded.

---

## Phase 1 · classic ML

Allowed in implementations: NumPy, and your own phase 0 modules. Banned: SciPy, scikit-learn,
PyTorch. `np.linalg` is allowed except where an item bans a function.

Oracle: scikit-learn, used only in tests. Data for tests: `sklearn.datasets` (`load_iris`,
`load_breast_cancer`, `load_diabetes`, `make_classification`, `make_regression`, `make_blobs`), split
with `sklearn.model_selection.train_test_split(..., random_state=0)`.

Common interface for estimators: a class with `fit(X, y) -> self`, `predict(X)`, and fitted attributes
ending in an underscore, set only by `fit`. Calling `predict` before `fit` raises `RuntimeError`.
`X` is `(n, d)` float, `y` is `(n,)`.

Note on scikit-learn 1.10: `LogisticRegression` now takes `alpha` and has deprecated `C` (to be
removed in 1.14); "the new `alpha` is equivalent to `C=1/alpha`" (scikit-learn docs). On an older
version, use `C` and convert. The objectives below are defined so that one conversion,
`alpha = n_samples * l2`, maps your `l2` to the oracle's `alpha` for both `Ridge` and
`LogisticRegression`. Check this against the objective written on each docs page before relying on it.

### P1.1 · linear_regression

File `scratch/phase1/linear_regression.py`, tests `scratch/phase1/test_linear_regression.py`.

Least squares with optional L2 regularisation, solved two ways.

Objective: (1 / (2n)) · ||y − Xw − b||² + (l2 / 2) · ||w||², with the intercept `b` not penalised.

Interface:

```python
class LinearRegression:
    def __init__(self, l2: float = 0.0, fit_intercept: bool = True, method: str = "closed_form",
                 lr: float = 0.1, max_iter: int = 10_000, tol: float = 1e-10): ...
    def fit(self, X: np.ndarray, y: np.ndarray) -> "LinearRegression": ...
    def predict(self, X: np.ndarray) -> np.ndarray: ...   # (n,)
    coef_: np.ndarray        # (d,)
    intercept_: float
    loss_history_: list[float]   # empty for closed_form
    n_iter_: int
```

`method` is `"closed_form"` or `"gd"` (full-batch gradient descent). `gd` stops when the change in
loss between iterations falls below `tol` or at `max_iter`.

Banned here: `np.linalg.lstsq`, `np.linalg.pinv`, `np.linalg.inv`. `np.linalg.solve` and
`np.linalg.cholesky` are allowed.

Oracle:
- `sklearn.linear_model.LinearRegression(fit_intercept=True)` for `l2 == 0`.
- `sklearn.linear_model.Ridge(alpha=n * l2, fit_intercept=True, solver="cholesky")` for `l2 > 0`.
  The docs give Ridge's objective as ||y − Xw||² + alpha · ||w||²; confirm your conversion from it.
- Closed form vs oracle: rtol 1e-8 on `coef_` and `intercept_`.
- GD vs oracle, on standardised features (`sklearn.preprocessing.StandardScaler` in the test): the
  "different solver" tolerance from the table.

Edge cases: `l2 == 0` with exactly collinear columns is detected by the closed form and raises a
clear error (not a silent garbage answer); the same data with `l2 > 0` fits fine. `d > n` with `l2 > 0`.
`fit_intercept=False`. A single feature. `loss_history_` is non-increasing for a small enough `lr`.

Measurement: on `load_diabetes`, unscaled vs standardised features, record the number of GD
iterations to reach `tol` at the largest stable `lr` for each. Record the largest stable `lr` and
how it relates to the data (write the relationship in your notes after you find it).

Stretch: L1 (lasso) by coordinate descent, against `sklearn.linear_model.Lasso(alpha=l1)` whose
objective uses the same (1 / (2n)) scaling on the squared error.

Done when:
- [ ] Both methods match the oracle on `make_regression` and `load_diabetes`, for `l2` in {0, 0.1, 10}.
- [ ] Edge-case tests pass.
- [ ] Iteration counts and stable `lr` recorded.

### P1.2 · logistic_regression

File `scratch/phase1/logistic_regression.py`, tests `scratch/phase1/test_logistic_regression.py`.

Binary logistic regression and multinomial (softmax) regression, L2 regularised, fitted by
full-batch gradient descent.

Objective: mean cross-entropy over samples + (l2 / 2) · ||W||², intercepts not penalised.

Interface:

```python
class LogisticRegression:
    def __init__(self, l2: float = 1e-2, lr: float = 0.5, max_iter: int = 20_000,
                 tol: float = 1e-12, fit_intercept: bool = True): ...
    def fit(self, X: np.ndarray, y: np.ndarray) -> "LogisticRegression": ...
    def decision_function(self, X: np.ndarray) -> np.ndarray:  # (n,) binary, (n, K) multiclass
    def predict_proba(self, X: np.ndarray) -> np.ndarray:      # (n, K), rows sum to 1
    def predict(self, X: np.ndarray) -> np.ndarray:            # (n,), labels from classes_
    classes_: np.ndarray     # sorted unique labels
    coef_: np.ndarray        # (1, d) if binary, (K, d) if K > 2
    intercept_: np.ndarray   # (1,) or (K,)
    loss_history_: list[float]
```

Binary uses a sigmoid on one score; K > 2 uses a softmax over K scores (the over-parameterised form,
one row per class). Labels can be any sortable values (strings included). Use your P0.5 functions
for every log and softmax.

Oracle: `sklearn.linear_model.LogisticRegression(alpha=n * l2, solver="lbfgs", tol=1e-10,
max_iter=10_000)` (scikit-learn 1.10; on older versions `C=1 / (n * l2)`). For K > 2, lbfgs fits the
multinomial loss, which matches yours. Compare `coef_`, `intercept_` and `predict_proba` with the
"different solver" tolerance, on standardised features, for `l2` in {1e-3, 1e-1}.
Also check that your gradient passes `check_grad` from P0.2 on a small random problem.

Edge cases: K == 1 in `y` raises `ValueError`. Linearly separable data with `l2 == 0`: the weights
keep growing; your `fit` must not produce NaN or inf in the loss (record what happens to the norm of
`coef_`). Extreme scores of magnitude 1e4 in `predict_proba` give exact 0/1 probabilities without
warnings.

Measurement: on `load_breast_cancer`, test accuracy and log-loss for `l2` over a log grid
1e-5 .. 1e1; plot both and record the best value. Note the training vs test gap at each end.

Done when:
- [ ] Binary (`load_breast_cancer`) and multiclass (`load_iris`) match the oracle.
- [ ] Gradient check passes; edge cases pass under `-W error`.
- [ ] Regularisation sweep recorded.

### P1.3 · decision_tree

File `scratch/phase1/decision_tree.py`, tests `scratch/phase1/test_decision_tree.py`.

A CART classification tree (Breiman, Friedman, Olshen and Stone, *Classification and Regression
Trees*, 1984) with binary splits on numeric features.

Interface:

```python
class DecisionTreeClassifier:
    def __init__(self, criterion: str = "gini", max_depth: int | None = None,
                 min_samples_split: int = 2, min_samples_leaf: int = 1): ...
    def fit(self, X: np.ndarray, y: np.ndarray) -> "DecisionTreeClassifier": ...
    def predict(self, X: np.ndarray) -> np.ndarray: ...
    def predict_proba(self, X: np.ndarray) -> np.ndarray: ...   # (n, K), class frequencies at the leaf
    def get_depth(self) -> int: ...
    def get_n_leaves(self) -> int: ...
    classes_: np.ndarray
```

Conventions (so results are comparable with the oracle):
- `criterion` is `"gini"` or `"entropy"`.
- A split is (feature j, threshold t); samples with `X[:, j] <= t` go left. Thresholds are midpoints
  between consecutive distinct sorted values of the feature at that node.
- A node is a leaf if it is pure, has depth `max_depth`, has fewer than `min_samples_split` samples,
  or no split leaves at least `min_samples_leaf` samples on each side.
- Depth of a tree with only a root is 0.

Oracle: `sklearn.tree.DecisionTreeClassifier(criterion=..., max_depth=..., min_samples_split=...,
min_samples_leaf=..., random_state=0)`. Its docs note that features are randomly permuted at every
split, so when two splits tie exactly the oracle may pick either. Use continuous-feature datasets
(`load_iris`, `load_breast_cancer`, `make_classification`) where exact ties are unlikely.
- For `max_depth` in {1, 2, 3, 5} and both criteria: `predict` agrees with the oracle on every test
  point, and `get_depth()` and `get_n_leaves()` are equal.
- For `max_depth=None`: training accuracy equal to the oracle's; test accuracy within 2 points.
- `predict_proba` equal to the oracle's at depth 1..5, rtol 1e-12.

Edge cases: all labels equal (a single leaf); a constant feature (never chosen); duplicate rows with
different labels (the tree stops without looping forever); `min_samples_leaf` larger than half the data
(a single leaf); string labels.

Performance requirement: fitting a full tree on 10 000 rows by 20 features takes under 10 seconds.
Record your time and what you changed to get there.

Measurement: on `load_breast_cancer`, train and test accuracy against `max_depth` 1..15. Record the
depth where test accuracy peaks and the gap at depth 15.

Stretch: `feature_importances_` (impurity-based, normalised) against the oracle's.

Done when:
- [ ] Depth-limited trees agree with the oracle exactly on three datasets and both criteria.
- [ ] Edge cases and the performance requirement pass.
- [ ] Depth sweep recorded.

### P1.4 · kmeans

File `scratch/phase1/kmeans.py`, tests `scratch/phase1/test_kmeans.py`.

Lloyd's k-means with k-means++ seeding (Arthur and Vassilvitskii, *k-means++: The Advantages of
Careful Seeding*, 2007).

Interface:

```python
def kmeans_plusplus(X: np.ndarray, k: int, rng: np.random.Generator) -> np.ndarray:
    """Returns (k, d) initial centres chosen from the rows of X, as in the 2007 paper."""

class KMeans:
    def __init__(self, n_clusters: int = 8, init: str | np.ndarray = "k-means++", n_init: int = 1,
                 max_iter: int = 300, tol: float = 1e-4, random_state: int | None = None): ...
    def fit(self, X: np.ndarray) -> "KMeans": ...
    def predict(self, X: np.ndarray) -> np.ndarray: ...   # (n,) index of nearest centre
    cluster_centers_: np.ndarray   # (k, d)
    labels_: np.ndarray            # (n,)
    inertia_: float                # sum of squared distances to the assigned centre
    n_iter_: int
```

`init` is `"k-means++"`, `"random"` (k distinct rows) or a `(k, d)` array. With `n_init > 1`, keep the
run with the lowest inertia. Convergence: stop when the centres move by less than `tol` (define the
measure in a docstring) or when labels stop changing, or at `max_iter`. The assignment step must be
vectorised (no Python loop over samples).

Oracle: `sklearn.cluster.KMeans(n_clusters=k, init=<same array>, n_init=1, max_iter=300, tol=0,
algorithm="lloyd")`. Given identical initial centres and `tol=0` in both, `labels_` must be identical
and `cluster_centers_` and `inertia_` equal within rtol 1e-8, on `make_blobs` and `load_iris`. Do not
compare `n_iter_` (the oracle scales `tol` differently).

Do not compare k-means++ seeds with the oracle: scikit-learn uses a greedy variant that tries several
candidates per step. Test your seeding statistically instead:
- With a fixed first centre on a small dataset of 4 points, the empirical frequency of each point
  being chosen second over 20 000 draws matches the probabilities the paper specifies, within 4
  standard errors.
- Over 50 seeds on `make_blobs(centers=10)`, mean final inertia with k-means++ is lower than with
  `"random"`.

Edge cases: `k == n` (inertia 0); `k > n` raises `ValueError`; duplicate points; an empty cluster
during iteration (must not produce NaN; choose and document a policy and test it with a constructed
case); `inertia_` never increases between iterations (record it per iteration and test).

Measurement: elbow plot (inertia against k = 1..12) for `load_iris` standardised; record the k you
would pick and why.

Done when:
- [ ] Exact agreement with the oracle from a shared initialisation.
- [ ] Both statistical seeding tests pass.
- [ ] Edge cases and monotone-inertia test pass.
- [ ] Elbow plot recorded.

### P1.5 · pca

File `scratch/phase1/pca.py`, tests `scratch/phase1/test_pca.py`.

Principal component analysis via the SVD of the centred data matrix.

Interface:

```python
class PCA:
    def __init__(self, n_components: int | float | None = None): ...
    def fit(self, X: np.ndarray) -> "PCA": ...
    def transform(self, X: np.ndarray) -> np.ndarray: ...          # (n, k)
    def inverse_transform(self, Z: np.ndarray) -> np.ndarray: ...  # (n, d)
    def fit_transform(self, X: np.ndarray) -> np.ndarray: ...
    components_: np.ndarray                # (k, d), rows orthonormal, by decreasing variance
    explained_variance_: np.ndarray        # (k,), n - 1 degrees of freedom
    explained_variance_ratio_: np.ndarray  # (k,)
    singular_values_: np.ndarray           # (k,)
    mean_: np.ndarray                      # (d,)
    n_components_: int
```

`n_components`: an int k; a float in (0, 1) meaning the smallest k whose cumulative explained variance
ratio exceeds it; `None` meaning min(n, d). `np.linalg.svd` is allowed; `np.linalg.eig`, `eigh` and
`np.cov` are banned in `pca.py` (use them in tests as a second oracle).

Oracle: `sklearn.decomposition.PCA(n_components=..., svd_solver="full")`. Compare `mean_`,
`explained_variance_`, `explained_variance_ratio_`, `singular_values_` (rtol 1e-10) and `n_components_`.
Components are defined only up to sign: compare after aligning each row's sign, or compare
`abs(components_ @ oracle.components_.T)` with the identity. Compare `transform` up to the same
per-column sign. Second oracle: eigenvalues of `np.cov(X, rowvar=False)` equal
`explained_variance_`.

Properties: `inverse_transform(transform(X))` equals `X` when k = d; reconstruction error is
non-increasing in k; transformed columns are uncorrelated (off-diagonal covariance below 1e-10).

Edge cases: n < d; a constant feature; k = 1; float `n_components` exactly at a cumulative ratio.

Measurement: on `sklearn.datasets.load_digits`, cumulative explained variance against k; record the
k for 90% and 95%, and save a 2-D scatter of the first two components coloured by digit.

Done when:
- [ ] Oracle and second-oracle comparisons pass on three datasets.
- [ ] Properties and edge cases pass.
- [ ] Digits measurement recorded.

### P1.6 · knn

File `scratch/phase1/knn.py`, tests `scratch/phase1/test_knn.py`.

k-nearest-neighbours classification with brute-force search.

Interface:

```python
class KNNClassifier:
    def __init__(self, n_neighbors: int = 5, weights: str = "uniform", p: float = 2): ...
    def fit(self, X: np.ndarray, y: np.ndarray) -> "KNNClassifier": ...
    def kneighbors(self, X: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """Returns (distances (m, k), indices (m, k)), nearest first."""
    def predict_proba(self, X: np.ndarray) -> np.ndarray: ...   # (m, K)
    def predict(self, X: np.ndarray) -> np.ndarray: ...
    classes_: np.ndarray
```

`weights` is `"uniform"` or `"distance"` (inverse distance); `p` is the Minkowski exponent (1 or 2 at
least). Distance computation is vectorised; for p = 2 it must handle 2 000 queries against 10 000
training points in under 2 seconds and in memory proportional to a chunk, not the full m × n × d
tensor. Querying in chunks is fine.

Oracle: `sklearn.neighbors.KNeighborsClassifier(n_neighbors=k, weights=..., algorithm="brute", p=...)`.
Compare `kneighbors` distances (rtol 1e-10) and indices, `predict_proba` and `predict`, on continuous
data. The oracle's docs warn that when the k-th and (k+1)-th neighbours are equidistant the result
depends on training order; build tests that avoid exact distance ties, plus one test that constructs a
tie on purpose and only checks that your output is one of the valid answers.

Edge cases: a query point identical to a training point with `weights="distance"` (no NaN or
division warning; match the oracle's behaviour); k larger than the training set raises `ValueError`;
k = 1 gives training accuracy 1.0 on data without duplicate points.

Measurement (curse of dimensionality): for d in {1, 2, 5, 10, 50, 100, 1000}, sample 1 000 uniform
points in the unit cube, and for 100 query points record the mean ratio of nearest to farthest
distance. Plot it and write what it implies for kNN.

Done when:
- [ ] Oracle comparisons pass for both weightings and p in {1, 2}.
- [ ] Speed and memory requirement pass.
- [ ] Curse-of-dimensionality plot recorded.

### P1.7 · metrics

File `scratch/phase1/metrics.py`, tests `scratch/phase1/test_metrics.py`.

Classification metrics, used for the phase 1 project.

Interface:

```python
def confusion_matrix(y_true: np.ndarray, y_pred: np.ndarray, labels: np.ndarray | None = None) -> np.ndarray:
    """(K, K), rows are true labels, columns predicted, in the order of labels (sorted by default)."""

def precision(y_true, y_pred, pos_label=1, average: str = "binary", zero_division: float = 0.0) -> float | np.ndarray: ...
def recall(y_true, y_pred, pos_label=1, average: str = "binary", zero_division: float = 0.0) -> float | np.ndarray: ...
def f1(y_true, y_pred, pos_label=1, average: str = "binary", zero_division: float = 0.0) -> float | np.ndarray: ...
# average in {"binary", "macro", "micro", "weighted", None}; None returns per-class (K,)

def roc_curve(y_true: np.ndarray, y_score: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """(fpr, tpr, thresholds) at every distinct score, starting at (0, 0)."""

def roc_auc(y_true: np.ndarray, y_score: np.ndarray) -> float: ...

def calibration_curve(y_true: np.ndarray, y_prob: np.ndarray, n_bins: int = 5,
                      strategy: str = "uniform") -> tuple[np.ndarray, np.ndarray]:
    """(prob_true, prob_pred) per non-empty bin; strategy in {"uniform", "quantile"}."""

def brier_score(y_true: np.ndarray, y_prob: np.ndarray) -> float: ...
```

Required behaviour:
- `roc_auc` handles tied scores (ties count as half) and must be O(n log n), not O(n²): 10⁶ samples in
  under 2 seconds.
- `roc_auc` with only one class present raises `ValueError`.
- Empty bins are dropped from `calibration_curve`, as in the oracle.

Oracle (`sklearn.metrics` unless noted):
- `confusion_matrix`, `precision_score`, `recall_score`, `f1_score` with matching `average`, `pos_label`
  and `zero_division`. The oracle's `zero_division` defaults to `"warn"`; pass a number in tests.
- `roc_auc_score(y_true, y_score)` (binary), rtol 1e-12.
- `roc_curve(y_true, y_score, drop_intermediate=False)` for the curve points.
- `sklearn.calibration.calibration_curve(y_true, y_prob, n_bins=..., strategy=...)`. Its current
  signature shows `n_bins` and `strategy` with a `"warn"` sentinel default, so always pass both
  explicitly. If you disagree only for probabilities lying exactly on a bin edge, find the oracle's
  edge convention and match it.
- `brier_score_loss`.

Edge cases: all predictions one class (zero division in precision); string labels with `pos_label`;
all scores equal (AUC 0.5); perfectly separated scores (AUC 1.0); reversed scores (AUC 0.0).

Measurement: take the P1.2 model on `load_breast_cancer`; record precision, recall and F1 at threshold
0.5, ROC-AUC, Brier score, and the calibration curve with 10 bins. Then report the threshold that
maximises F1 and how much it changes each number.

Done when:
- [ ] Every function matches the oracle on random binary and multiclass inputs, including ties.
- [ ] The AUC speed requirement passes.
- [ ] Measurement recorded.

---

## Phase 2 · deep learning core

Allowed in implementations: PyTorch tensor operations (`torch.*` functions and `Tensor` methods),
`torch.autograd` where an item allows it, `torch.nn.Module` and `torch.nn.Parameter` as containers,
your own phase 0 and phase 1 modules.

Banned inside implementations: everything in `torch.nn` except `Module` and `Parameter`
(so no `nn.Linear`, `nn.LayerNorm`, `nn.RMSNorm`, `nn.BatchNorm*`, `nn.Conv2d`, `nn.Dropout`,
`nn.init`); all of `torch.nn.functional` (`F.cross_entropy`, `F.conv2d`, `F.unfold`, `F.layer_norm`,
`F.dropout`, `F.softmax`, ...); all of `torch.optim` and `torch.optim.lr_scheduler`; `torch.softmax`,
`torch.log_softmax`, `torch.logsumexp`, `Tensor.unfold`. All of these are allowed in tests as oracles.

Data loading: `torchvision.datasets` (MNIST, CIFAR-10) and `sklearn.datasets` may be used to fetch
data, in the training script only.

Unless stated, tests run on CPU in float64, then once more in float32 on the GPU if one is available.

### P2.1 · linear

File `scratch/phase2/linear.py`, tests `scratch/phase2/test_linear.py`.

An affine layer with Xavier and He initialisation. References: Glorot and Bengio, *Understanding the
difficulty of training deep feedforward neural networks*, 2010; He et al., *Delving Deep into
Rectifiers*, 2015.

Interface:

```python
def xavier_uniform(fan_in: int, fan_out: int, gain: float = 1.0, *, generator=None, dtype=torch.float32) -> torch.Tensor: ...
def xavier_normal(fan_in: int, fan_out: int, gain: float = 1.0, *, generator=None, dtype=torch.float32) -> torch.Tensor: ...
def kaiming_uniform(fan_in: int, fan_out: int, nonlinearity: str = "relu", mode: str = "fan_in", *, generator=None, dtype=torch.float32) -> torch.Tensor: ...
def kaiming_normal(fan_in: int, fan_out: int, nonlinearity: str = "relu", mode: str = "fan_in", *, generator=None, dtype=torch.float32) -> torch.Tensor: ...
# each returns a (fan_out, fan_in) weight

class Linear(torch.nn.Module):
    def __init__(self, in_features: int, out_features: int, bias: bool = True,
                 init: str = "kaiming_normal", nonlinearity: str = "relu", *, generator=None, dtype=torch.float32): ...
    def forward(self, x: torch.Tensor) -> torch.Tensor: ...   # (*, in_features) -> (*, out_features)
    weight: torch.nn.Parameter   # (out_features, in_features), same layout as nn.Linear
    bias: torch.nn.Parameter | None   # (out_features,), initialised to zero
```

`nonlinearity` accepts at least `"linear"`, `"tanh"`, `"relu"`; gains follow the table in the
`torch.nn.init.calculate_gain` docs.

Oracle:
- Forward: `torch.nn.functional.linear(x, weight, bias)` with your parameters, float64, rtol 1e-12.
  Inputs with 1, 2 and 3 leading dimensions.
- Initialisation: the random streams differ from torch's, so compare distributions, not values.
  For a (1024, 1024) and a (256, 4096) weight, the sample standard deviation matches that of
  `torch.nn.init.xavier_uniform_(tensor, gain=1.0)`, `xavier_normal_`, `kaiming_uniform_(tensor,
  a=0, mode="fan_in", nonlinearity="relu")` and `kaiming_normal_` applied to a tensor of the same
  shape, within 2%. Uniform variants stay inside the same bounds as torch's;
  `scipy.stats.kstest` between your sample and torch's does not reject at 1%.
- Same `generator` seed gives identical weights.

Measurement: a 50-layer stack of `Linear` + activation, width 512, input N(0, 1), batch 1000. For each
pair (tanh, relu) × (N(0, 1) weights, Xavier, He), record the activation standard deviation at layers
1, 10, 25, 50, and the gradient norm of the first layer's weight after one backward pass (autograd is
fine here). Plot it and write which pairs fail and how.

Done when:
- [ ] Forward and initialisation tests pass.
- [ ] The 50-layer table and plot are recorded.

### P2.2 · mlp

File `scratch/phase2/mlp.py`, tests `scratch/phase2/test_mlp.py`.

A one-hidden-layer MLP for classification with a hand-written backward pass, checked against autograd,
and a general MLP built from P2.1 for later items.

Interface:

```python
def mlp_forward(x: torch.Tensor, params: dict[str, torch.Tensor], activation: str = "tanh"
                ) -> tuple[torch.Tensor, dict]:
    """x: (N, D). params: W1 (H, D), b1 (H,), W2 (C, H), b2 (C,).
    Returns (logits (N, C), cache for the backward pass). activation in {"tanh", "relu"}."""

def mlp_loss_and_grads(x: torch.Tensor, y: torch.Tensor, params: dict[str, torch.Tensor],
                       activation: str = "tanh") -> tuple[torch.Tensor, dict[str, torch.Tensor]]:
    """y: (N,) int64. Mean cross-entropy loss (0-d) and a gradient for every entry of params,
    same keys and shapes. Computed by hand: no autograd anywhere in this function."""

class MLP(torch.nn.Module):
    def __init__(self, sizes: list[int], activation: str = "relu", *, generator=None, dtype=torch.float32): ...
    def forward(self, x: torch.Tensor) -> torch.Tensor: ...   # logits
```

`mlp_loss_and_grads` must run with `torch.no_grad()` active and with parameters that have
`requires_grad=False`, to prove it uses no autograd. Write the cross-entropy with your own stable
log-softmax (a torch port of P0.5).

Oracle:
- `torch.autograd`: the same forward written with `requires_grad=True` leaves and
  `torch.nn.functional.cross_entropy`, float64. Loss and every gradient rtol 1e-10, atol 1e-12.
- Your P0.2 `check_grad` on a tiny instance (N=3, D=4, H=5, C=3) converted to NumPy.
- Shapes: N in {1, 7, 128}; C = 2 and C = 10.

Training: MNIST, `MLP([784, 128, 10])` or the one-hidden-layer functions, plain SGD written inline,
batch 64. Record test accuracy after 5 epochs (aim: at least 97%) and the loss curve.

Done when:
- [ ] Hand gradients match autograd for both activations and all shapes.
- [ ] `check_grad` passes.
- [ ] MNIST result recorded.

### P2.3 · sgd_momentum

File `scratch/phase2/sgd_momentum.py`, tests `scratch/phase2/test_sgd_momentum.py`.

Stochastic gradient descent with momentum, Nesterov momentum and L2 weight decay, matching PyTorch's
formulation (which its docs note differs from Sutskever et al., 2013).

Optimiser interface (shared by P2.3, P2.4, P2.5):

```python
class Optimizer:
    def __init__(self, params: Iterable[torch.Tensor], lr: float, **hyperparams): ...
    def step(self) -> None: ...        # updates params in place from their .grad
    def zero_grad(self) -> None: ...   # sets every .grad to None
    lr: float                          # may be changed between steps (P2.6 drives it)
    state: dict                        # per-parameter state, keyed by parameter

class SGD(Optimizer):
    def __init__(self, params, lr: float = 1e-3, momentum: float = 0.0, dampening: float = 0.0,
                 weight_decay: float = 0.0, nesterov: bool = False): ...
```

Required behaviour:
- `step` runs under `torch.no_grad()` and skips parameters whose `.grad` is `None`.
- Invalid values (`lr < 0`, `momentum < 0`, `nesterov=True` with `momentum == 0` or `dampening != 0`)
  raise `ValueError`, as in the oracle.
- Gradients come from autograd; only the update is yours.

Oracle: `torch.optim.SGD(params, lr, momentum, dampening, weight_decay, nesterov)`. The test makes two
identical copies of a small model's parameters (float64), feeds both the same loss for 100 steps, and
compares the parameters after every step (rtol 1e-7, atol 1e-9). Cover: plain SGD; momentum 0.9;
momentum with dampening 0.5; Nesterov; weight decay 1e-2; a parameter that has no gradient on some
steps; `lr` changed at step 50. If your first-step result differs from the oracle's, read the
oracle's documented first-step convention and match it.

Measurement: on the 2-D Rosenbrock function from (−1.5, 2), count steps to reach a loss below 1e-6
for plain SGD, momentum and Nesterov, each at its best `lr` from a small grid. Plot the trajectories.

Done when:
- [ ] Every configuration matches the oracle for 100 steps.
- [ ] Rosenbrock comparison recorded.

### P2.4 · adam

File `scratch/phase2/adam.py`, tests `scratch/phase2/test_adam.py`.

Adam (Kingma and Ba, *Adam: A Method for Stochastic Optimization*, 2015) with bias correction and
L2-style weight decay (decay added to the gradient, as in `torch.optim.Adam` with its default
`decoupled_weight_decay=False`). Also RMSProp as a warm-up, in the same file.

Interface:

```python
class RMSProp(Optimizer):
    def __init__(self, params, lr: float = 1e-2, alpha: float = 0.99, eps: float = 1e-8): ...

class Adam(Optimizer):
    def __init__(self, params, lr: float = 1e-3, betas: tuple[float, float] = (0.9, 0.999),
                 eps: float = 1e-8, weight_decay: float = 0.0): ...
```

Oracle: `torch.optim.Adam(params, lr=..., betas=..., eps=..., weight_decay=...)` and
`torch.optim.RMSprop(params, lr=..., alpha=..., eps=...)`. Same two-copy protocol as P2.3: 100 steps,
compare after every step, rtol 1e-7, atol 1e-9. Cover default betas, betas (0.5, 0.9), weight decay
0.1, `eps` 1e-3, and a parameter whose gradient is exactly zero for the first 10 steps.

Edge cases: the step counter is per parameter (a parameter that first receives a gradient at step 10
gets the bias correction of its own first step). Test this against the oracle.

Done when:
- [ ] Adam and RMSProp match the oracle in every configuration.
- [ ] The late-starting-parameter test passes.

### P2.5 · adamw

File `scratch/phase2/adamw.py`, tests `scratch/phase2/test_adamw.py`.

AdamW: Adam with decoupled weight decay (Loshchilov and Hutter, *Decoupled Weight Decay
Regularization*, ICLR 2019).

Interface:

```python
class AdamW(Optimizer):
    def __init__(self, params, lr: float = 1e-3, betas: tuple[float, float] = (0.9, 0.999),
                 eps: float = 1e-8, weight_decay: float = 1e-2): ...
```

Defaults match `torch.optim.AdamW(params, lr=0.001, betas=(0.9, 0.999), eps=1e-08,
weight_decay=0.01, amsgrad=False, ...)`.

Note: the paper and PyTorch differ in how the decay term is scaled with the learning rate. Match
PyTorch, and write the difference in your notes.

Oracle: `torch.optim.AdamW` with the same hyperparameters. Protocol: a 2-layer MLP from P2.2 in
float64, a fixed batch of random data, two identical copies of the parameters, 100 steps of the same
loss. After step 100, every parameter matches within rtol 1e-7, atol 1e-9 (also check every step).
Cover `weight_decay` in {0, 1e-2, 0.1}, `lr` in {1e-3, 1e-1}, and `lr` changed every step by your P2.6
schedule (set the oracle's `param_groups[0]["lr"]` to the same value before each step).

Property test: with `weight_decay > 0` and gradients forced to zero, parameters shrink geometrically;
with `weight_decay == 0`, AdamW and your P2.4 Adam give identical results.

Measurement: train the MNIST MLP from P2.2 with your Adam (L2, `weight_decay=1e-2`) and your AdamW
(`weight_decay=1e-2`), same `lr`, 5 epochs. Record test accuracy and the final weight norm of each.

Done when:
- [ ] Matches the oracle after 100 steps in every configuration, including a scheduled `lr`.
- [ ] Both property tests pass.
- [ ] Adam vs AdamW comparison recorded.

### P2.6 · lr_schedule

File `scratch/phase2/lr_schedule.py`, tests `scratch/phase2/test_lr_schedule.py`.

Linear warmup followed by cosine decay (cosine annealing as in Loshchilov and Hutter, *SGDR*, 2017,
without restarts).

Interface:

```python
def lr_at(step: int, *, max_lr: float, min_lr: float, warmup_steps: int, total_steps: int) -> float: ...

class WarmupCosine:
    def __init__(self, optimizer: Optimizer, *, max_lr: float, min_lr: float,
                 warmup_steps: int, total_steps: int): ...
    def step(self) -> None: ...   # advance one step and write the new lr into optimizer.lr
    last_lr: float
```

Required values (steps are 0-indexed):
- `lr_at(0) == 0` when `warmup_steps > 0`; the warmup is linear and reaches `max_lr` exactly at
  `step == warmup_steps`.
- From `warmup_steps` to `total_steps` the rate follows half a cosine period from `max_lr` down to
  `min_lr`: equal to `(max_lr + min_lr) / 2` at the midpoint and `min_lr` at `total_steps`.
- `min_lr` for every `step > total_steps`. Never negative, never above `max_lr`.
- `warmup_steps == 0` starts at `max_lr`. `warmup_steps > total_steps`, negative steps or
  `min_lr > max_lr` raise `ValueError`.

Oracle:
- The anchor values above, rtol 1e-12.
- For the decay part: `torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=total_steps -
  warmup_steps, eta_min=min_lr)` on a dummy torch optimiser whose `lr` is `max_lr`. After k calls to
  its `step()`, its `get_last_lr()[0]` equals your `lr_at(warmup_steps + k)` for every k in
  0..T_max, rtol 1e-9.
- The warmup part is linear: second differences are zero within 1e-15.

Measurement: plot the schedule for `max_lr=3e-4, min_lr=3e-5, warmup_steps=200, total_steps=5000`.
Then train the MNIST MLP with your AdamW at constant `lr` and with this schedule; record the two loss
curves.

Done when:
- [ ] Anchor, oracle and linearity tests pass.
- [ ] `WarmupCosine` drives your AdamW in the P2.5 oracle test.
- [ ] Plot and comparison recorded.

### P2.7 · layernorm

File `scratch/phase2/layernorm.py`, tests `scratch/phase2/test_layernorm.py`.

Layer normalisation (Ba, Kiros and Hinton, *Layer Normalization*, 2016) over the last dimension.
Forward only; the backward pass comes from autograd.

Interface:

```python
def layer_norm(x: torch.Tensor, weight: torch.Tensor | None, bias: torch.Tensor | None,
               eps: float = 1e-5) -> torch.Tensor:
    """x: (*, D); weight, bias: (D,). Returns (*, D)."""

class LayerNorm(torch.nn.Module):
    def __init__(self, D: int, eps: float = 1e-5, elementwise_affine: bool = True, *, dtype=torch.float32): ...
    def forward(self, x: torch.Tensor) -> torch.Tensor: ...
```

Behaviour: statistics over the last dimension only, using the population (biased) variance, as the
oracle does. Weight initialised to ones, bias to zeros.

Oracle: `torch.nn.functional.layer_norm(input, normalized_shape=(D,), weight, bias, eps=1e-05)`.
- Forward, float64: rtol 1e-10. Shapes (D,), (N, D), (B, T, D); D in {1, 7, 768}.
- Backward: gradients of a random scalar function of the output with respect to `x`, `weight` and
  `bias`, through your function and through the oracle, rtol 1e-9.
- Robustness: inputs with mean 1e4 and standard deviation 1e-2 in float32, compared with the float64
  oracle on the same values: rtol 1e-3. A constant row (zero variance) gives `bias`, not NaN.

Stretch: a hand-written backward (a `torch.autograd.Function` with your own `backward`), checked
against the oracle's gradients and with `torch.autograd.gradcheck`.

Done when:
- [ ] Forward, backward and robustness tests pass.
- [ ] Note in `notes/phase2.md` which axis BatchNorm and LayerNorm each normalise over, for a (B, T, D)
      tensor, in your own words.

### P2.8 · rmsnorm

File `scratch/phase2/rmsnorm.py`, tests `scratch/phase2/test_rmsnorm.py`.

RMS normalisation (Zhang and Sennrich, *Root Mean Square Layer Normalization*, 2019) over the last
dimension. Forward only; backward via autograd.

Interface:

```python
def rms_norm(x: torch.Tensor, weight: torch.Tensor | None, eps: float = 1e-6) -> torch.Tensor:
    """x: (*, D); weight: (D,). Returns (*, D)."""

class RMSNorm(torch.nn.Module):
    def __init__(self, D: int, eps: float = 1e-6, *, dtype=torch.float32): ...
    def forward(self, x: torch.Tensor) -> torch.Tensor: ...
```

Oracle: `torch.nn.functional.rms_norm(input, normalized_shape=(D,), weight, eps=...)`. Always pass
`eps` explicitly: the oracle's default `eps=None` means the machine epsilon of the computation type,
which will not match your default. Same forward, backward and shape coverage as P2.7.

Edge cases: an all-zero row gives zeros, not NaN; a row of 1e20 in float32 does not overflow (record
what you had to do, if anything).

Measurement: time forward plus backward of your LayerNorm and RMSNorm on (64, 1024, 4096) on the GPU
(or (16, 256, 1024) on CPU); record both and the ratio.

Done when:
- [ ] Forward, backward and edge-case tests pass.
- [ ] Timing recorded.

### P2.9 · dropout

File `scratch/phase2/dropout.py`, tests `scratch/phase2/test_dropout.py`.

Dropout (Srivastava et al., *Dropout: A Simple Way to Prevent Neural Networks from Overfitting*,
2014) with the train/eval behaviour of `torch.nn.Dropout`: in training, elements are zeroed with
probability p and the survivors are scaled so the expected value is unchanged; in evaluation it is the
identity.

Interface:

```python
def dropout(x: torch.Tensor, p: float = 0.5, training: bool = True, *, generator=None) -> torch.Tensor: ...

class Dropout(torch.nn.Module):
    def __init__(self, p: float = 0.5): ...
    def forward(self, x: torch.Tensor) -> torch.Tensor: ...   # uses self.training
```

Required behaviour:
- `p` outside [0, 1] raises `ValueError`.
- `p == 0` or `training=False`: output equals input exactly.
- `p == 1` in training: all zeros, no NaN or inf.
- Same `generator` seed gives the same mask.
- The input is not modified.

Oracle: `torch.nn.functional.dropout(input, p, training)` cannot be matched element by element (its
random stream differs), so test statistically on 10⁶ elements for p in {0.1, 0.5, 0.9}:
- Fraction of zeros within 4 standard errors of p.
- Mean of the output within 4 standard errors of the input mean (input all ones).
- Non-zero outputs all equal the value the oracle produces for surviving elements (run the oracle on
  ones and read it off).
- Gradient: through autograd, the gradient of `sum(dropout(x))` with respect to `x` is zero exactly
  where the output is zero, and the same constant elsewhere.
- `model.train()` and `model.eval()` on an `MLP` containing your `Dropout` switch behaviour.

Measurement: the MNIST MLP from P2.2 widened to `[784, 1024, 1024, 10]`, trained on 5 000 examples
only, with p in {0, 0.2, 0.5}. Record the train and test accuracy for each after 30 epochs.

Done when:
- [ ] All statistical and behavioural tests pass.
- [ ] Overfitting comparison recorded.

### P2.10 · conv2d

File `scratch/phase2/conv2d.py`, tests `scratch/phase2/test_conv2d.py`.

2-D convolution (cross-correlation, as in PyTorch), first with explicit loops, then with im2col and a
single matrix multiply.

Interface:

```python
def conv2d_naive(x: torch.Tensor, weight: torch.Tensor, bias: torch.Tensor | None = None,
                 stride: int | tuple[int, int] = 1, padding: int | tuple[int, int] = 0) -> torch.Tensor:
    """x: (N, C_in, H, W); weight: (C_out, C_in, kH, kW); bias: (C_out,).
    Returns (N, C_out, H_out, W_out). Python loops over output positions are allowed here."""

def im2col(x: torch.Tensor, kernel_size: int | tuple[int, int], stride=1, padding=0) -> torch.Tensor:
    """Returns (N, C_in * kH * kW, L), L = H_out * W_out, in the same layout as F.unfold."""

def conv2d_im2col(x, weight, bias=None, stride=1, padding=0) -> torch.Tensor:
    """Same contract as conv2d_naive. No Python loop over N, C or output positions."""

def maxpool2d(x: torch.Tensor, kernel_size: int, stride: int | None = None) -> torch.Tensor: ...

class Conv2d(torch.nn.Module):
    def __init__(self, in_channels, out_channels, kernel_size, stride=1, padding=0, bias=True,
                 *, generator=None, dtype=torch.float32): ...   # He init from P2.1
    def forward(self, x: torch.Tensor) -> torch.Tensor: ...
```

`groups` and `dilation` are not required (stretch: dilation). Mismatched channel counts, a kernel
larger than the padded input, or non-positive stride raise `ValueError`.

Oracle:
- `torch.nn.functional.conv2d(input, weight, bias=None, stride=1, padding=0, dilation=1, groups=1)`,
  float64, rtol 1e-10, for both implementations. Cover: 1×1, 3×3 and 5×5 kernels; non-square kernels
  (3×5); stride 1 and 2; padding 0, 1 and (2, 1); C_in = 1 and 3; C_out = 1 and 8; odd and even H, W;
  N = 1 and 4; bias and no bias.
- `im2col` against `torch.nn.functional.unfold(input, kernel_size, dilation=1, padding=0, stride=1)`,
  exactly (it only moves values).
- Gradients: autograd through `conv2d_im2col` vs autograd through `F.conv2d`, for `x`, `weight` and
  `bias`, rtol 1e-9.
- `maxpool2d` against `torch.nn.functional.max_pool2d(input, kernel_size, stride)`.

Timing: on (8, 16, 32, 32) input with 32 3×3 filters, padding 1, record the forward time of
`conv2d_naive`, `conv2d_im2col` and `F.conv2d` on CPU, and the im2col memory overhead in bytes.

Training: a small CNN on MNIST built from your `Conv2d`, `maxpool2d`, P2.1 `Linear`, your
cross-entropy and your AdamW (for example conv 1→16, pool, conv 16→32, pool, linear to 10). Record
test accuracy after 3 epochs (aim: at least 98.5%) and the time per epoch.

Done when:
- [ ] Both convolutions match the oracle across the whole coverage list, forward and backward.
- [ ] `im2col` matches `F.unfold` exactly; `maxpool2d` matches its oracle.
- [ ] Timing and CNN result recorded.

### P2.11 · batchnorm

File `scratch/phase2/batchnorm.py`, tests `scratch/phase2/test_batchnorm.py`.

Batch normalisation (Ioffe and Szegedy, *Batch Normalization*, 2015) with running statistics, for
(N, C) and (N, C, H, W) inputs. Forward only; backward via autograd (stretch: by hand, as in
Karpathy's "backprop ninja" lecture).

Interface:

```python
class BatchNorm(torch.nn.Module):
    def __init__(self, num_features: int, eps: float = 1e-5, momentum: float = 0.1,
                 affine: bool = True, *, dtype=torch.float32): ...
    def forward(self, x: torch.Tensor) -> torch.Tensor: ...   # (N, C) or (N, C, H, W)
    weight: torch.nn.Parameter        # (C,), ones
    bias: torch.nn.Parameter          # (C,), zeros
    running_mean: torch.Tensor        # (C,), registered buffer, zeros
    running_var: torch.Tensor         # (C,), registered buffer, ones
    num_batches_tracked: int
```

Required behaviour, matching `torch.nn.BatchNorm2d`:
- Training mode normalises with the batch statistics (population variance) per channel and updates
  the running statistics with the oracle's `momentum` convention, which is not optimiser momentum
  (read the note in the `BatchNorm2d` docs). The running variance uses the unbiased estimate, as the
  oracle's docs state.
- Evaluation mode uses the running statistics and does not change them.
- Running buffers are not tracked by autograd.
- Training with one value per channel (N = 1 for (N, C), or N·H·W = 1) raises `ValueError`.

Oracle: `torch.nn.functional.batch_norm(input, running_mean, running_var, weight=None, bias=None,
training=False, momentum=0.1, eps=1e-05)` with its own copies of the running buffers, and
`torch.nn.BatchNorm1d` / `BatchNorm2d` for an end-to-end check. Protocol: 10 training-mode forward
passes on different random batches, then 3 eval-mode passes. After each pass, compare the output and
both running buffers, float64, rtol 1e-10. Gradients with respect to input, weight and bias match the
oracle's, rtol 1e-9.

Measurement: insert BatchNorm into the 50-layer tanh stack from P2.1 with N(0, 1) weights and record
the activation standard deviation at layers 1, 10, 25, 50 again. Then train the MNIST MLP with and
without BatchNorm at `lr` 10 times the largest stable rate without it; record both.

Done when:
- [ ] Train and eval passes match the oracle for both input ranks, including running buffers.
- [ ] The N = 1 case raises.
- [ ] Both measurements recorded.

### P2.12 · overfit_one_batch

File `scratch/phase2/overfit_one_batch.py`, tests `scratch/phase2/test_overfit_one_batch.py`.

A debugging drill, not a layer. The script trains a model on a single fixed batch and reports whether
it overfits it; the test file turns the drill into checks you can run after any change.

Interface:

```python
def overfit_one_batch(model: torch.nn.Module, x: torch.Tensor, y: torch.Tensor, *,
                      optimizer_factory: Callable, steps: int = 500, target_loss: float = 1e-3,
                      log_every: int = 50) -> dict:
    """Returns {"initial_loss", "final_loss", "steps_to_target" (int or None),
    "loss_history", "grad_norm_history" (global gradient norm per step),
    "dead_fraction_history" (fraction of ReLU units that output zero for the whole batch, per step)}."""
```

Use only your own parts: P2.2 `MLP`, P2.5 `AdamW`, your cross-entropy. Batch: 32 MNIST images and
their labels, fixed.

Checks (tests):
- Initial loss is within 0.1 of log(C) for a freshly initialised classifier with C classes (C = 10).
  If it is not, the test fails with the observed value; find out why before continuing.
- The model reaches `target_loss` within `steps` and 100% accuracy on the batch.
- The global gradient norm is finite at every step.
- Bug injection: write one test per bug, each injecting exactly one of the list below, asserting
  which of the checks above fails (or, for shuffled labels, that the batch is still overfitted;
  explain why in notes). Bugs: labels shuffled relative to inputs; `zero_grad` never called; softmax over the batch dimension instead of the class
  dimension; learning rate 100 times too high; weights initialised to all zeros; inputs left as
  0–255 integers cast to float instead of scaled.

Measurement: for each injected bug, record the loss curve, the gradient-norm curve and the dead-unit
fraction, and one line saying which signal showed the bug first. This table is the reference you
come back to when a real training run misbehaves in phases 3 and 4.

Done when:
- [ ] A clean run passes all checks.
- [ ] Each of the six bugs has a test and a row in the table in `notes/phase2.md`.

---

## Zero to Hero milestones (reference only)

Karpathy, *Neural Networks: Zero to Hero*. These are not specs and have no tests here. Watch each
lecture, code along once, then close it and do the matching items above from a blank file. Record the
final loss you reach next to the one shown in the lecture.

| Lecture | Milestone | Matching items |
|---|---|---|
| Building micrograd | Scalar autograd engine and MLP | P0.6, P0.2 |
| makemore part 1: bigram | Counting bigram model and a one-layer neural equivalent; same loss from both | P0.4, P0.5 |
| makemore part 2: MLP | Bengio et al. 2003 character MLP; train/dev/test split; learning-rate search | P2.2, P2.6 |
| makemore part 3: activations, gradients, BatchNorm | Initialisation scale, saturation, BatchNorm | P2.1, P2.11 |
| makemore part 4: backprop ninja | Every gradient of the MLP by hand, including BatchNorm and cross-entropy | P2.2, P2.11 stretch |
| makemore part 5: WaveNet | Hierarchical model; `nn.Module`-style layers written yourself | P2.10 |
| Let's build GPT | Self-attention and a transformer trained on a small text | Phase 3 |
| Let's build the GPT tokenizer | Byte-level BPE training, encode, decode | Phase 3 |

When the last row is done, tick "Phase 2 · Zero to Hero + from-scratch layers and optimisers" in
`../PLAN.md` only if every P2 item above is also ticked.
