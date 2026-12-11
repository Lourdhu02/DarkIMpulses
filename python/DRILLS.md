# Drills · from a blank file, no docs

Forty drills, 5–10 minutes each. Two a day at the start of the hour.

How to do one:

1. New empty file in `drills/`. Timer on. No `help()`, no notes, no completions.
2. Write down the output you expect **before** you run anything.
3. Run it. Then open the hidden result and compare.
4. Wrong prediction or over 10 minutes: the drill failed. It comes back tomorrow, and the reason goes in `notes/gotchas.md`.

A drill is passed for good when you get it right twice, at least a week apart. Tick the box on the second pass.

## Phase 0 · Tooling

- [ ] **1.** Write `mean(xs)` that raises `ValueError` on an empty list, and a test file with two tests: one normal case, one for the error. Run `pytest -q`.
  <details><summary>result</summary>The last line reads <code>2 passed</code>, and the error test uses <code>pytest.raises(ValueError)</code>.</details>

- [ ] **2.** Write a script where the module calls `f()`, `f` calls `g()`, and `g` evaluates `1 / 0`. Before running, write the last line of the traceback and the order of the frames.
  <details><summary>result</summary>Frames are listed <code>&lt;module&gt;</code>, then <code>f</code>, then <code>g</code>; the last line is <code>ZeroDivisionError: division by zero</code>.</details>

- [ ] **3.** Write `total = 0`, then a loop over `range(5)` whose body is `breakpoint()` followed by `total += i`. Using only `c` and `p`, print `i` and `total` at the third stop. Leave with `q`.
  <details><summary>result</summary>At the third stop <code>p i, total</code> shows <code>(2, 1)</code>.</details>

- [ ] **4.** Without a browser, find the full signature of `str.split` and the default value of `maxsplit`.
  <details><summary>result</summary><code>help(str.split)</code> shows <code>split(self, /, sep=None, maxsplit=-1)</code>.</details>

## Phase 1 · Core language from memory

- [ ] **5.** Write `append_to(x, acc=[])` that appends and returns `acc`. Call it with 1, then with 2, and predict the second result. Then fix it and repeat.
  <details><summary>result</summary>Buggy: the second call returns <code>[1, 2]</code>. Fixed with <code>acc=None</code>: it returns <code>[2]</code>.</details>

- [ ] **6.** From `s = "abcdefgh"`, using slices only, print: the reverse, every second character, the last three, and everything but the first and last.
  <details><summary>result</summary><code>hgfedcba aceg fgh bcdefg</code></details>

- [ ] **7.** With one comprehension, build a dict of word to length for the words longer than 3 letters in `"the quick brown fox jumps"`.
  <details><summary>result</summary><code>{'quick': 5, 'brown': 5, 'jumps': 5}</code></details>

- [ ] **8.** Unpack `range(6)` into `first`, `mid` and `last` in one statement and print them. Then merge `{"a": 1, "b": 2}` and `{"b": 3, "c": 4}` so the right side wins.
  <details><summary>result</summary><code>0 [1, 2, 3, 4] 5</code> and <code>{'a': 1, 'b': 3, 'c': 4}</code></details>

- [ ] **9.** With f-strings only, print: `3.14159` right-aligned in width 10 with 2 decimals, `1234567` with thousands separators, `0.256` as a percentage with 1 decimal, and `255` as hex with the `0x` prefix zero-padded to width 6.
  <details><summary>result</summary><code>'      3.14'</code>, <code>1,234,567</code>, <code>25.6%</code>, <code>0x00ff</code></details>

- [ ] **10.** Write `parse_int(s)` that converts with `int` and, on failure, raises your own `ParseError` chained from the original error. Catch it and print the type name of its `__cause__`.
  <details><summary>result</summary><code>ValueError</code>, and the traceback (if left uncaught) says "The above exception was the direct cause of the following exception".</details>

- [ ] **11.** Write a class-based context manager `Tag(name)` that prints `<name>` on entry and `</name>` on exit. Nest `Tag("a")` around `Tag("b")` around `print("hi")`. Then raise inside the inner block and check that both closing tags still print.
  <details><summary>result</summary>Four tag lines around <code>hi</code>: <code>&lt;a&gt; &lt;b&gt; hi &lt;/b&gt; &lt;/a&gt;</code>; with the exception both closing tags print before the traceback.</details>

- [ ] **12.** With `pathlib` and `tempfile`, write three lines to `notes.txt` in a temporary directory, read them back, and print the line count, the suffix and the stem.
  <details><summary>result</summary><code>3 .txt notes</code></details>

## Phase 2 · Functions and objects in depth

- [ ] **13.** Write `make_counter()` that returns a function which returns 1, 2, 3… on successive calls, with no global and no class. Make two counters `a` and `b` and print `a()`, `a()`, `b()`.
  <details><summary>result</summary><code>1 2 1</code>, using <code>nonlocal</code>.</details>

- [ ] **14.** Build `fs = [lambda: i for i in range(3)]` and predict `[f() for f in fs]`. Then change one thing so it gives 0, 1, 2.
  <details><summary>result</summary><code>[2, 2, 2]</code>; with <code>lambda i=i: i</code> it is <code>[0, 1, 2]</code>.</details>

- [ ] **15.** Write a decorator `count_calls` that keeps the number of calls in a `calls` attribute on the wrapper and preserves the function's name. Decorate `greet`, call it 3 times, print `greet.calls` and `greet.__name__`.
  <details><summary>result</summary><code>3 greet</code>, with <code>functools.wraps</code>.</details>

- [ ] **16.** Write an infinite generator `fib()` and print its first 10 values without writing a loop counter.
  <details><summary>result</summary><code>[0, 1, 1, 2, 3, 5, 8, 13, 21, 34]</code> via <code>itertools.islice</code>.</details>

- [ ] **17.** Write `Vec(x, y)` with `__repr__`, `__eq__`, `__add__` and `__abs__`. Print `Vec(1, 2) + Vec(3, 4)`, `abs(Vec(3, 4))` and `Vec(1, 2) == Vec(1, 2)`.
  <details><summary>result</summary><code>Vec(4, 6) 5.0 True</code></details>

- [ ] **18.** Write a dataclass `Card(rank: int, suit: str)` that can be sorted. Sort `Card(3, "s")`, `Card(1, "h")`, `Card(2, "d")` and print the ranks. Then try to add a field `tags: list = []` and read the error.
  <details><summary>result</summary><code>[1, 2, 3]</code> with <code>order=True</code>; the list default raises <code>ValueError</code> and wants <code>field(default_factory=list)</code>.</details>

- [ ] **19.** Write `Temperature` with a `celsius` property that rejects values below -273.15 with `ValueError`, and a read-only `fahrenheit` property. Print `Temperature(100).fahrenheit`, then try to assign to it.
  <details><summary>result</summary><code>212.0</code>, then <code>AttributeError</code> (the property has no setter).</details>

- [ ] **20.** Write an abstract base class `Shape` with an abstract `area`, and a `Square` subclass. Try `Shape()`, then print `Square(2).area()`.
  <details><summary>result</summary><code>TypeError: Can't instantiate abstract class Shape…</code>, then <code>4</code>.</details>

## Phase 3 · Standard library fluency

- [ ] **21.** Print the two most common letters of `"mississippi"` with their counts.
  <details><summary>result</summary><code>[('i', 4), ('s', 4)]</code> from <code>Counter(...).most_common(2)</code>.</details>

- [ ] **22.** Group `["apple", "avocado", "banana", "blueberry", "cherry"]` by first letter into a dict of lists, with no `if key in` test.
  <details><summary>result</summary><code>{'a': ['apple', 'avocado'], 'b': ['banana', 'blueberry'], 'c': ['cherry']}</code> via <code>defaultdict(list)</code>.</details>

- [ ] **23.** Run-length encode `"aaabbbcca"` into a list of `(char, count)` pairs with `itertools`.
  <details><summary>result</summary><code>[('a', 3), ('b', 3), ('c', 2), ('a', 1)]</code> via <code>groupby</code>.</details>

- [ ] **24.** With one regular expression, extract every date in `"due 2026-12-11, done 2027-01-05"` as a tuple of three ints.
  <details><summary>result</summary><code>[(2026, 12, 11), (2027, 1, 5)]</code></details>

- [ ] **25.** Print the number of days from 10 December 2026 to 1 March 2027, and the weekday name of the second date.
  <details><summary>result</summary><code>81 Monday</code></details>

- [ ] **26.** Serialise `{"when": datetime(2026, 12, 10, 9, 30)}` to JSON without converting the value by hand first.
  <details><summary>result</summary><code>{"when": "2026-12-10T09:30:00"}</code> using <code>default=</code>.</details>

- [ ] **27.** Write an `argparse` parser with a positional `name` and an integer option `--times` that defaults to 1. Print `parse_args(["bob", "--times", "2"])`.
  <details><summary>result</summary><code>Namespace(name='bob', times=2)</code></details>

- [ ] **28.** From Python, run a second Python process that prints `6 * 7`. Capture its output as text and print the output's `repr` and the return code.
  <details><summary>result</summary><code>'42\n' 0</code> with <code>subprocess.run([sys.executable, "-c", ...], capture_output=True, text=True)</code>.</details>

## Phase 4 · Typing and quality

- [ ] **29.** Write a generic `first` that returns the first item of a list, using the `def first[T]` syntax. Add the line `n = first([1, 2]) + "a"` and run mypy. Predict the number of errors and the line.
  <details><summary>result</summary>One error on that line: <code>Unsupported operand types for + ("int" and "str")</code>.</details>

- [ ] **30.** Write a runtime-checkable `Protocol` called `Quacks` with a `quack` method, and a `Duck` class that does **not** inherit from it. Print `isinstance(Duck(), Quacks)` and `isinstance(3, Quacks)`.
  <details><summary>result</summary><code>True False</code></details>

- [ ] **31.** Write `is_palindrome(s)` that ignores case and spaces, and one parametrized test with 5 rows, including the empty string. Run `pytest -q`.
  <details><summary>result</summary><code>5 passed</code>: one test function, five test cases.</details>

- [ ] **32.** Write a fixture that prints `setup`, yields a list, then prints `teardown`. Use it in two tests and run `pytest -s -q`. Predict how many times each word prints. Then change the scope to `module` and predict again.
  <details><summary>result</summary>Function scope: each word prints twice. Module scope: each prints once.</details>

## Phase 5 · Concurrency and performance

- [ ] **33.** Start 4 threads that each `time.sleep(0.2)`, join them, and print the total elapsed time measured with `perf_counter`.
  <details><summary>result</summary>About <code>0.2</code> seconds, not 0.8: sleeping releases the GIL.</details>

- [ ] **34.** Have 4 threads each add 1 to a shared counter 100,000 times, protected by a lock. Print the counter.
  <details><summary>result</summary><code>400000</code>, every run.</details>

- [ ] **35.** With `ThreadPoolExecutor`, square the numbers 0–4 where each task sleeps a random few milliseconds. Print the list of results.
  <details><summary>result</summary><code>[0, 1, 4, 9, 16]</code>: <code>map</code> keeps input order whatever the finish order.</details>

- [ ] **36.** Write a coroutine `work(n)` that awaits `asyncio.sleep(0.1)` and returns `n * 2`. Run three of them at once and print the results and the elapsed time.
  <details><summary>result</summary><code>[2, 4, 6]</code> in about 0.1 seconds with <code>asyncio.gather</code>.</details>

- [ ] **37.** With `python -m timeit` and a `-s` setup, compare `999 in xs` when `xs` is a list of 1,000 ints and when it is a set. Predict the rough ratio first.
  <details><summary>result</summary>The set lookup is more than 100 times faster: microseconds against tens of nanoseconds.</details>

## Phase 6 · Packaging and projects

- [ ] **38.** In an empty directory run `uv init demo`. Before listing the directory, write down every file you expect.
  <details><summary>result</summary><code>.gitignore</code>, <code>.python-version</code>, <code>README.md</code>, <code>pyproject.toml</code>, <code>src/demo/__init__.py</code>, plus the <code>.git</code> folder.</details>

- [ ] **39.** In that project, write a function `shout()` that prints a line in capitals, add a second entry under `[project.scripts]` from memory, and run it with `uv run shout`.
  <details><summary>result</summary>The entry is <code>shout = "demo:shout"</code>, and <code>uv run shout</code> prints the line.</details>

- [ ] **40.** Make `uv run python -m demo` work as well, giving the same output as the `demo` script.
  <details><summary>result</summary>A file <code>src/demo/__main__.py</code> that imports <code>main</code> from the package and calls it.</details>
