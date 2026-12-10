# Phase 1 specifications

What to build in phase 1, and how each piece must behave. This file says what to build, not
how. Work out the internals on paper.

## How to work

- One file per structure: `build/<snake_name>.py`. Tests go in `build/test_<snake_name>.py`.
- Run everything with `pytest build -q`. Run one file with `pytest build/test_stack.py -q`.
- Order for each item:
  1. Read its spec. On paper, write the cases and the complexity you expect.
  2. Write the tests from this spec: every method, every rule, every edge case listed.
  3. Run them and watch them fail.
  4. Write the implementation until they pass.
  5. Copy the complexity table into `notes/` in your own words, with one line on why each cost holds.
- Class and function names, method names and argument names must match the interface tables
  exactly, so the tests read the same as the spec.
- To check that an error is raised, use `with pytest.raises(IndexError):`.
- `len(x)` calls `__len__`, `x[i]` calls `__getitem__`, `x[i] = v` calls `__setitem__`,
  `del x[k]` calls `__delitem__`, `v in x` calls `__contains__`, and `for v in x` and `list(x)`
  call `__iter__`.
- A structure from an earlier week may be used inside a later one, for example your own
  `DynamicArray` inside `Stack`. Python's built-in version of the thing being built may not.
- Allowed everywhere unless a rule says otherwise: `int`, `str`, `tuple`, `bool`, `None`,
  `hash()`, `len()` on your own objects, `range`, and returning a plain Python `list` as a result
  (for example from a traversal).

## Progress

Week 1
- [ ] `DynamicArray` (`dynamic_array.py`)
- [ ] `SinglyLinkedList` (`singly_linked_list.py`)
- [ ] `DoublyLinkedList` (`doubly_linked_list.py`)

Week 2
- [ ] `Stack` (`stack.py`)
- [ ] `Queue` (`queue_ring.py`)
- [ ] `Deque` (`deque.py`)

Week 3
- [ ] `ChainingHashMap` (`chaining_hash_map.py`)
- [ ] `ProbingHashMap` (`probing_hash_map.py`)
- [ ] `HashSet` (`hash_set.py`)

Week 4
- [ ] `MinHeap` (`min_heap.py`)
- [ ] `PriorityQueue` (`priority_queue.py`)

Week 5
- [ ] `BST` (`bst.py`)
- [ ] `Trie` (`trie.py`)

Week 6
- [ ] `UnionFind` (`union_find.py`)
- [ ] `Graph` (`graph.py`)

Alongside
- [ ] Sorting: insertion, merge, quick (Lomuto and Hoare), counting (`sorting.py`)
- [ ] Binary search: exact, lower bound, last <= x, search on the answer (`binary_search.py`)

---

## Week 1

### Dynamic array

A list that grows by itself, built on top of fixed-size storage.

File: `build/dynamic_array.py`. Class: `DynamicArray`.

| Method | Returns | Behaviour |
|---|---|---|
| `__init__(self, capacity: int = 4)` | `None` | Empty array with room for `capacity` items |
| `__len__(self)` | `int` | Number of items stored |
| `capacity` (read-only property) | `int` | Number of slots in the current storage |
| `__getitem__(self, index: int)` | `object` | Item at `index` |
| `__setitem__(self, index: int, value: object)` | `None` | Replace the item at `index` |
| `append(self, value: object)` | `None` | Add `value` at the end |
| `insert(self, index: int, value: object)` | `None` | Put `value` at `index`, shifting later items right. `index == len` appends |
| `pop(self, index: int \| None = None)` | `object` | Remove and return the item at `index`, or the last item if `index` is `None` |
| `remove(self, value: object)` | `None` | Remove the first item equal to `value` |
| `index(self, value: object)` | `int` | Position of the first item equal to `value` |
| `__contains__(self, value: object)` | `bool` | Whether any item equals `value` |
| `__iter__(self)` | iterator | Items from first to last |
| `clear(self)` | `None` | Remove all items. Capacity is unchanged |

Rules
- Valid indices are `0` to `len - 1`. Negative indices are not supported. Any other index raises
  `IndexError`, except `insert`, which also accepts `len`.
- `pop` on an empty array raises `IndexError`.
- `remove` and `index` raise `ValueError` when the value is not present.
- `capacity < 1` in the constructor raises `ValueError`.
- Growth: when an item is added and the storage is full, capacity doubles. Capacity never shrinks.
- Storage: one Python list created as `[None] * capacity`, used only through indexing
  (`storage[i]` and `storage[i] = v`). Never call `append`, `insert`, `pop`, `extend`, `remove`,
  slicing or `+` on it. Growing means creating a new raw list of the new size.
- Do not use `array`, `collections` or any other container.

Target complexity

| Operation | Time | Space |
|---|---|---|
| `__getitem__`, `__setitem__`, `__len__` | O(1) | O(1) |
| `append` | O(1) amortized, O(n) worst | O(1) amortized |
| `pop()` (last) | O(1) | O(1) |
| `insert`, `pop(i)`, `remove` | O(n) | O(1) |
| `index`, `__contains__` | O(n) | O(1) |
| whole structure | | O(capacity) |

Edge cases your tests must cover
- New array: length 0, capacity as given, `pop` raises.
- Appending exactly `capacity` items does not grow; one more doubles capacity.
- Many appends (for example 1000) keep every item in order.
- `insert` at 0, in the middle and at `len`, including when full.
- `pop(0)`, `pop` of the middle, `pop()` of the last.
- Index `len`, index `-1` and index on an empty array all raise `IndexError`.
- `remove` of a value that appears twice removes only the first.
- `remove` and `index` of a missing value raise `ValueError`.
- `None` stored as a real value is counted and returned like any other.
- `clear` then reuse.

Example

```python
>>> a = DynamicArray(2)
>>> a.append(10); a.append(20)
>>> len(a), a.capacity
(2, 2)
>>> a.append(30)
>>> len(a), a.capacity
(3, 4)
>>> a.insert(0, 5)
>>> list(a)
[5, 10, 20, 30]
>>> a.pop(1)
10
>>> a[2] = 99
>>> list(a)
[5, 20, 99]
>>> a.index(99)
2
>>> a[3]
IndexError
>>> a.remove(7)
ValueError
```

Done when: all tests pass, and no list method other than indexing touches the storage.

### Singly linked list

A chain of nodes where each node knows only the next one.

File: `build/singly_linked_list.py`. Class: `SinglyLinkedList`.

| Method | Returns | Behaviour |
|---|---|---|
| `__init__(self, items: Iterable \| None = None)` | `None` | Empty list, or a list holding `items` in order |
| `__len__(self)` | `int` | Number of items |
| `push_front(self, value: object)` | `None` | Add at the front |
| `push_back(self, value: object)` | `None` | Add at the back |
| `pop_front(self)` | `object` | Remove and return the front item |
| `pop_back(self)` | `object` | Remove and return the back item |
| `peek_front(self)` | `object` | Front item, not removed |
| `peek_back(self)` | `object` | Back item, not removed |
| `get(self, index: int)` | `object` | Item at `index` |
| `insert(self, index: int, value: object)` | `None` | Put `value` at `index`. `index == len` adds at the back |
| `remove(self, value: object)` | `None` | Remove the first item equal to `value` |
| `__contains__(self, value: object)` | `bool` | Whether any item equals `value` |
| `reverse(self)` | `None` | Reverse the order of the items in place |
| `__iter__(self)` | iterator | Items from front to back |
| `to_list(self)` | `list` | A new Python list of the items, front to back |

Rules
- `pop_front`, `pop_back`, `peek_front`, `peek_back` on an empty list raise `IndexError`.
- `get` and `insert` with an index outside the valid range raise `IndexError`. Negative indices
  are not supported.
- `remove` of a missing value raises `ValueError`.
- `reverse` relinks the existing nodes. It does not create new nodes or copy items into another
  container.
- Each node holds a value and a reference to the next node only. No reference to the previous node.
- Do not use a Python `list`, `collections.deque` or any other container to hold the items.
  `to_list` and the constructor may read from or build a Python list for input and output only.

Target complexity

| Operation | Time | Space |
|---|---|---|
| `push_front`, `pop_front`, `peek_front`, `peek_back` | O(1) | O(1) |
| `push_back` | O(1) | O(1) |
| `pop_back` | O(n) | O(1) |
| `get`, `insert`, `remove`, `__contains__` | O(n) | O(1) |
| `reverse` | O(n) | O(1) |
| `__len__` | O(1) | O(1) |

Edge cases your tests must cover
- Empty list: every pop and peek raises, `reverse` does nothing, iteration yields nothing.
- One item: `pop_front` and `pop_back` both empty the list, and then `push_back` still works.
- After popping the last item, front and back are both gone (a later `push_back` then
  `peek_front` returns that item).
- `insert` at 0, in the middle and at `len`.
- `remove` of the first, the last, and the only item; `remove` of a missing value.
- `reverse` of 0, 1, 2 and many items; `push_back` after `reverse` adds at the new back.
- Duplicates: `remove` takes only the first.

Example

```python
>>> s = SinglyLinkedList([1, 2, 3])
>>> s.push_front(0); s.push_back(4)
>>> s.to_list()
[0, 1, 2, 3, 4]
>>> s.pop_back()
4
>>> s.insert(2, 9)
>>> s.to_list()
[0, 1, 9, 2, 3]
>>> s.reverse()
>>> s.to_list()
[3, 2, 9, 1, 0]
>>> s.get(1), len(s), 9 in s
(2, 5, True)
>>> SinglyLinkedList().pop_front()
IndexError
```

Done when: all tests pass, and `push_back` and `peek_back` are O(1) on a list of 100 000 items.

### Doubly linked list

A chain of nodes where each node knows both its neighbours.

File: `build/doubly_linked_list.py`. Class: `DoublyLinkedList`.

Same interface as `SinglyLinkedList`, plus:

| Method | Returns | Behaviour |
|---|---|---|
| `__reversed__(self)` | iterator | Items from back to front |
| `to_list_reversed(self)` | `list` | A new Python list of the items, back to front |

Rules
- All rules of `SinglyLinkedList` apply, with one change: each node holds a value, a reference
  to the next node and a reference to the previous node.
- After every operation, walking forwards and walking backwards must give the same items in
  opposite order.
- `get(index)` should walk from whichever end is closer.

Target complexity

| Operation | Time | Space |
|---|---|---|
| `push_front`, `push_back`, `pop_front`, `pop_back` | O(1) | O(1) |
| `peek_front`, `peek_back`, `__len__` | O(1) | O(1) |
| `get`, `insert` | O(min(i, n - i)) | O(1) |
| `remove`, `__contains__` | O(n) | O(1) |
| `reverse` | O(n) | O(1) |

Edge cases your tests must cover
- Everything listed for the singly linked list.
- After each kind of operation, `to_list_reversed()` equals `to_list()` reversed. Test this after
  `insert`, `remove`, `pop_front`, `pop_back` and `reverse`.
- `pop_back` repeatedly until empty, then `push_front` works.
- `remove` of the only item leaves both directions empty.

Example

```python
>>> d = DoublyLinkedList([1, 2, 3])
>>> d.pop_back()
3
>>> d.push_front(0)
>>> d.to_list(), d.to_list_reversed()
([0, 1, 2], [2, 1, 0])
>>> list(reversed(d))
[2, 1, 0]
>>> d.remove(1)
>>> d.to_list_reversed()
[2, 0]
```

Done when: all tests pass, including the forward-equals-reversed-backward check after every
kind of operation.

---

## Week 2

### Stack

Last in, first out.

File: `build/stack.py`. Class: `Stack`.

| Method | Returns | Behaviour |
|---|---|---|
| `__init__(self)` | `None` | Empty stack |
| `push(self, value: object)` | `None` | Put `value` on top |
| `pop(self)` | `object` | Remove and return the top item |
| `peek(self)` | `object` | Top item, not removed |
| `is_empty(self)` | `bool` | Whether the stack has no items |
| `__len__(self)` | `int` | Number of items |

Rules
- `pop` and `peek` on an empty stack raise `IndexError`.
- Build it on your own `DynamicArray` or `SinglyLinkedList`. No Python `list` methods, no
  `collections.deque`.

Target complexity

| Operation | Time | Space |
|---|---|---|
| `push` | O(1) amortized (O(1) if built on a linked list) | O(1) |
| `pop`, `peek`, `is_empty`, `__len__` | O(1) | O(1) |

Edge cases your tests must cover
- New stack: empty, `pop` and `peek` raise.
- Push then pop returns the same item; push 1, 2, 3 pops 3, 2, 1.
- Alternating push and pop.
- Pop until empty, then `pop` raises, then push works again.
- `None` pushed as a value.

Example

```python
>>> s = Stack()
>>> s.push(1); s.push(2); s.push(3)
>>> s.pop(), s.peek(), len(s)
(3, 2, 2)
>>> s.pop(); s.pop()
>>> s.is_empty()
True
>>> s.pop()
IndexError
```

Done when: all tests pass.

### Queue (ring buffer)

First in, first out, stored in a fixed-size circular buffer that grows when full.

File: `build/queue_ring.py` (not `queue.py`, which would shadow Python's own module). Class:
`Queue`.

| Method | Returns | Behaviour |
|---|---|---|
| `__init__(self, capacity: int = 4)` | `None` | Empty queue with room for `capacity` items |
| `enqueue(self, value: object)` | `None` | Add `value` at the back |
| `dequeue(self)` | `object` | Remove and return the front item |
| `peek(self)` | `object` | Front item, not removed |
| `is_empty(self)` | `bool` | Whether the queue has no items |
| `__len__(self)` | `int` | Number of items |
| `capacity` (read-only property) | `int` | Number of slots in the current storage |
| `__iter__(self)` | iterator | Items from front to back, without removing them |

Rules
- `dequeue` and `peek` on an empty queue raise `IndexError`.
- `capacity < 1` raises `ValueError`.
- Storage is one raw list created as `[None] * capacity`, used only through indexing, with the
  same restrictions as `DynamicArray`.
- The queue must reuse slots freed by `dequeue`: enqueuing after dequeuing must not grow
  capacity while `len < capacity`.
- When an item is enqueued and every slot is in use, capacity doubles and the order of items is
  kept.
- Items are not shifted on `dequeue`.

Target complexity

| Operation | Time | Space |
|---|---|---|
| `enqueue` | O(1) amortized, O(n) worst | O(1) amortized |
| `dequeue`, `peek`, `is_empty`, `__len__` | O(1) | O(1) |
| whole structure | | O(capacity) |

Edge cases your tests must cover
- New queue: empty, `dequeue` and `peek` raise.
- FIFO order for 1, 2 and many items.
- Wrap-around: with capacity 4, enqueue 4, dequeue 2, enqueue 2. Capacity is still 4 and order
  is correct.
- Growth while wrapped: from that state enqueue one more. Capacity becomes 8 and all 5 items
  come out in the right order.
- Dequeue to empty, then enqueue again.
- A long run of alternating enqueue and dequeue never grows capacity past its start value.

Example

```python
>>> q = Queue(4)
>>> for x in [1, 2, 3, 4]: q.enqueue(x)
>>> q.dequeue(), q.dequeue()
(1, 2)
>>> q.enqueue(5); q.enqueue(6)
>>> q.capacity, list(q)
(4, [3, 4, 5, 6])
>>> q.enqueue(7)
>>> q.capacity, list(q)
(8, [3, 4, 5, 6, 7])
>>> Queue(2).dequeue()
IndexError
```

Done when: all tests pass, including the wrap-around and growth-while-wrapped cases.

### Deque

A double-ended queue: add and remove at both ends.

File: `build/deque.py`. Class: `Deque`.

| Method | Returns | Behaviour |
|---|---|---|
| `__init__(self)` | `None` | Empty deque |
| `push_front(self, value: object)` | `None` | Add at the front |
| `push_back(self, value: object)` | `None` | Add at the back |
| `pop_front(self)` | `object` | Remove and return the front item |
| `pop_back(self)` | `object` | Remove and return the back item |
| `peek_front(self)` | `object` | Front item, not removed |
| `peek_back(self)` | `object` | Back item, not removed |
| `is_empty(self)` | `bool` | Whether the deque has no items |
| `__len__(self)` | `int` | Number of items |
| `__iter__(self)` | iterator | Items from front to back |

Rules
- Every pop and peek on an empty deque raises `IndexError`.
- Build it on your own `DoublyLinkedList` or on your own ring buffer. Choose one and write down
  why in `notes/`.
- No `collections.deque`, no Python `list` methods.

Target complexity

| Operation | Time | Space |
|---|---|---|
| `push_front`, `push_back` | O(1) (amortized if ring buffer) | O(1) |
| `pop_front`, `pop_back`, `peek_front`, `peek_back` | O(1) | O(1) |
| `is_empty`, `__len__` | O(1) | O(1) |

Edge cases your tests must cover
- Empty deque: all four pops and peeks raise.
- Used only from the back it behaves like a stack; push back and pop front behaves like a queue.
- Push front then pop back on a single item, and the reverse.
- Mixed pushes on both ends give the right order in `list(d)`.
- Drain from alternating ends until empty.

Example

```python
>>> d = Deque()
>>> d.push_back(2); d.push_front(1); d.push_back(3)
>>> list(d)
[1, 2, 3]
>>> d.pop_front(), d.pop_back(), len(d)
(1, 3, 1)
>>> d.peek_front() == d.peek_back() == 2
True
```

Done when: all tests pass.

---

## Week 3

Both hash maps share one interface. Write one test file per class, but the test cases can be the
same.

| Method | Returns | Behaviour |
|---|---|---|
| `__init__(self, capacity: int = 8)` | `None` | Empty map with `capacity` slots (buckets) |
| `__setitem__(self, key, value)` | `None` | Insert, or replace the value if `key` exists |
| `__getitem__(self, key)` | `object` | Value for `key` |
| `get(self, key, default=None)` | `object` | Value for `key`, or `default` if missing |
| `__delitem__(self, key)` | `None` | Remove `key` and its value |
| `pop(self, key)` | `object` | Remove `key` and return its value |
| `__contains__(self, key)` | `bool` | Whether `key` is present |
| `__len__(self)` | `int` | Number of keys |
| `capacity` (read-only property) | `int` | Current number of slots or buckets |
| `keys(self)` | `list` | All keys, in any order |
| `values(self)` | `list` | All values, in any order |
| `items(self)` | `list[tuple]` | All `(key, value)` pairs, in any order |

Shared rules
- `__getitem__`, `__delitem__` and `pop` of a missing key raise `KeyError`.
- `capacity < 1` raises `ValueError`.
- Keys are any hashable Python value. Use the built-in `hash()` to get a number from a key, and
  `==` to compare keys.
- No `dict`, `set`, `collections` or any other built-in mapping anywhere in the class.
- The slot or bucket table is a raw list created as `[None] * capacity`, used only through
  indexing.
- Capacity doubles when the load limit below is exceeded after an insert. Capacity never shrinks.
- `keys`, `values` and `items` build and return a new Python list. Tests should compare them
  sorted or as sets, since order is not specified.

### Hash map with separate chaining

A hash map where every bucket holds a chain of the entries that hash to it.

File: `build/chaining_hash_map.py`. Class: `ChainingHashMap`.

Rules
- Each bucket holds a chain: your own `SinglyLinkedList` or your own node type.
- Load limit: `len / capacity` must stay at or below 0.75.

Target complexity

| Operation | Time | Space |
|---|---|---|
| `__setitem__` | O(1) average and amortized, O(n) worst | O(1) amortized |
| `__getitem__`, `get`, `__contains__`, `__delitem__`, `pop` | O(1) average, O(n) worst | O(1) |
| `keys`, `values`, `items` | O(n + capacity) | O(n) |
| whole structure | | O(n + capacity) |

Edge cases your tests must cover
- Missing key: `[]`, `del` and `pop` raise `KeyError`; `get` returns the default; `in` is False.
- Overwriting a key keeps `len` the same and returns the new value.
- Collisions: keys that land in the same bucket. Use a key class whose `__hash__` always returns
  the same number, and check that get, set and delete still work for every one.
- Delete the first, middle and last entry of one chain.
- Growth: insert enough keys to pass the load limit. Capacity doubles and every key is still found.
- 10 000 inserts and lookups with integer and string keys.
- `None`, `0`, `False` and `""` as values.
- Tuple keys.

Example

```python
>>> m = ChainingHashMap(4)
>>> m["a"] = 1; m["b"] = 2; m["a"] = 10
>>> m["a"], len(m)
(10, 2)
>>> m.get("z", -1), "b" in m
(-1, True)
>>> m.pop("b")
2
>>> m["b"]
KeyError
>>> for i in range(10): m[i] = i
>>> m.capacity >= 16, len(m)
(True, 11)
```

Done when: all tests pass, including the forced-collision tests.

### Hash map with open addressing

A hash map where every entry sits directly in the table, and collisions move to the next free slot.

File: `build/probing_hash_map.py`. Class: `ProbingHashMap`.

Rules
- Collision handling is linear probing: on collision, try the next slot, wrapping around at the
  end of the table.
- Deletion leaves a tombstone marker in the slot, not an empty slot, so later lookups that pass
  through it still find keys stored further on.
- An insert may reuse a tombstone slot, but must not create a second entry for a key that
  already exists further along the probe sequence.
- Load limit: (live entries + tombstones) / capacity must stay at or below 0.5.
- Growing removes all tombstones.
- Add one extra read-only property for testing: `tombstones` (int), the number of tombstone
  slots in the table.

Target complexity

| Operation | Time | Space |
|---|---|---|
| `__setitem__` | O(1) average and amortized, O(n) worst | O(1) amortized |
| `__getitem__`, `get`, `__contains__`, `__delitem__`, `pop` | O(1) average, O(n) worst | O(1) |
| `keys`, `values`, `items` | O(capacity) | O(n) |
| whole structure | | O(capacity) |

Edge cases your tests must cover
- All the edge cases of the chaining map.
- Probe past a tombstone: with keys that all collide, insert A, B, C; delete B; C is still found.
- Reinsert a deleted key: it is found again and `len` is correct.
- Insert A, B (colliding), delete A, then set B again. `len` stays 1 and B has the new value.
- `tombstones` goes up on delete and back to 0 after growth.
- Wrap-around: a key whose probe starts at the last slot and continues at slot 0.
- Many inserts and deletes in a loop never leave the map unable to find a free slot.

Example

```python
>>> m = ProbingHashMap(8)
>>> m["x"] = 1; m["y"] = 2
>>> del m["x"]
>>> "x" in m, m["y"], m.tombstones
(False, 2, 1)
>>> m["x"] = 3
>>> m["x"], len(m)
(3, 2)
```

Done when: all tests pass, including the probe-past-tombstone and the reinsert-after-delete tests.

### Hash set

A collection of unique values with fast membership checks.

File: `build/hash_set.py`. Class: `HashSet`.

| Method | Returns | Behaviour |
|---|---|---|
| `__init__(self, items: Iterable \| None = None)` | `None` | Empty set, or a set of the unique values in `items` |
| `add(self, value)` | `None` | Add `value`; no effect if already present |
| `remove(self, value)` | `None` | Remove `value` |
| `discard(self, value)` | `None` | Remove `value` if present; no effect otherwise |
| `__contains__(self, value)` | `bool` | Whether `value` is present |
| `__len__(self)` | `int` | Number of values |
| `__iter__(self)` | iterator | All values, in any order |
| `union(self, other: "HashSet")` | `HashSet` | New set with values in either |
| `intersection(self, other: "HashSet")` | `HashSet` | New set with values in both |
| `difference(self, other: "HashSet")` | `HashSet` | New set with values in `self` but not `other` |

Rules
- `remove` of a missing value raises `KeyError`.
- Build it on one of your own hash maps. No `set`, `frozenset` or `dict`.
- `union`, `intersection` and `difference` do not change `self` or `other`.

Target complexity

| Operation | Time | Space |
|---|---|---|
| `add`, `remove`, `discard`, `__contains__` | O(1) average | O(1) |
| `union` | O(n + m) average | O(n + m) |
| `intersection` | O(min(n, m)) average | O(min(n, m)) |
| `difference` | O(n) average | O(n) |

Edge cases your tests must cover
- Adding a duplicate does not change `len`.
- `remove` missing raises; `discard` missing does nothing.
- Set operations with an empty set on either side, with identical sets, and with disjoint sets.
- Inputs are unchanged after each set operation.

Example

```python
>>> a = HashSet([1, 2, 2, 3])
>>> len(a)
3
>>> b = HashSet([3, 4])
>>> sorted(a.union(b)), sorted(a.intersection(b)), sorted(a.difference(b))
([1, 2, 3, 4], [3], [1, 2])
>>> a.discard(9)
>>> a.remove(9)
KeyError
```

Done when: all tests pass.

---

## Week 4

### Min heap

A binary heap where the smallest item is always at the top.

File: `build/min_heap.py`. Class: `MinHeap`.

| Method | Returns | Behaviour |
|---|---|---|
| `__init__(self)` | `None` | Empty heap |
| `from_list(cls, items: list)` (classmethod) | `MinHeap` | New heap holding all of `items`, built in linear time |
| `push(self, value)` | `None` | Add `value` |
| `pop(self)` | `object` | Remove and return the smallest item |
| `peek(self)` | `object` | Smallest item, not removed |
| `__len__(self)` | `int` | Number of items |
| `is_empty(self)` | `bool` | Whether the heap has no items |
| `to_list(self)` | `list` | Copy of the internal array, in heap order |

Rules
- `pop` and `peek` on an empty heap raise `IndexError`.
- `from_list` does not modify the list it is given.
- `from_list` must not be `n` calls to `push`; it must run in O(n).
- After every operation, the heap property holds for the array returned by `to_list`: for every
  index `i`, the item at `i` is less than or equal to the items at `2i + 1` and `2i + 2` (when
  those exist).
- Items are compared with `<` only.
- No `heapq`, no `sorted`, no `list.sort`, no `min` over the whole array. A Python list may be
  used as storage, including `append` and `pop()` from the end.

Target complexity

| Operation | Time | Space |
|---|---|---|
| `push` | O(log n) (amortized, for list growth) | O(1) amortized |
| `pop` | O(log n) | O(1) |
| `peek`, `__len__`, `is_empty` | O(1) | O(1) |
| `from_list` | O(n) | O(n) |

Edge cases your tests must cover
- Empty heap: `pop` and `peek` raise.
- One item: push then pop.
- Duplicates come out the right number of times.
- Negative numbers and a mix of positive and negative.
- Input already sorted, reverse sorted, and all equal.
- Popping every item gives ascending order (compare to `sorted` in the test, not in the heap).
- `from_list([])` gives an empty heap. `from_list` leaves its input unchanged.
- A helper in your test file checks the heap property on `to_list()` after every push and pop
  in a randomised run of a few thousand operations.

Example

```python
>>> h = MinHeap.from_list([5, 3, 8, 1, 9, 2])
>>> h.peek(), len(h)
(1, 6)
>>> [h.pop() for _ in range(3)]
[1, 2, 3]
>>> h.push(0)
>>> h.pop()
0
>>> MinHeap().pop()
IndexError
```

Done when: all tests pass, including the randomised heap-property check.

### Priority queue

A queue that always gives back the item with the lowest priority number first, and gives back
items of equal priority in the order they were added.

File: `build/priority_queue.py`. Class: `PriorityQueue`.

| Method | Returns | Behaviour |
|---|---|---|
| `__init__(self)` | `None` | Empty priority queue |
| `push(self, priority: int \| float, item: object)` | `None` | Add `item` with `priority` |
| `pop(self)` | `tuple` | Remove and return `(priority, item)` with the lowest priority |
| `peek(self)` | `tuple` | `(priority, item)` that `pop` would return, not removed |
| `__len__(self)` | `int` | Number of items |
| `is_empty(self)` | `bool` | Whether the queue has no items |

Rules
- `pop` and `peek` on an empty queue raise `IndexError`.
- Stable for ties: among items with equal priority, the one pushed first is popped first.
- Items themselves never need to be comparable. Pushing two items that cannot be compared with
  `<` (for example two `dict`s, or an `int` and a `str`) at the same priority must work.
- Build it on your own `MinHeap`. No `heapq`, `queue.PriorityQueue`, `sorted` or `list.sort`.

Target complexity

| Operation | Time | Space |
|---|---|---|
| `push`, `pop` | O(log n) | O(1) amortized |
| `peek`, `__len__`, `is_empty` | O(1) | O(1) |

Edge cases your tests must cover
- Empty: `pop` and `peek` raise.
- Distinct priorities come out in ascending order.
- Equal priorities come out in push order, including when pushes of that priority are
  interleaved with pushes and pops of other priorities.
- Items that cannot be compared, at equal priority.
- Negative and float priorities.

Example

```python
>>> pq = PriorityQueue()
>>> pq.push(2, "write"); pq.push(1, "read"); pq.push(2, "test"); pq.push(1, "plan")
>>> [pq.pop() for _ in range(4)]
[(1, 'read'), (1, 'plan'), (2, 'write'), (2, 'test')]
>>> pq.push(0, {"a": 1}); pq.push(0, {"b": 2})
>>> pq.pop()
(0, {'a': 1})
```

Done when: all tests pass, including ties with non-comparable items.

---

## Week 5

### Binary search tree

An unbalanced binary tree where every left subtree holds smaller keys and every right subtree
holds larger keys.

File: `build/bst.py`. Class: `BST`.

| Method | Returns | Behaviour |
|---|---|---|
| `__init__(self)` | `None` | Empty tree |
| `insert(self, key)` | `bool` | Add `key`. `True` if added, `False` if it was already present |
| `search(self, key)` | `bool` | Whether `key` is in the tree |
| `__contains__(self, key)` | `bool` | Same as `search` |
| `delete(self, key)` | `None` | Remove `key` |
| `min(self)` | `object` | Smallest key |
| `max(self)` | `object` | Largest key |
| `__len__(self)` | `int` | Number of keys |
| `height(self)` | `int` | Number of edges on the longest root-to-leaf path. Empty tree is `-1`, a single node is `0` |
| `inorder(self)` | `list` | Keys in left, node, right order |
| `preorder(self)` | `list` | Keys in node, left, right order |
| `postorder(self)` | `list` | Keys in left, right, node order |
| `level_order(self)` | `list` | Keys level by level from the root, left to right within a level |

Rules
- Keys are unique. Inserting an existing key changes nothing and returns `False`.
- `delete` of a missing key raises `KeyError`.
- `min` and `max` on an empty tree raise `ValueError`.
- `delete` must handle all three cases: a leaf, a node with one child, a node with two children.
  For two children, replace the deleted key with its in-order successor (the smallest key in its
  right subtree). This choice fixes the shape, so `preorder` after a delete is testable.
- The tree is not balanced. Keys are compared with `<` and `==`.
- No `sorted`, `list.sort` or `bisect`. `level_order` may use your own `Queue` or `Deque`.
- Write each traversal yourself; do not derive one from another by sorting.

Target complexity (h is the height: O(log n) when balanced, O(n) in the worst case)

| Operation | Time | Space |
|---|---|---|
| `insert`, `search`, `delete` | O(h) | O(h) if recursive, O(1) if iterative |
| `min`, `max` | O(h) | O(1) |
| `inorder`, `preorder`, `postorder` | O(n) | O(n) output, O(h) extra |
| `level_order` | O(n) | O(n) |
| `height` | O(n) | O(h) |
| `__len__` | O(1) | O(1) |

Edge cases your tests must cover
- Empty tree: all traversals return `[]`, `height` is `-1`, `min` and `max` raise, `delete` raises.
- Duplicate insert returns `False` and `len` is unchanged.
- Delete a leaf, a node with only a left child, a node with only a right child, a node with two
  children, and the root in each of those three shapes.
- Delete the only node; the tree is empty and usable again.
- Inserting sorted keys makes a chain: `height` is `n - 1`.
- `inorder` is ascending after any sequence of inserts and deletes.
- String keys.

Example

```python
>>> t = BST()
>>> for k in [50, 30, 70, 20, 40, 60, 80]: t.insert(k)
>>> t.inorder()
[20, 30, 40, 50, 60, 70, 80]
>>> t.preorder()
[50, 30, 20, 40, 70, 60, 80]
>>> t.postorder()
[20, 40, 30, 60, 80, 70, 50]
>>> t.level_order()
[50, 30, 70, 20, 40, 60, 80]
>>> t.height(), t.min(), t.max()
(2, 20, 80)
>>> t.delete(50)
>>> t.preorder()
[60, 30, 20, 40, 70, 80]
>>> t.insert(30)
False
>>> t.delete(99)
KeyError
```

Done when: all tests pass, including deletion of the root in all three cases.

### Trie

A prefix tree that stores strings character by character.

File: `build/trie.py`. Class: `Trie`.

| Method | Returns | Behaviour |
|---|---|---|
| `__init__(self)` | `None` | Empty trie |
| `insert(self, word: str)` | `None` | Store `word`. No effect if already stored |
| `search(self, word: str)` | `bool` | Whether `word` was stored as a whole word |
| `starts_with(self, prefix: str)` | `bool` | Whether any stored word begins with `prefix` |
| `delete(self, word: str)` | `None` | Remove `word` |
| `words_with_prefix(self, prefix: str)` | `list[str]` | All stored words that begin with `prefix`, in lexicographic order |
| `__len__(self)` | `int` | Number of stored words |

Rules
- `insert("")` raises `ValueError`. The empty string is never a stored word, so `search("")` is
  `False`.
- `starts_with("")` is `True` when at least one word is stored. `words_with_prefix("")` returns
  every word.
- `delete` of a word that is not stored raises `KeyError`. A word that is only a prefix of a
  stored word (for example `"app"` when only `"apple"` is stored) is not stored.
- `delete` must leave every other word intact, and must not leave behind branches that lead to
  no word. Test this through `starts_with`: after deleting the only word starting with `"ca"`,
  `starts_with("ca")` is `False`.
- Characters may be any characters, not only `a` to `z`. Matching is case-sensitive.
- Each node may use a `dict` from character to child node. That is the only `dict` allowed.
  Do not store whole words in a set, list or dict as a shortcut.
- `words_with_prefix` must return lexicographic order without calling `sorted` or `list.sort`
  on the result.

Target complexity (L is the length of the word or prefix, k is the number of matching words,
T is the total characters in the matching words)

| Operation | Time | Space |
|---|---|---|
| `insert` | O(L) | O(L) for new nodes |
| `search`, `starts_with` | O(L) | O(1) |
| `delete` | O(L) | O(L) if recursive |
| `words_with_prefix` | O(L + T), plus ordering of children at each node | O(T) |
| whole structure | | O(total characters stored) |

Edge cases your tests must cover
- Empty trie: `search` and `starts_with` of anything non-empty are `False`, `starts_with("")` is
  `False`, `words_with_prefix("")` is `[]`.
- A word that is a prefix of another: `"app"` and `"apple"`. Delete each one in turn; the other
  survives.
- `search` of a prefix that is not a word returns `False`.
- Insert the same word twice: `len` counts it once.
- Delete a missing word and a non-word prefix raise `KeyError`.
- `starts_with` returns `False` for a deleted branch.
- Uppercase and lowercase are different words.
- Ordering: `["b", "a", "ab", "abc", "B"]` comes back in the same order as Python's string
  ordering.

Example

```python
>>> t = Trie()
>>> for w in ["car", "card", "care", "cat", "dog"]: t.insert(w)
>>> t.search("car"), t.search("ca"), t.starts_with("ca")
(True, False, True)
>>> t.words_with_prefix("car")
['car', 'card', 'care']
>>> t.delete("car")
>>> t.search("car"), t.search("card"), len(t)
(False, True, 4)
>>> t.delete("dog")
>>> t.starts_with("d")
False
>>> t.delete("ca")
KeyError
```

Done when: all tests pass, including the prefix-of-another-word deletions.

---

## Week 6

### Union-find

A disjoint-set structure over the elements `0` to `n - 1` that merges groups and checks whether
two elements are in the same group.

File: `build/union_find.py`. Class: `UnionFind`.

| Method | Returns | Behaviour |
|---|---|---|
| `__init__(self, n: int)` | `None` | `n` elements, each in its own group |
| `find(self, x: int)` | `int` | The representative of the group containing `x` |
| `union(self, x: int, y: int)` | `bool` | Merge the groups of `x` and `y`. `True` if they were separate, `False` if already joined |
| `connected(self, x: int, y: int)` | `bool` | Whether `x` and `y` are in the same group |
| `count(self)` | `int` | Number of separate groups |
| `size(self, x: int)` | `int` | Number of elements in the group containing `x` |

Rules
- `n < 0` raises `ValueError`. `n == 0` is allowed.
- Any element outside `0` to `n - 1` raises `IndexError`.
- `find` uses path compression. `union` uses union by rank.
- Two elements in the same group always have the same `find` result; the specific
  representative is not tested.
- Python lists may be used for per-element data, created once with a fixed size.

Target complexity (α is the inverse Ackermann function, below 5 for any real input)

| Operation | Time | Space |
|---|---|---|
| `__init__` | O(n) | O(n) |
| `find`, `union`, `connected` | O(α(n)) amortized | O(1) iterative |
| `count` | O(1) | O(1) |
| `size` | O(α(n)) amortized | O(1) |

Edge cases your tests must cover
- New structure: `count() == n`, every element connected only to itself, `size` is 1.
- `union` of an element with itself returns `False` and leaves `count` unchanged.
- `union` of two already-joined elements returns `False`.
- Chains: union 0-1, 1-2, ..., (n-2)-(n-1) leaves `count() == 1` and `size(0) == n`.
- Connectivity is transitive: union(0, 1) and union(2, 3) and union(1, 3) connect 0 and 2.
- Out-of-range and negative elements raise `IndexError`.
- `n == 0`: `count()` is 0.
- A large run (100 000 elements, random unions) finishes quickly.

Example

```python
>>> uf = UnionFind(6)
>>> uf.union(0, 1), uf.union(1, 2), uf.union(0, 2)
(True, True, False)
>>> uf.connected(0, 2), uf.connected(0, 3)
(True, False)
>>> uf.count(), uf.size(1)
(4, 3)
>>> uf.find(6)
IndexError
```

Done when: all tests pass, and the large random run finishes in under a second.

### Graph

A graph stored as an adjacency list, either directed or undirected, with traversals.

File: `build/graph.py`. Class: `Graph`.

| Method | Returns | Behaviour |
|---|---|---|
| `__init__(self, directed: bool = False)` | `None` | Empty graph |
| `add_vertex(self, v)` | `None` | Add vertex `v`; no effect if present |
| `add_edge(self, u, v)` | `None` | Add an edge from `u` to `v` (both ways if undirected). Missing vertices are added |
| `has_vertex(self, v)` | `bool` | Whether `v` is a vertex |
| `has_edge(self, u, v)` | `bool` | Whether there is an edge from `u` to `v` |
| `vertices(self)` | `list` | All vertices in the order they were first added |
| `neighbors(self, v)` | `list` | Vertices reachable from `v` in one edge, in the order the edges were added |
| `bfs(self, start)` | `list` | Vertices in breadth-first order from `start` |
| `dfs_iterative(self, start)` | `list` | Vertices in depth-first preorder from `start`, without recursion |
| `dfs_recursive(self, start)` | `list` | Vertices in depth-first preorder from `start`, using recursion |
| `has_path(self, u, v)` | `bool` | Whether `v` can be reached from `u` |

Rules
- Vertices are any hashable value.
- `neighbors`, `bfs`, `dfs_iterative`, `dfs_recursive` and `has_path` raise `KeyError` for a
  vertex that is not in the graph. `has_edge` returns `False` instead.
- Adding the same edge twice has no effect: each neighbour appears at most once.
- Self-loops are allowed. In an undirected graph a self-loop appears once in `neighbors`.
- Traversal order is fixed: neighbours are visited in the order returned by `neighbors`.
  Each traversal returns only vertices reachable from `start`, each exactly once, starting with
  `start`.
- `dfs_iterative` and `dfs_recursive` must return the same list for every graph and start vertex.
- `has_path(u, u)` is `True`.
- The adjacency structure may use a `dict` from vertex to a list of neighbours. The queue in
  `bfs` must be your own `Queue` or `Deque`; the stack in `dfs_iterative` must be your own
  `Stack`. No `collections`, no graph libraries.

Target complexity (V vertices, E edges)

| Operation | Time | Space |
|---|---|---|
| `add_vertex`, `has_vertex` | O(1) average | O(1) |
| `add_edge`, `has_edge` | O(deg(u)) | O(1) |
| `neighbors` | O(deg(v)) | O(deg(v)) |
| `bfs`, `dfs_iterative`, `dfs_recursive`, `has_path` | O(V + E) | O(V) |
| whole structure | | O(V + E) |

Edge cases your tests must cover
- A single vertex with no edges: every traversal returns `[start]`.
- Directed: `add_edge(1, 2)` gives `has_path(1, 2)` True and `has_path(2, 1)` False.
- Undirected: the same edge goes both ways.
- Cycles do not cause infinite loops or repeated vertices.
- Disconnected graph: traversals return only the start's component; `has_path` across
  components is `False`.
- Duplicate edges and self-loops.
- Unknown start vertex raises `KeyError`.
- The two DFS functions agree on several graphs, including one where the order of neighbours
  matters (a vertex with three or more neighbours).
- `dfs_iterative` handles a path graph of 100 000 vertices without error.

Example

```python
>>> g = Graph(directed=False)
>>> for u, v in [(1, 2), (1, 3), (2, 4), (3, 4), (4, 5), (6, 7)]: g.add_edge(u, v)
>>> g.neighbors(1), g.neighbors(4)
([2, 3], [2, 3, 5])
>>> g.bfs(1)
[1, 2, 3, 4, 5]
>>> g.dfs_recursive(1)
[1, 2, 4, 3, 5]
>>> g.dfs_iterative(1)
[1, 2, 4, 3, 5]
>>> g.has_path(1, 5), g.has_path(1, 7)
(True, False)
>>> d = Graph(directed=True)
>>> d.add_edge("a", "b")
>>> d.has_path("b", "a")
False
>>> g.bfs(99)
KeyError
```

Done when: all tests pass, and both DFS functions agree on every test graph.

---

## Alongside: algorithms

### Sorting

Four sorting algorithms on Python lists.

File: `build/sorting.py`. Tests: `build/test_sorting.py`. Functions, not classes.

| Function | Returns | Behaviour |
|---|---|---|
| `insertion_sort(a: list)` | `None` | Sort `a` in place, ascending, stable |
| `merge_sort(a: list)` | `list` | New ascending list, stable. `a` is unchanged |
| `lomuto_partition(a: list, lo: int, hi: int)` | `int` | Partition `a[lo..hi]` (inclusive) around the pivot `a[hi]`; see rules |
| `quick_sort_lomuto(a: list)` | `None` | Sort `a` in place, ascending, using `lomuto_partition` |
| `hoare_partition(a: list, lo: int, hi: int)` | `int` | Partition `a[lo..hi]` (inclusive) around the pivot value `a[lo]`; see rules |
| `quick_sort_hoare(a: list)` | `None` | Sort `a` in place, ascending, using `hoare_partition` |
| `counting_sort(a: list[int])` | `list[int]` | New ascending list of integers. `a` is unchanged |

Rules
- No `sorted`, `list.sort`, `heapq`, `bisect` or any other library sort, anywhere in the file.
  Use `sorted` only inside tests, to compute the expected answer.
- Items are compared with `<` and `<=` only.
- `lomuto_partition` returns an index `p` with `lo <= p <= hi` such that `a[p]` is the original
  pivot value, every item in `a[lo..p-1]` is `<=` that value and every item in `a[p+1..hi]` is
  `>` it. Items outside `a[lo..hi]` are not touched.
- `hoare_partition` returns an index `j` with `lo <= j < hi` such that every item in `a[lo..j]`
  is `<=` every item in `a[j+1..hi]`. The pivot does not have to end at `j`. Requires `lo < hi`.
  Items outside `a[lo..hi]` are not touched.
- `counting_sort` accepts negative integers. It raises `TypeError` if any item is not an `int`
  (a `bool` counts as an `int` here, so it need not be rejected).
- Stability matters for `insertion_sort` and `merge_sort`: items that compare equal keep their
  original relative order. Test this with a class that compares on one field only.
- Quick sort is not required to be stable.

Target complexity (k is max − min + 1 for counting sort)

| Function | Best | Average | Worst | Extra space |
|---|---|---|---|---|
| `insertion_sort` | O(n) | O(n²) | O(n²) | O(1) |
| `merge_sort` | O(n log n) | O(n log n) | O(n log n) | O(n) |
| `quick_sort_lomuto` | O(n log n) | O(n log n) | O(n²) | O(log n) average, O(n) worst |
| `quick_sort_hoare` | O(n log n) | O(n log n) | O(n²) | O(log n) average, O(n) worst |
| `lomuto_partition`, `hoare_partition` | O(n) | O(n) | O(n) | O(1) |
| `counting_sort` | O(n + k) | O(n + k) | O(n + k) | O(n + k) |

Edge cases your tests must cover (run every sort through each of these)
- Empty list and a single item.
- Two items in order and out of order.
- Already sorted, reverse sorted, all equal, many duplicates.
- Negative numbers and a mix of negatives and positives.
- A random list of 1000 items, compared to `sorted`.
- Stability check for `insertion_sort` and `merge_sort`.
- `merge_sort` and `counting_sort` leave the input unchanged.
- Both partition functions: check their stated property holds on random subranges `lo..hi`
  of a random list, and that items outside the range are unchanged.
- `counting_sort` with a non-integer raises `TypeError`.

Example

```python
>>> a = [5, 2, 9, 1, 5, 6]
>>> insertion_sort(a); a
[1, 2, 5, 5, 6, 9]
>>> b = [3, -1, 2]
>>> merge_sort(b), b
([-1, 2, 3], [3, -1, 2])
>>> c = [7, 2, 9, 4, 5]
>>> p = lomuto_partition(c, 0, 4)
>>> p, c[p]
(2, 5)
>>> d = [4, 8, 1, 6, 3]
>>> j = hoare_partition(d, 0, 4)
>>> max(d[:j + 1]) <= min(d[j + 1:])
True
>>> counting_sort([3, -2, 0, 3, -2])
[-2, -2, 0, 3, 3]
>>> counting_sort([1, 2.5])
TypeError
```

Done when: every sort passes every edge case above, and both partition functions pass the
property test.

### Binary search

Binary search in its four forms: exact match, first index with a value at least x, last index
with a value at most x, and search on the answer.

File: `build/binary_search.py`. Tests: `build/test_binary_search.py`. Functions, not classes.

| Function | Returns | Behaviour |
|---|---|---|
| `binary_search(a: list, x)` | `int` | Index of an item equal to `x` in sorted `a`, or `-1` if none |
| `lower_bound(a: list, x)` | `int` | Smallest index `i` with `a[i] >= x`; `len(a)` if there is none |
| `last_le(a: list, x)` | `int` | Largest index `i` with `a[i] <= x`; `-1` if there is none |
| `int_sqrt(n: int)` | `int` | The largest integer `r` with `r * r <= n` |
| `ship_within_days(weights: list[int], days: int)` | `int` | Smallest ship capacity that delivers all packages within `days` days |

Definitions
- `a` is sorted ascending and may contain duplicates. The functions do not check this.
- `binary_search` with duplicates may return the index of any equal item.
- `ship_within_days`: packages must ship in the given order. Each day the ship loads packages
  from the front of the remaining list, as many as fit without the day's total weight exceeding
  the capacity, and never splits a package.

Rules
- No `bisect`, no `in`, no `index`, no `math.isqrt`, no `math.sqrt`, no `** 0.5`.
- No linear scan over `a` in the first three functions. `int_sqrt` and `ship_within_days` must
  binary search over the range of possible answers, not try every candidate.
- `int_sqrt` raises `ValueError` for a negative `n`.
- `ship_within_days` raises `ValueError` if `weights` is empty, `days < 1`, or any weight is
  `<= 0`.

Target complexity (W is the range of candidate answers)

| Function | Time | Space |
|---|---|---|
| `binary_search`, `lower_bound`, `last_le` | O(log n) | O(1) |
| `int_sqrt` | O(log n) | O(1) |
| `ship_within_days` | O(n log W) | O(1) |

Edge cases your tests must cover
- Empty list for the first three: `-1`, `0` and `-1`.
- One item, with `x` smaller, equal and larger.
- `x` smaller than every item and larger than every item.
- Runs of duplicates: `lower_bound` returns the first of the run, `last_le` the last of the run.
- `x` between two items that are not equal to it.
- A randomised check of all three against a simple linear version written in the test file.
- `int_sqrt` of 0, 1, 2, 3, 4, 15, 16, 17, a perfect square near 10¹⁸ and the number one below it.
- `ship_within_days` with `days == len(weights)` (answer is the heaviest package), with
  `days == 1` (answer is the total), and with a single package.
- Invalid inputs raise `ValueError`.

Example

```python
>>> a = [1, 3, 3, 3, 7, 9]
>>> binary_search(a, 7), binary_search(a, 4)
(4, -1)
>>> lower_bound(a, 3), lower_bound(a, 4), lower_bound(a, 10)
(1, 4, 6)
>>> last_le(a, 3), last_le(a, 0), last_le(a, 8)
(3, -1, 4)
>>> int_sqrt(0), int_sqrt(15), int_sqrt(16), int_sqrt(10**18)
(0, 3, 4, 1000000000)
>>> ship_within_days([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5)
15
>>> ship_within_days([3, 2, 2, 4, 1, 4], 3)
6
>>> int_sqrt(-1)
ValueError
```

Done when: all five functions pass, including the randomised comparison against a linear version.
