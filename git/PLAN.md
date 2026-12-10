# Git · From daily use to internals

Goal: use git without fear, repair any mistake, and understand exactly what every command does
to the objects on disk.

Pace: 1 hour a day. Horizon: about 7 weeks. Lab: `~/lab/git` in WSL, never your real repo.
Basics reference: [bash/17 · Git](../bash/17-git.md).

## The three rules

1. **Predict, then run.** Before each command, write what you expect `git log --oneline --graph --all` to show afterwards.
2. **Break things on purpose.** Every week, wreck a scratch repo (lost commits, bad rebase, conflicts) and recover it.
3. **Look inside.** Check what really changed with `git cat-file`, `ls .git`, `git reflog`.

```mermaid
flowchart LR
  W[Working tree] -->|add| I[Index]
  I -->|commit| R[Local repo]
  R -->|push| O[Remote]
  O -->|fetch| R
  R -->|switch / restore| W
```

## Before you start: fix this repo

`D:\AdoptXP\git\` has its **own `.git` folder inside your main repo**. Git treats it as a separate,
embedded repository, so the outer repo never saves its files. Pick one:

- Delete `git\.git` (if nothing in it matters) so the folder becomes part of DarkIMpulses, or
- Move that practice repo out to `~/lab/git` in WSL, where experiments belong.

## The daily hour

| Minutes | Block |
|---|---|
| 0–10 | Redo yesterday's scenario from memory in a fresh scratch repo |
| 10–45 | The phase's topic: read, then run every example |
| 45–55 | The drill for the day |
| 55–60 | One line in `notes.md`: the command, what it did, the surprise |

## Phase 1 · The mental model (1 week)

- Snapshots, not diffs; commits as nodes in a graph; **branches and HEAD are just pointers**
- The three areas: working tree, index, repository
- `status`, `add -p`, `commit`, `diff` vs `diff --staged`, `log --graph`, `show`, `restore`, `switch`

**Read:** *Pro Git* ch. 1–3 (free). **Play:** Learn Git Branching (learngitbranching.js.org), main levels 1–4.

## Phase 2 · Changing history (1.5 weeks)

- `commit --amend`, `reset --soft / --mixed / --hard` (draw what each moves)
- `rebase` and `rebase -i`: reorder, squash, edit, drop
- `cherry-pick`, `revert` (undo without rewriting)
- `stash`, `reflog`, recovering "lost" commits and deleted branches
- `bisect` to find the commit that broke something

**Drill:** delete a branch with 3 unpushed commits, then get them back using only `reflog`.

## Phase 3 · Working with others (1.5 weeks)

- Remotes, `fetch` vs `pull`, `pull --rebase`, upstream tracking
- Merge vs rebase vs squash; fast-forward; resolving conflicts; `rerere`
- The pull-request flow with `gh`: branch → push → PR → review → merge
- Force-pushing safely with `--force-with-lease`, and why rewriting shared history hurts
- Signed commits (SSH signing), good commit messages

**Drill:** two clones of one bare repo in `~/lab/git`. Make conflicting changes in each and resolve them both ways.

## Phase 4 · Internals (2 weeks)

- Objects: blob, tree, commit, tag; content addressing by SHA
- `hash-object`, `cat-file -p / -t`, `ls-tree`, `write-tree`, `commit-tree`, `update-ref`
- Refs, packed refs, HEAD, the index file, packfiles and `gc`
- Build a commit using **plumbing commands only**, without `add` or `commit`

**Read:** *Pro Git* ch. 10 (free).
**Build:** a mini git in Python: `init`, `hash-object`, `cat-file`, `add`, `commit`, `log`.
Your repo must be readable by real git. (Reference after you try: *Write yourself a Git*, wyag.thb.lt.)

## Phase 5 · Professional setup (1 week)

- `.gitignore` patterns, `.gitattributes` (line endings: your CRLF warnings), Git LFS for model weights
- Hooks and `pre-commit`: lint, block secrets (`gitleaks`), block large files
- `worktree`, sparse checkout, submodules vs subtrees, large-repo tactics
- CI basics with GitHub Actions: run `pytest` on every push
- Recovering from a leaked secret: rotate first, then rewrite history

**Project:** add a pre-commit setup and a GitHub Actions test workflow to DarkIMpulses.

## Progress

- [ ] Fix the nested `git\.git`
- [ ] Phase 1 · Learn Git Branching main levels
- [ ] Phase 2 · reflog rescue drill
- [ ] Phase 3 · conflict drill, signed commits
- [ ] Phase 4 · plumbing-only commit + mini git in Python
- [ ] Phase 5 · pre-commit + CI on DarkIMpulses
