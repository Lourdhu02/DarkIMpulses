# Mistakes

Every bug you made more than once: what happened, why, and the fix.

| Date | Problem | Mistake | Fix |
|---|---|---|---|
| 2026-12-12 | 217 contains-duplicate | `nums = nums.sort()` made `nums` None | `.sort()` sorts in place and returns None. Use `nums.sort()` alone or `sorted(nums)` |
| 2026-12-12 | 217 contains-duplicate | `return` inside `else`, so the loop stopped after one item and nothing was written | Write in the else path and keep walking. Return only on a hit, or after the loop |
| 2026-12-12 | 217 contains-duplicate | Copied Two Sum's `return [seen[x], i]` into a yes/no problem | Ask what the answer is before reusing a skeleton: positions or True/False |
