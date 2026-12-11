# Python · from working knowledge to fluency without help

Goal: write correct, idiomatic Python from a blank file, with no completions and no generated code,
and know the language and its standard library well enough that the docs are a reference, not a crutch.

Version: Python 3.14. Pace: 1 hour a day. Horizon: about 10 weeks.
Feeds: [DSA](../dsa/PLAN.md) · [AI](../ai/PLAN.md). Drills: [DRILLS.md](DRILLS.md). Builds: [build/SPECS.md](build/SPECS.md).

## The four rules

1. **Type every character.** No completions, no pasted snippets, no generated code. If you can't type it, you don't know it yet.
2. **Predict, then run.** Before you press enter, say what the output will be. A wrong prediction is the lesson: write it in `notes/gotchas.md`.
3. **Docs inside the terminal.** `help(x)`, `dir(x)` and `python -m pydoc name` first. Searching the web is the last resort and gets logged.
4. **Rebuild from a blank file.** Every build comes back after 3, 7, 14, 30 and 60 days, with no notes. If you fail, reset to 3.

```mermaid
flowchart LR
  A[Read the docs for one idea] --> B[Predict the output]
  B --> C[Type it and run it]
  C --> D[Drill it from a blank file]
  D --> E[Build something that needs it]
  E --> F[Quiz + rebuild schedule]
  F -->|failed| D
```

## Environment: no assistance

- Write in nvim ([nvim-guide.txt](nvim-guide.txt)); run with `python file.py`, `python -i file.py` and `pytest`.
- No completions and no autocomplete. `.vscode/settings.json` turns them off in this folder.
- Allowed: `help()`, `pydoc`, the REPL, tracebacks, docs.python.org. Not allowed: solutions, code generators, copying from old projects.
- When stuck for 15 minutes: read the traceback out loud, then `breakpoint()`, then the docs. Mark the work `assisted` if anything else was used.

## Folder layout

```text
python/
  PLAN.md
  DRILLS.md               40 blank-file drills
  rebuild.csv             builds due for a blank-file rebuild
  nvim-guide.txt
  build/
    SPECS.md              requirements for the 12 builds
    timer.py              your code, one file per build
    test_timer.py
  drills/                 throwaway files, one per drill attempt
  notes/
    gotchas.md            every wrong prediction, in your own words
  projects/
    textkit/              the phase 6 package
```

`myenv/` is the first hand-made venv. Phase 0 replaces it with a `.venv` that uv manages.

## The daily hour

| Minutes | Block | Rule |
|---|---|---|
| 0–10 | Drills | Two drills from [DRILLS.md](DRILLS.md), blank file, timer on. Check the hidden result only after running |
| 10–50 | The phase's work | Read with `help()`, predict, type, run. Or the current build from `build/SPECS.md` |
| 50–60 | Log | One line in `notes/gotchas.md`. Update `rebuild.csv` |

Twice a week, swap the middle block for a **blank-file rebuild** of whatever is due in `rebuild.csv`.

## Rebuilds and quizzes

```text
build ──► +3d ──► +7d ──► +14d ──► +30d ──► +60d ──► done
            │       │        │        │        │
            └───────┴── fail ┴────────┴────────┴──► back to +3d
```

A rebuild **passes** only if the tests you wrote the first time go green on code typed from a blank file,
with no notes, inside the build's time box.

`rebuild.csv` columns:

```text
id,name,phase,first_built,last_rebuild,next_rebuild,step,minutes
1,timer,1,2026-12-20,2026-12-20,2026-12-23,1,25
```

Each topic group below has a quiz bank in `quiz/banks/python/`. A topic counts as done only when its quiz
is passed at 80%. Passing the quiz before studying the topic is allowed: that is the test-out path.

---

## Phase 0 · Tooling (1 week)

| Topic | What to know from memory | Hours | Quiz |
|---|---|---|---|
| uv and venv | `uv python install 3.14`, `uv venv`, `uv init`, `uv add`, `uv add --dev`, `uv run`, `uv sync`; what a venv is (`pyvenv.cfg`, `Scripts\` or `bin/`), activating it, `python -m venv` as the fallback | 2 | 01 |
| pytest and ruff | Test discovery (`test_*.py`, `test_*` functions), plain `assert`, `-x`, `-k`, `-q`, `--lf`, `-s`, `--pdb`; `ruff check`, `ruff check --fix`, `ruff format` | 1.5 | 01 |
| Debugger | `breakpoint()`, `python -m pdb file.py`; commands `l` `ll` `n` `s` `r` `c` `p` `pp` `w` `u` `d` `b` `q`; post-mortem with `pytest --pdb`; `PYTHONBREAKPOINT=0`; `python -m pdb -p PID` attaches to a running process (new in 3.14) | 1.5 | 01 |
| REPL habits | `_` for the last result, `python -i file.py`, multiline editing, F1 help, F2 history, F3 paste mode (3.13+); syntax colour and `import` tab-completion (3.14) | 0.5 | 01 |
| Tracebacks | Read from the bottom: exception type and message, then the last frame, then upwards. Chained exceptions: "During handling of the above…" against "The above exception was the direct cause…". The `^^^^` markers | 1 | 01 |
| Docs without a browser | `help(str.split)`, `help("with")`, `dir(obj)`, `type(obj).__mro__`, `inspect.signature(f)`, `python -m pydoc -k word` | 0.5 | 01 |

**Build:** a `python/` project with `uv init`, pytest and ruff as dev dependencies, and one failing test you fix using only `breakpoint()`.

Exit test: from an empty directory, with no notes, you create a project, add pytest, write a failing test,
step into the failure with pdb, fix it and get a clean `ruff check`, in under 15 minutes.

## Phase 1 · Core language from memory (2 weeks)

| Topic group | Topics | Hours | Quiz |
|---|---|---|---|
| Data model, names and mutability | Everything is an object: identity, type, value. Names are references. `is` against `==`. Mutable against immutable, aliasing, shallow and deep copy, mutable default arguments, `+=` on lists and tuples, hashability, truthiness, LEGB scope, `global` and `nonlocal` | 5 | 02 |
| Slicing, comprehensions, unpacking, strings | `s[a:b:c]` and slice assignment; list, dict, set comprehensions and generator expressions; `*rest` and `**kw` unpacking; `zip`, `enumerate`, `sorted(key=)`; `str` methods, f-string format spec (`:>8.2f`, `!r`, `=`), `bytes` against `str` | 5 | 03 |
| Exceptions, context managers, files | `try/except/else/finally`, the exception hierarchy, `raise … from …`, custom exceptions, `ExceptionGroup` and `except*`; `with`, `__enter__`/`__exit__`, `contextlib.contextmanager`, `suppress`, `ExitStack`; `open` modes and encodings, `pathlib.Path` | 4 | 04 |

Version notes for 3.14: `except A, B:` without parentheses is legal when there is no `as` (PEP 758);
`return`, `break` or `continue` that leaves a `finally` block gives a `SyntaxWarning` (PEP 765);
`Path` has `copy()` and `move()`.

**Build:** spec 1 (timer context manager).

Exit test: 10 drills in a row from phase 1 with every prediction right, and the quizzes 02–04 passed.

## Phase 2 · Functions and objects in depth (2 weeks)

| Topic group | Topics | Hours | Quiz |
|---|---|---|---|
| Closures and decorators | First-class functions, closures and cell variables, late binding in loops, `nonlocal`; decorators with and without arguments, `functools.wraps`, stacking order, class decorators; positional-only `/` and keyword-only `*` parameters | 4 | 05 |
| Iterators and generators | The iterator protocol (`__iter__`, `__next__`, `StopIteration`), iterable against iterator, `yield`, `yield from`, `send`, `close`, generator expressions, laziness and single use | 3 | 06 |
| Dunder methods and dataclasses | `__repr__`, `__eq__` and `__hash__`, ordering and `total_ordering`, `__len__`, `__getitem__`, `__contains__`, `__bool__`, `__call__`, arithmetic and reflected operators, `__slots__`; `@dataclass` (`field`, `default_factory`, `frozen`, `order`, `slots`, `kw_only`, `__post_init__`) | 4 | 07 |
| Properties, descriptors, ABC and Protocol | `@property` with setters, `classmethod` and `staticmethod`, the MRO and `super()`, attribute lookup order, `__get__`/`__set__`/`__set_name__`, data against non-data descriptors; `abc.ABC` and `@abstractmethod`; `typing.Protocol` and structural typing | 3 | 08 |

**Build:** specs 2–6 (retry, lru_cache, lazy pipeline, record class, mini dataclass).

Exit test: you can write a decorator with arguments, a generator pipeline and a class with full
comparison support from a blank file in 20 minutes total, and the quizzes 05–08 are passed.

## Phase 3 · Standard library fluency (2 weeks)

| Topic group | Modules | Hours | Quiz |
|---|---|---|---|
| Containers and tools | `collections` (`Counter`, `defaultdict`, `deque`, `namedtuple`, `ChainMap`, `OrderedDict`), `itertools` (`chain`, `islice`, `groupby`, `accumulate`, `product`, `combinations`, `pairwise`, `batched`), `functools` (`partial`, `reduce`, `cache`, `lru_cache`, `singledispatch`, `cached_property`), `heapq`, `bisect` | 7 | 09 |
| Text, time, data and processes | `re` (`search`, `match`, `fullmatch`, `findall`, `finditer`, `sub`, groups, greedy against lazy, raw strings), `datetime` (aware against naive, `timedelta`, `strftime`/`strptime`, `fromisoformat`, `zoneinfo`), `json` (`dumps`/`loads`, `default=`, `object_hook`), `argparse`, `logging`, `subprocess.run` | 7 | 10 |

Version notes for 3.14: `heapq` has max-heap functions (`heapify_max`, `heappush_max`, `heappop_max`);
`functools.Placeholder` reserves a positional slot in `partial`; `python -m json` replaces `python -m json.tool`.

**Build:** specs 7–9 (JSON pretty-printer, `wc`/`grep` clone, logging setup).

Exit test: given a task in one sentence ("top 3 words in a file", "merge two sorted logs by timestamp"),
you name the right stdlib tool within 10 seconds and write it without `help()`. Quizzes 09–10 passed.

## Phase 4 · Typing and quality (1 week)

| Topic group | Topics | Hours | Quiz |
|---|---|---|---|
| Type hints and generics | Built-in generics (`list[int]`, `dict[str, int]`), `X \| None`, `Callable`, `Literal`, `TypedDict`, `Self`, `Protocol`; generics with `def f[T](…)`, `class Box[T]` and `type` aliases (3.12+), bounds; `mypy --strict` and pyright basics, `reveal_type`, narrowing with `isinstance` and `TypeIs` | 3 | 11 |
| pytest and hypothesis | Fixtures (`yield` teardown, `scope`, `conftest.py`, `tmp_path`, `monkeypatch`, `capsys`), `@pytest.mark.parametrize`, `pytest.raises`, `pytest.approx`; hypothesis `@given` with strategies, properties (round trip, invariant, oracle), shrinking | 4 | 12 |

Version note for 3.14: annotations are evaluated lazily (PEP 649), so a forward reference no longer needs
quotes; hints are metadata and are never enforced at run time.

**Build:** spec 10 (fixture exercise). Then add full type hints to builds 1–6 until `mypy --strict` is clean.

Exit test: you type-annotate one earlier build and write its parametrized tests and one property test
with no docs. Quizzes 11–12 passed.

## Phase 5 · Concurrency and performance (1.5 weeks)

| Topic | What to know | Hours | Quiz |
|---|---|---|---|
| GIL and free threading | In the default build one thread runs Python bytecode at a time, so threads help I/O-bound work and not CPU-bound work. The free-threaded build was experimental in 3.13 (PEP 703) and is officially supported in 3.14 (PEP 779), but it is still an optional, separate build (`python3.14t`, `uv python install 3.14t`) with roughly 5–10% single-thread cost. Check with `sys._is_gil_enabled()` | 1.5 | 13 |
| threading | `Thread`, `Lock`, `Event`, `queue.Queue`, race conditions on read-modify-write, `ThreadPoolExecutor`, `map` against `submit` + `as_completed` | 2 | 13 |
| multiprocessing | `ProcessPoolExecutor`, pickling of arguments, the `if __name__ == "__main__":` guard, start methods (`spawn` on Windows and macOS; `forkserver` is the Linux default from 3.14) | 1.5 | 13 |
| asyncio | `async def`, `await`, `asyncio.run`, `create_task`, `gather`, `TaskGroup`, `asyncio.timeout`, `Semaphore`, `Queue`, `to_thread`; never block the event loop | 3 | 13 |
| Measuring | `python -m timeit`, `time.perf_counter`, `python -m cProfile -s cumtime`, `pstats`; measure first, then change one thing | 1 | 13 |
| Vectorisation mindset | Replace Python loops over numbers with whole-array NumPy operations; broadcasting; why it is faster (one C loop, contiguous memory) | 1 | 13 |

**Build:** specs 11–12 (thread-pool map, asyncio rate-limited fetch simulator).

Exit test: for any task you say "threads, processes or asyncio" and why, and you profile one of your own
builds and make it measurably faster. Quiz 13 passed.

## Phase 6 · Packaging and projects (0.5 week)

| Topic | What to know | Hours | Quiz |
|---|---|---|---|
| pyproject.toml | `[project]` (name, version, `requires-python`, `dependencies`), `[project.scripts]`, `[dependency-groups]`, `[build-system]`, `[tool.ruff]`, `[tool.pytest.ini_options]` | 1 | 14 |
| src layout and imports | `src/pkg/__init__.py`, why src layout stops accidental imports from the working directory, absolute against relative imports, `__main__.py` and `python -m pkg`, `if __name__ == "__main__":` | 1 | 14 |
| uv project commands | `uv init` (src layout, `uv_build` backend, a script entry), `uv init --lib`, `uv add`, `uv remove`, `uv lock`, `uv sync`, `uv run`, `uv build`, `uv tool install`; `uv.lock` is committed, `.venv` is not | 1 | 14 |
| CLI entry points | `name = "pkg.module:function"`, what the installed launcher does, exit codes and `sys.exit(main())` | 1 | 14 |

**Capstone:** `projects/textkit`: package the `wc`/`grep` clone, the JSON pretty-printer and the logging setup as one
installable tool with subcommands, full type hints, tests, and a clean `ruff check` and `mypy --strict`.

Exit test: `uv build` makes a wheel, `uv tool install` puts `textkit` on your PATH, and it runs from any directory.

## Sources

| Source | Phase |
|---|---|
| docs.python.org: the tutorial, the language reference chapter "Data model", the library reference | all |
| `help()` and `python -m pydoc` | all |
| docs.python.org "What's New in Python 3.13" and "3.14" | 0, 1, 3, 4, 5 |
| docs.python.org how-tos: descriptors, logging, argparse, free threading | 2, 3, 5 |
| Luciano Ramalho, *Fluent Python*, 2nd edition | 1, 2 |
| docs.pytest.org, hypothesis.readthedocs.io, docs.astral.sh (uv and ruff) | 0, 4, 6 |

## Progress

- [ ] Phase 0 · project from an empty directory in 15 minutes · quiz 01
- [ ] Phase 1 · timer build · quizzes 02–04
- [ ] Phase 2 · builds 2–6 · quizzes 05–08
- [ ] Phase 3 · builds 7–9 · quizzes 09–10
- [ ] Phase 4 · build 10, typed builds 1–6 · quizzes 11–12
- [ ] Phase 5 · builds 11–12, one profiled speed-up · quiz 13
- [ ] Phase 6 · `textkit` installed as a tool · quiz 14
- [ ] All 40 drills passed twice
- [ ] All 12 builds past their +30 day rebuild
