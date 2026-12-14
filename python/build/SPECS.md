# Builds · requirements only

Twelve small builds. Each one is a spec: no solution, no outline. Write the tests first, then the code,
in one file plus one test file. When the done-when list is green, press Done on the build in the dashboard.

Rules for every build:

- Blank file, no completions, no generated code. `help()` and docs.python.org are allowed on the first build, not on rebuilds.
- Standard library only, unless the spec says otherwise.
- The **oracle** is the stdlib tool that already does the job. Your tests compare your output with the oracle's on the same input.
- Inject clocks and sleeps as parameters, so tests never really wait.

| # | Build | Phase | Time box (min) | Oracle |
|---|---|---|---|---|
| 1 | Timer context manager | 1 | 25 | `time.perf_counter` with a fake clock |
| 2 | Retry decorator with backoff | 2 | 35 | A hand-written call log |
| 3 | `lru_cache` | 2 | 40 | `functools.lru_cache` |
| 4 | Lazy pipeline | 2 | 30 | `itertools` and built-ins |
| 5 | Record class factory | 2 | 40 | `collections.namedtuple` |
| 6 | Mini dataclass decorator | 2 | 45 | `dataclasses.dataclass` |
| 7 | JSON pretty-printer | 3 | 45 | `json.dumps` |
| 8 | `wc` and `grep` clone | 3 | 45 | `str.splitlines`, `re`, the real tools |
| 9 | Logging setup | 3 | 30 | `logging` records captured in memory |
| 10 | Fixture exercise | 4 | 40 | pytest itself |
| 11 | Thread-pool map | 5 | 40 | `ThreadPoolExecutor.map` |
| 12 | Rate-limited fetch simulator | 5 | 45 | A fake clock and counters |

---

## 1 · Timer context manager

File: `timer.py`.

Interface:

```python
class Timer:
    def __init__(self, label: str = "", clock: Callable[[], float] = time.perf_counter, sink: Callable[[str], None] | None = None) -> None: ...
    elapsed: float | None

def timed(label: str = "", clock: Callable[[], float] = time.perf_counter) -> ContextManager[dict[str, float]]: ...
```

Behaviour:

- `with Timer("load") as t:` measures the block. After the block, `t.elapsed` is the duration in seconds.
- `elapsed` is `None` before the first use and while the block is still running.
- If `sink` is given, it is called exactly once on exit with one line that contains the label and the duration to 3 decimals.
- `timed` does the same job as a generator-based context manager and yields a dict that gets an `"elapsed"` key on exit.

Edge cases:

- An exception inside the block: the time is still recorded, the sink is still called, and the exception is **not** swallowed.
- The same `Timer` used twice: the second use overwrites `elapsed`.
- Nested timers with different labels do not interfere.

How to test: pass a fake clock that returns values from a list, so durations are exact. Use `pytest.raises` for the exception case.

Done when: both forms pass the same tests, and you can say in one sentence what `__exit__` must return for the exception to propagate.

## 2 · Retry decorator with backoff

File: `retry.py`.

Interface:

```python
def retry(
    times: int = 3,
    *,
    exceptions: type[BaseException] | tuple[type[BaseException], ...] = Exception,
    delay: float = 0.1,
    backoff: float = 2.0,
    max_delay: float | None = None,
    sleep: Callable[[float], None] = time.sleep,
    on_retry: Callable[[int, BaseException, float], None] | None = None,
) -> Callable[[Callable[P, R]], Callable[P, R]]: ...
```

Behaviour:

- `times` is the total number of attempts, including the first.
- After a failed attempt that will be retried, wait `delay`, then `delay * backoff`, then `delay * backoff ** 2`, capped at `max_delay` if given.
- Only exceptions listed in `exceptions` trigger a retry. Anything else propagates at once.
- When every attempt fails, the **last** exception propagates unchanged.
- `on_retry(attempt_number, exception, next_delay)` is called before each wait.
- The wrapped function keeps its `__name__`, `__doc__` and signature metadata.

Edge cases:

- `times=1`: no retry, no sleep.
- `times < 1`: `ValueError` when the decorator is created, not when the function is called.
- Success on the last allowed attempt returns the value and does not sleep afterwards.
- Positional and keyword arguments are passed through on every attempt.
- `KeyboardInterrupt` is never retried with the default `exceptions`.

How to test: a fake `sleep` that appends to a list; a function that fails a set number of times using a counter. Assert the exact list of delays.

Done when: the delay list for `times=4, delay=1, backoff=2, max_delay=3` matches what you computed on paper first.

## 3 · lru_cache

File: `lru.py`.

Interface:

```python
def lru_cache(maxsize: int | None = 128) -> Callable[[Callable[..., R]], Callable[..., R]]: ...
```

The decorated function also has `cache_info()` returning a named tuple `(hits, misses, maxsize, currsize)` and `cache_clear()`.

Behaviour:

- Results are cached by the call's arguments, positional and keyword.
- When the cache is full, the **least recently used** entry is evicted. A hit counts as a use.
- `maxsize=None`: no eviction. `maxsize=0`: nothing is stored, every call is a miss.
- Lookup, insert and eviction are all O(1).

Edge cases:

- Unhashable arguments raise `TypeError`, as the oracle does.
- A function that returns `None`: the `None` is cached and the second call is a hit.
- A function that raises: nothing is cached.
- `f(1, 2)` and `f(a=1, b=2)` may be separate entries, as in the oracle. Decide, then write the test that pins it.
- Recursive functions (Fibonacci) work and show the expected hit and miss counts.

How to test: run the same random sequence of calls through your decorator and through `functools.lru_cache` with the same `maxsize`; compare return values and `cache_info()` after every call. Count real calls with a counter inside the function.

Done when: 1,000 random calls with `maxsize` 1, 2, 8 and `None` give `cache_info()` identical to the oracle, and you can explain your eviction data structure without looking at it.

## 4 · Lazy pipeline

File: `pipeline.py`.

Interface:

```python
def read_lines(path: str | Path) -> Iterator[str]: ...
def grep(pattern: str, lines: Iterable[str]) -> Iterator[str]: ...
def take(n: int, items: Iterable[T]) -> Iterator[T]: ...
def batched(items: Iterable[T], size: int) -> Iterator[tuple[T, ...]]: ...
def window(items: Iterable[T], size: int) -> Iterator[tuple[T, ...]]: ...
def pipe(source: Iterable[Any], *stages: Callable[[Iterable[Any]], Iterable[Any]]) -> Iterator[Any]: ...
```

Behaviour:

- Every function is lazy: nothing is read or computed until a consumer asks for the next item.
- `read_lines` yields lines without their newline and closes the file when it is exhausted **or** when the generator is closed early.
- `grep` keeps lines where the regular expression is found anywhere in the line.
- `batched` yields tuples of `size` items; the last one may be shorter.
- `window` yields overlapping tuples of exactly `size` items.
- `pipe(source, f, g)` is `g(f(source))`, still lazy.

Edge cases:

- An infinite source (`itertools.count()`) with `take(5, …)` at the end must finish.
- `take(0, …)` consumes nothing from its input.
- `batched` and `window` with `size < 1`: `ValueError`, raised when the first item is requested (say why it cannot be earlier without extra work, or do the extra work).
- `window` on an input shorter than `size` yields nothing.
- Empty input everywhere.

How to test: a counting source that records how many items were pulled, to prove laziness. Oracles: `itertools.islice`, `itertools.batched`, `itertools.pairwise` for `size=2`.

Done when: a pipeline over a 1 GB file would use constant memory, and you can point at the line that makes that true.

## 5 · Record class factory

File: `record.py`.

Interface:

```python
def record(typename: str, fields: str | Sequence[str], *, defaults: Sequence[Any] = ()) -> type: ...
```

Behaviour of the returned class, for `Point = record("Point", "x y")`:

- `Point(1, 2)`, `Point(x=1, y=2)` and `Point(1, y=2)` all work; fields are attributes.
- Immutable: assigning or deleting a field raises `AttributeError`.
- `repr` is `Point(x=1, y=2)`.
- Equal when the type and all fields are equal; hashable; usable as a dict key.
- Iterable and unpackable (`x, y = p`), supports `len` and integer indexing.
- `p._replace(x=5)` returns a new object; `p._asdict()` returns a dict in field order.
- `Point._fields` is a tuple of the names.
- `defaults` apply to the rightmost fields.

Edge cases:

- Too few, too many, duplicate or unknown arguments: `TypeError` with a message that names the problem.
- Invalid field names (not identifiers, keywords, duplicates, leading underscore): `ValueError` at creation time.
- `fields` given as `"x, y"`, `"x y"` or `["x", "y"]`.
- Instances have no per-instance `__dict__`.
- A record is not equal to a plain tuple with the same values. This differs from the oracle on purpose: write the test that shows the difference.

How to test: build the same type with `collections.namedtuple` and compare `repr`, `_fields`, `_asdict()`, unpacking and error types across a table of inputs.

Done when: every dunder you wrote has a test that fails if you delete it.

## 6 · Mini dataclass decorator

File: `minidc.py`.

Interface:

```python
def dataclass(cls: type | None = None, *, eq: bool = True, order: bool = False, frozen: bool = False) -> Any: ...
def field(*, default: Any = MISSING, default_factory: Callable[[], Any] | Any = MISSING) -> Any: ...
```

Behaviour:

- Fields come from the class annotations, in definition order.
- Generates `__init__` (positional or keyword, with defaults), `__repr__` (`Name(a=1, b=2)`), and `__eq__` when `eq=True`.
- `order=True` adds `<`, `<=`, `>`, `>=`, comparing fields as a tuple.
- `frozen=True` makes assignment and deletion raise an error after `__init__`, and makes instances hashable.
- `default_factory` is called once per instance.
- Works both as `@dataclass` and as `@dataclass(order=True)`.
- If the class defines `__post_init__`, it is called at the end of `__init__`.

Edge cases:

- A field without a default after a field with one: `TypeError` when the class is decorated.
- A `list`, `dict` or `set` literal as a default: `ValueError` when the class is decorated, as in the oracle.
- Comparing with a different class: `==` is `False`, ordering raises `TypeError`.
- Inheritance: fields of a decorated base class come first.
- Annotations are read without being forced to evaluate forward references that do not exist yet (see `annotationlib` in 3.14, or read only the names).

How to test: define the same class under your decorator and under `dataclasses.dataclass`; compare `repr`, equality, ordering, and the exception types across a table of cases.

Done when: you can explain two ways to generate `__init__` (building source text against a generic function that loops over the fields) and why you chose yours.

## 7 · JSON pretty-printer

File: `pjson.py`.

Interface:

```python
def dumps(obj: Any, *, indent: int | None = None, sort_keys: bool = False, ensure_ascii: bool = True) -> str: ...
```

Behaviour:

- Supports `dict`, `list`, `tuple`, `str`, `int`, `float`, `bool`, `None`, nested to any depth.
- `indent=None`: one line, separators `", "` and `": "`. `indent=n`: one item per line, separator `","` at line ends, as the oracle prints.
- Strings are escaped: quote, backslash, the control characters, and non-ASCII as `\uXXXX` when `ensure_ascii=True`.
- `sort_keys=True` sorts keys at every level.

Edge cases:

- Empty `dict` and `list` print as `{}` and `[]` even with an indent.
- `bool` is checked before `int` (say why).
- `float("nan")` and infinities: match the oracle's default output.
- Dict keys that are `int`, `float`, `bool` or `None` become strings as in the oracle; any other key type is a `TypeError`.
- An unsupported value type is a `TypeError` that names the type.
- A circular reference raises `ValueError` and does not recurse forever.
- Characters outside the Basic Multilingual Plane with `ensure_ascii=True`.

How to test: for a table of objects and for each combination of options, assert `pjson.dumps(x, **opts) == json.dumps(x, **opts)`. Then add a hypothesis test with a recursive strategy in phase 4.

Done when: the outputs are byte-for-byte equal to `json.dumps` on your whole table, and `json.loads` of your output gives back the input.

## 8 · wc and grep clone

File: `textkit.py`, run as `python textkit.py wc …` and `python textkit.py grep …`.

Interface:

```text
textkit wc   [-l] [-w] [-c] [FILE ...]
textkit grep [-i] [-n] [-v] [-c] PATTERN [FILE ...]
```

```python
def main(argv: Sequence[str] | None = None) -> int: ...
```

Behaviour:

- Built with `argparse` subcommands. `main` returns the exit code and never calls `sys.exit` itself.
- `wc`: lines, words and bytes per file, in that order; the flags choose which columns; with several files, a `total` row.
- `grep`: prints matching lines; `-i` ignore case, `-n` prefix the line number, `-v` invert, `-c` print only the count. With several files, each line is prefixed with the file name.
- No `FILE`: read standard input.
- Exit codes: `wc` returns 0; `grep` returns 0 if any line matched and 1 if none did; 2 for a missing file or an invalid pattern.
- Error messages go to standard error, results to standard output.

Edge cases:

- A file with no trailing newline; an empty file; a file with only blank lines.
- A missing file among good ones: report it, keep going, exit code 2 at the end.
- A pattern that is not a valid regular expression.
- `-c` counts bytes, not characters: test with non-ASCII text.
- Files that are not valid UTF-8 must not crash `wc -c`.

How to test: call `main([...])` directly with `tmp_path` files and `capsys`; one `subprocess.run` smoke test of the real command line. Compare `wc` numbers with `len(data.splitlines())`, `len(data.split())` and `len(raw_bytes)`.

Done when: `python textkit.py --help` and both subcommand helps read well, and every exit code has a test.

## 9 · Logging setup

File: `logsetup.py`.

Interface:

```python
def setup_logging(level: str | int = "INFO", *, logfile: str | Path | None = None, json_format: bool = False, stream: TextIO | None = None) -> None: ...
```

Behaviour:

- Configures the **root** logger once: one stream handler (standard error by default), plus a rotating file handler when `logfile` is given.
- Text format: time, level, logger name, message. JSON format: one JSON object per line with the keys `time`, `level`, `logger`, `message`, and `exc` when there is exception information.
- Modules get their logger with `logging.getLogger(__name__)` and never configure handlers themselves.
- Calling `setup_logging` a second time replaces the handlers. It never adds duplicates.

Edge cases:

- An unknown level name: `ValueError`.
- `logger.exception(...)` inside an `except` block includes the traceback in both formats.
- A message with `%s` arguments is formatted lazily: prove with an object whose `__str__` counts its calls that a suppressed `DEBUG` message is never formatted.
- Non-ASCII messages are written to the file as UTF-8.
- A noisy library logger can be set to `WARNING` without touching the root level.

How to test: pass an `io.StringIO` as `stream`; parse JSON lines with `json.loads`; use the `caplog` fixture for levels; count `logging.getLogger().handlers` after two calls.

Done when: you can draw the path of one record on paper: logger → level check → parent loggers → handlers → formatter.

## 10 · Fixture exercise

Files: `inventory.py` and `test_inventory.py`, plus `conftest.py`. Plain pytest, no plugins.

The code under test:

```python
class Inventory:
    def __init__(self, path: Path) -> None: ...
    def add(self, name: str, qty: int = 1) -> None: ...
    def remove(self, name: str, qty: int = 1) -> None: ...
    def count(self, name: str) -> int: ...
    def save(self) -> None: ...
    @classmethod
    def load(cls, path: Path) -> "Inventory": ...
```

Behaviour: quantities are stored per name; `save` writes JSON to `path`; `load` reads it back; removing more than is
in stock raises `ValueError`; a name whose quantity reaches 0 disappears; `qty < 1` raises `ValueError`.

What the tests must contain:

- A fixture built on `tmp_path` that returns an empty `Inventory`.
- A second fixture that depends on the first and returns a stocked `Inventory`.
- A `yield` fixture whose teardown you can prove ran (and ran even when the test failed).
- One fixture with `scope="module"` and a test that shows it was created once.
- One `@pytest.mark.parametrize` table with at least 6 rows and `ids`.
- `pytest.raises(..., match=...)` for both error paths.
- `monkeypatch` used once (for example to make `save` fail) and `capsys` or `caplog` used once.
- A fixture moved into `conftest.py` and used without an import.

Edge cases to cover: a save and load round trip; loading a missing file; loading invalid JSON; removing the last unit; names that differ only by case.

How to test the tests: break `Inventory` in five small ways, one at a time (off-by-one, wrong exception, no save). Each break must turn at least one test red.

Done when: `pytest -q` is green, `pytest --setup-show` shows the fixture order you predicted, and all five deliberate bugs are caught.

## 11 · Thread-pool map

File: `pool.py`.

Interface:

```python
def pmap(fn: Callable[[T], R], items: Iterable[T], *, workers: int = 4, timeout: float | None = None) -> list[R]: ...

class Pool:
    def __init__(self, workers: int = 4) -> None: ...
    def submit(self, fn: Callable[..., R], /, *args: Any, **kwargs: Any) -> Future[R]: ...
    def shutdown(self, wait: bool = True) -> None: ...
    def __enter__(self) -> "Pool": ...
    def __exit__(self, *exc: object) -> None: ...
```

Build it with `threading.Thread` and `queue.Queue` only. `concurrent.futures.Future` may be used as the result holder; `ThreadPoolExecutor` may not.

Behaviour:

- `pmap` returns results in **input order**, whatever order the work finished in.
- At most `workers` calls run at the same time.
- If a call raises, `pmap` raises that exception after the pool has shut down cleanly. No thread is left running.
- `Pool` used as a context manager shuts down on exit and waits for queued work.

Edge cases:

- Empty input returns `[]` and starts no work.
- `workers < 1`: `ValueError`.
- More workers than items.
- `submit` after `shutdown`: `RuntimeError`.
- `timeout` exceeded: `TimeoutError`.
- A shared counter updated by the workers is correct only with a lock: write the test that shows the race without one (it may need many iterations) and the fix.

How to test: compare with `list(ThreadPoolExecutor(n).map(fn, items))`. Prove the concurrency limit with a function that records the maximum number of simultaneous calls under a lock. Prove the speed-up with `time.sleep(0.05)` tasks: 8 tasks on 4 workers take about 0.1 s, not 0.4 s.

Done when: the tests pass 20 times in a row, and you can say why this gives a speed-up for sleeping tasks and none for a pure-Python CPU loop on the default build.

## 12 · Rate-limited fetch simulator

File: `fetchsim.py`. No network: the "server" is a coroutine.

Interface:

```python
async def fake_fetch(url: str, *, latency: float = 0.05, fail: bool = False) -> str: ...

class RateLimiter:
    def __init__(self, rate: int, per: float = 1.0) -> None: ...
    async def acquire(self) -> None: ...

async def fetch_all(
    urls: Sequence[str],
    *,
    concurrency: int = 5,
    limiter: RateLimiter | None = None,
    retries: int = 2,
    timeout: float = 1.0,
    fetch: Callable[[str], Awaitable[str]] = fake_fetch,
) -> list[str | Exception]: ...
```

Behaviour:

- At most `concurrency` fetches are in flight at once.
- With a limiter, at most `rate` fetches **start** in any window of `per` seconds.
- Each fetch has its own timeout. A timeout or an error is retried up to `retries` more times.
- The result list is in the order of `urls`. A URL that failed every attempt has its last exception in its slot; the others are not affected.
- Cancelling `fetch_all` cancels every in-flight fetch and leaves no pending task.

Edge cases:

- Empty `urls`.
- `concurrency=1` behaves sequentially.
- Every fetch fails.
- A fetch slower than `timeout`.
- Duplicate URLs are fetched each time (no caching).
- A blocking call such as `time.sleep` inside `fetch` stalls everything: show it once, then explain it in `notes/gotchas.md`.

How to test: an injected `fetch` that records start and end times and the number in flight; assert the maximum in flight and the starts per window. Keep latencies at a few milliseconds so the suite runs in under 2 seconds. Check `asyncio.all_tasks()` at the end for leaks.

Done when: 50 URLs with `concurrency=5` and `latency=0.02` finish in about 0.2 s, the in-flight maximum is exactly 5, and the cancellation test passes.
