# Phase 0 · Python toolkit for DSA

Python 3.14. Read one section a day, then close the file and write the examples again from memory.

Sources for every cost below: the Python docs page "Time complexity of operations on built-in
types" (docs.python.org/3.14/builtins/time-complexity.html, which replaced the old wiki page
wiki.python.org/moin/TimeComplexity), and the library pages for `collections`, `heapq` and
`bisect`.

## 1. Big-O by hand

Big-O counts how the work grows as the input size `n` grows. Drop constants and keep the
biggest term: `3n + 2n² + 7` is O(n²).

### Single loop

The body runs `n` times. If the body is O(1), the loop is O(n).

```python
total = 0
for x in nums:        # n times
    total += x        # O(1)
# O(n)
```

Watch the body. A hidden O(n) inside makes the loop O(n²).

```python
for x in nums:            # n times
    if x in seen_list:    # O(n) each time
        ...
# O(n²)
```

### Nested loops

Multiply the counts. Two full loops over `n` give n · n = O(n²).

```python
for i in range(n):
    for j in range(n):
        ...
# O(n²)
```

A triangle (`j` starts at `i + 1`) still runs about n²/2 times, which is O(n²).

```python
for i in range(n):
    for j in range(i + 1, n):
        ...
# n-1 + n-2 + ... + 1 = n(n-1)/2  ->  O(n²)
```

Loops one after another add, they do not multiply: O(n) + O(m) = O(n + m).

### Halving loops

If the problem size halves every step, the number of steps is how many times you can halve
`n` before reaching 1. That is log₂ n.

```python
while n > 1:
    n //= 2
# O(log n)
```

n = 1,000,000 needs about 20 halvings. Binary search is this shape.

A loop that doubles (`i *= 2` until `i >= n`) is also O(log n).

### Recursion trees

Draw the calls as a tree. Total work = sum of the work in every node.
Two questions: how many levels, and how much work per level?

`fib(n)` calls `fib(n-1)` and `fib(n-2)`. Each call does O(1) work.

```text
                    fib(4)
                 /          \
            fib(3)           fib(2)
           /     \           /     \
       fib(2)   fib(1)   fib(1)   fib(0)
       /    \
   fib(1)  fib(0)
```

Depth is about `n`, each level up to twice as wide as the one above: about 2ⁿ nodes, so
O(2ⁿ). Notice `fib(2)` is computed twice. Caching each answer leaves n distinct calls: O(n).

Merge sort splits in half and does O(n) merging per level:

```text
level 0:            [ n ]                  work n
level 1:       [n/2]     [n/2]             work n
level 2:   [n/4] [n/4] [n/4] [n/4]         work n
...                                         log n levels
```

log n levels × n per level = O(n log n).

Rules of thumb:

| Recursion | Cost |
|---|---|
| One call on n-1, O(1) work | O(n) |
| One call on n/2, O(1) work | O(log n) |
| Two calls on n/2, O(n) work | O(n log n) |
| Two calls on n-1, O(1) work | O(2ⁿ) |

Recursion also uses space: one stack frame per level of depth. Depth n means O(n) extra space.

### Amortized cost

`list.append` is O(1) amortized. The list keeps spare capacity. When it fills up, Python
allocates a bigger block and copies everything (O(n) for that one append). Because capacity
grows by a fixed factor each time, the copies happen rarely.

```text
capacity:   1   2   4   8   16 ...
copy cost:  1   2   4   8   16 ...
```

After n appends, the copies cost 1 + 2 + 4 + ... + n < 2n in total. Spread over n appends,
that is O(1) each. Amortized means "averaged over a sequence of operations", not "every
single call is fast". (CPython's real growth factor is smaller than 2, but any fixed factor
gives the same result.)

## 2. Cost tables

`n` is the size of the container. "Amortized" marks operations that are occasionally O(n)
because of a resize.

### list

| Operation | Cost | Note |
|---|---|---|
| `a[i]`, `a[i] = x` | O(1) | |
| `len(a)` | O(1) | the length is stored |
| `a.append(x)` | O(1) | amortized |
| `a.pop()` | O(1) | from the end |
| `a.pop(k)` | O(n - k) | `a.pop(0)` is O(n) |
| `a.insert(k, x)` | O(n - k) | `a.insert(0, x)` is O(n) |
| `del a[k]` | O(n - k) | |
| `x in a`, `a.index(x)` | O(n) | linear scan |
| `a[i:j]` | O(j - i) | builds a new list |
| `a.copy()`, `a[:]` | O(n) | |
| `a.extend(t)` | O(len(t)) | amortized |
| `a + b` | O(len(a) + len(b)) | new list |
| `a.sort()`, `sorted(a)` | O(n log n) | O(n) comparisons if already sorted |
| `min(a)`, `max(a)`, `sum(a)` | O(n) | |
| `a.reverse()` | O(n) | |

### dict

| Operation | Average | Worst |
|---|---|---|
| `k in d` | O(1) | O(n) |
| `d[k]`, `d.get(k)` | O(1) | O(n) |
| `d[k] = v` | O(1) amortized | O(n) |
| `del d[k]`, `d.pop(k)` | O(1) | O(n) |
| iterate keys / values / items | O(n) | |
| `d.copy()` | O(n) | |
| `len(d)` | O(1) | |

The worst case happens when many keys hash to the same value. With ints and strings in
practice you can assume the average case. Keys must be hashable: `tuple` yes, `list` no.

### set

| Operation | Average | Worst |
|---|---|---|
| `x in s` | O(1) | O(n) |
| `s.add(x)` | O(1) amortized | O(n) |
| `s.remove(x)`, `s.discard(x)` | O(1) | O(n) |
| `s1 \| s2` | O(len(s1) + len(s2)) | |
| `s1 & s2` | O(min(len(s1), len(s2))) | |
| `s1 - s2` | O(len(s1)) | |
| `set(iterable)` | O(n) | |

### collections.deque

| Operation | Cost |
|---|---|
| `append`, `appendleft` | O(1) |
| `pop`, `popleft` | O(1) |
| `d[0]`, `d[-1]` | O(1) |
| `d[i]` in the middle | O(n) |
| `x in d` | O(n) |
| `rotate(k)` | O(k) |

Use a list for random access, a deque for adding and removing at both ends.

### heapq (on a plain list)

| Operation | Cost |
|---|---|
| `heappush(h, x)` | O(log n) |
| `heappop(h)` | O(log n) |
| `h[0]` (peek smallest) | O(1) |
| `heapify(a)` | O(n) |
| `heappushpop`, `heapreplace` | O(log n) |
| `nlargest(k, a)`, `nsmallest(k, a)` | O(n log k) |
| `x in h` | O(n) |

### bisect (on a sorted list)

| Operation | Cost |
|---|---|
| `bisect_left`, `bisect_right` | O(log n) |
| `insort` | O(n): the search is O(log n), the list insert is O(n) |

### str

Strings are immutable. Every "change" builds a new string.

| Operation | Cost |
|---|---|
| `s[i]`, `len(s)` | O(1) |
| `s[i:j]` | O(j - i), copies |
| `s + t` | O(len(s) + len(t)), new string |
| `sub in s`, `s.find(sub)` | O(n) on typical input |
| `"".join(parts)` | O(total length) |
| `s.split()`, `s.lower()`, `s[::-1]` | O(n) |

### The classic traps

- `a.pop(0)` and `a.insert(0, x)` on a list are O(n). Use `deque.popleft()` / `appendleft()`.
- `x in a` on a list is O(n). Inside a loop it becomes O(n²). Convert to a set first.
- `s += piece` in a loop builds a new string each time: O(n²) total in the worst case. Collect
  pieces in a list and call `"".join(parts)` once.
- Slicing copies. `a[1:]` in each recursive call turns an O(n) recursion into O(n²). Pass
  indices (`lo`, `hi`) instead.
- `sorted()` and `.sort()` are O(n log n), not O(n). Sorting inside a loop is expensive.
- `dict` and `set` are O(1) on average, not guaranteed. Say "average" in an interview.
- `len()` is O(1); `sum()`, `min()`, `max()`, `a.count(x)` are O(n).
- `heapq` builds a min-heap. `h[0]` is the smallest, `h[-1]` is not the largest.

## 3. The toolkit

### collections.deque

```python
from collections import deque

q = deque([1, 2])
q.append(3)          # [1, 2, 3]
q.appendleft(0)      # [0, 1, 2, 3]
q.popleft()          # 0
q.pop()              # 3
```

BFS queue: `append` to add, `popleft` to take.

### collections.defaultdict

A dict that builds a default value for a missing key.

```python
from collections import defaultdict

groups = defaultdict(list)
for word in ["eat", "tea", "tan"]:
    groups["".join(sorted(word))].append(word)
# {'aet': ['eat', 'tea'], 'ant': ['tan']}

count = defaultdict(int)
count["a"] += 1      # no KeyError
```

`groups.get(k)` does not create a default; only `groups[k]` does.

### collections.Counter

```python
from collections import Counter

c = Counter("abracadabra")
c["a"]               # 5
c["z"]               # 0, no KeyError
c.most_common(2)     # [('a', 5), ('b', 2)]
Counter("ab") == Counter("ba")   # True
```

`most_common` breaks ties in the order elements were first seen.

### heapq

Min-heap on a plain list.

```python
import heapq

h = []
heapq.heappush(h, 5)
heapq.heappush(h, 1)
heapq.heappush(h, 3)
heapq.heappop(h)          # 1
h[0]                      # 3, the smallest, not removed

a = [5, 1, 4, 2]
heapq.heapify(a)          # in place, O(n)

heapq.nlargest(2, [5, 1, 4, 2])    # [5, 4]
heapq.nsmallest(2, [5, 1, 4, 2])   # [1, 2]
```

Max-heap by negation (works in every Python version, and what most solutions use):

```python
h = []
for x in [5, 1, 4]:
    heapq.heappush(h, -x)
-heapq.heappop(h)         # 5
```

Python 3.14 also added `heapify_max`, `heappush_max` and `heappop_max`. Know negation anyway:
older judges and interviewers expect it.

Priority with tuples. Tuples compare element by element, so the first item is the priority:

```python
tasks = []
heapq.heappush(tasks, (2, "write"))
heapq.heappush(tasks, (1, "read"))
heapq.heappop(tasks)      # (1, 'read')
```

If two priorities can be equal and the second item cannot be compared (for example a custom
node object), add a counter as a tie-breaker: `(priority, count, item)`.

### bisect

Binary search on a sorted list.

```python
import bisect

a = [1, 2, 2, 2, 5]
bisect.bisect_left(a, 2)    # 1, first index where 2 could go (first >= 2)
bisect.bisect_right(a, 2)   # 4, index after the last 2 (first > 2)
bisect.bisect_left(a, 3)    # 4
bisect.insort(a, 3)         # a == [1, 2, 2, 2, 3, 5]
```

Count of `x` in a sorted list: `bisect_right(a, x) - bisect_left(a, x)`.
Since 3.10 these take `key=`.

### sorted with key and reverse

```python
words = ["bb", "a", "ccc"]
sorted(words, key=len)                  # ['a', 'bb', 'ccc']
sorted(words, key=len, reverse=True)    # ['ccc', 'bb', 'a']

pairs = [(1, "b"), (1, "a"), (0, "z")]
sorted(pairs, key=lambda p: (p[0], p[1]))   # [(0, 'z'), (1, 'a'), (1, 'b')]
sorted(pairs, key=lambda p: (-p[0], p[1]))  # first field descending, second ascending
```

`sorted` returns a new list. `a.sort()` sorts in place and returns `None`. Both are stable:
equal keys keep their original order.

### functools.cache

Memoization: remembers the result for each set of arguments. Arguments must be hashable.

```python
from functools import cache

@cache
def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)

fib(80)   # instant; without @cache it would not finish
```

`@cache` is `@lru_cache(maxsize=None)` (added in 3.9). Pass tuples, not lists, as arguments.

### itertools

```python
from itertools import accumulate, combinations, permutations, product, pairwise

list(accumulate([1, 2, 3, 4]))             # [1, 3, 6, 10]  running sums
list(accumulate([1, 2, 3], initial=0))     # [0, 1, 3, 6]   prefix sums with a leading 0
list(combinations([1, 2, 3], 2))           # [(1, 2), (1, 3), (2, 3)]
list(permutations([1, 2, 3], 2))           # [(1, 2), (1, 3), (2, 1), (2, 3), (3, 1), (3, 2)]
list(product([0, 1], repeat=2))            # [(0, 0), (0, 1), (1, 0), (1, 1)]
list(pairwise([1, 2, 4]))                  # [(1, 2), (2, 4)]
```

`pairwise` exists since 3.10, `initial=` since 3.8. Counts grow fast: combinations of n choose
k, permutations n!/(n-k)!, product mᵏ. Fine for checking a brute force, too slow for big n.

### math

```python
import math

best = math.inf              # larger than any number; -math.inf for "smallest"
math.gcd(12, 18)             # 6   (3.9+ accepts more than two arguments)
math.isqrt(17)               # 4   integer square root, exact for big ints
math.comb(5, 2)              # 10  n choose k
```

Prefer `math.isqrt(n)` over `int(n ** 0.5)`: the float version can be off by one for large n.

### sys.setrecursionlimit

CPython stops recursion at a depth of about 1000 by default and raises `RecursionError`.
A DFS on a path-shaped tree or graph with 10⁵ nodes goes 10⁵ deep.

```python
import sys

sys.getrecursionlimit()      # 1000 by default
sys.setrecursionlimit(10**6)
```

Raising the limit does not give Python more stack memory. A very high limit can crash the
interpreter instead of raising an error. When depth can reach n for large n, prefer an
iterative version with an explicit stack.

### Reading input fast

Online assessments often give input on stdin. `input()` is slow for 10⁵+ lines.

```python
import sys

input = sys.stdin.readline

n = int(input())
nums = list(map(int, input().split()))
name = input().strip()       # readline keeps the trailing newline
```

Or read everything at once:

```python
import sys

data = sys.stdin.read().split()
n = int(data[0])
nums = list(map(int, data[1:1 + n]))
```

For many output lines, build a list and print once: `print("\n".join(map(str, out)))`.

## 4. Self-test

Answer on paper first, then open.

1. What is the cost of `for x in a: if x in b: ...` when `a` and `b` are lists of size n?
   And when `b` is a set?

<details>
<summary>Answer</summary>

List: O(n²), because `x in b` is O(n) inside an O(n) loop. Set: O(n) on average.

</details>

2. What does this cost? `i = 1` then `while i < n: i *= 3`

<details>
<summary>Answer</summary>

O(log n). The value triples each step, so the loop runs log₃ n times, and the base of the
log does not matter in Big-O.

</details>

3. Why is `list.append` called O(1) amortized and not just O(1)?

<details>
<summary>Answer</summary>

Occasionally an append fills the capacity and triggers an O(n) copy into a bigger block.
Capacity grows by a constant factor, so total copy work over n appends is O(n), which is O(1)
per append on average over the sequence.

</details>

4. You need a queue for BFS. Why not `list.pop(0)`? What do you use instead?

<details>
<summary>Answer</summary>

`list.pop(0)` shifts every remaining element: O(n) per pop, O(n²) for the whole BFS.
Use `collections.deque` with `append` and `popleft`, both O(1).

</details>

5. Give the costs of `heappush`, `heappop`, `heapify` and peeking the minimum.

<details>
<summary>Answer</summary>

`heappush` O(log n), `heappop` O(log n), `heapify` O(n), peek `h[0]` O(1).

</details>

6. How do you get a max-heap with `heapq` without the 3.14 `_max` functions?

<details>
<summary>Answer</summary>

Push `-x` and negate again on pop: `-heapq.heappop(h)`. For tuples, negate the priority
field.

</details>

7. `a = [1, 3, 3, 3, 7]`. What are `bisect_left(a, 3)`, `bisect_right(a, 3)` and
   `bisect_left(a, 4)`?

<details>
<summary>Answer</summary>

1, 4, 4.

</details>

8. Why is `s += c` inside a loop over n characters a problem, and what is the fix?

<details>
<summary>Answer</summary>

Strings are immutable, so each `+=` can build a new string of the current length: up to
O(n²) in total. Append pieces to a list and call `"".join(parts)` once: O(n).

</details>

9. A recursive function calls itself twice on size n-1 and does O(1) work. What is the cost,
   and what changes with `@cache`?

<details>
<summary>Answer</summary>

O(2ⁿ): the recursion tree doubles at every level for about n levels. With `@cache` each
distinct argument is computed once: n distinct calls with O(1) work each, O(n) time and O(n)
space.

</details>

10. Your recursive DFS raises `RecursionError` on a 10⁵-node input. Name two fixes and the risk
    of the first one.

<details>
<summary>Answer</summary>

Raise the limit with `sys.setrecursionlimit`, or rewrite the DFS with an explicit stack.
The risk of raising the limit: the real C stack can overflow and crash the interpreter
without a clean error. The explicit stack is the safe fix.

</details>
