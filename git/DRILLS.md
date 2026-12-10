# Git drills

Setups are written to be deterministic; if one behaves differently, that difference is the lesson — note it in notes.md.

How to use a drill:

- Run the **Setup** block as is. It starts with `rm -rf` of its own folder, so you can rerun it any time for a fresh start.
- Work only inside `~/lab/git`. Every setup uses repo-local identity (`user.name lab`), never `--global`.
- Before each command, predict what `git log --oneline --graph --all` will show afterwards.
- Run the **Check** block. Open the hint only after 10 honest minutes, the solution only after you have an answer.
- If your global config sets things like `commit.gpgsign`, `pull.rebase`, `merge.conflictStyle` or hooks, some output will differ. That is expected.

| Phase | Drills |
|---|---|
| 1 · Mental model | D01–D02 |
| 2 · Changing history | D03–D12 |
| 3 · Working with others | D13–D16 |
| 4 · Internals | D17–D19 |
| 5 · Professional setup | D20–D23 |

---

## Phase 1 · The mental model

### D01 · staged, unstaged, discarded  (phase 1, ~10 min)

**Setup**

```bash
rm -rf ~/lab/git/d01 && mkdir -p ~/lab/git/d01 && cd ~/lab/git/d01
git init -q -b main
git config user.name lab
git config user.email lab@example.com
printf 'a1\n' > a.txt
printf 'b1\n' > b.txt
git add . && git commit -qm "init"
printf 'a2\n' >> a.txt
printf 'b2\n' >> b.txt
git add a.txt b.txt
printf 'a3 (mistake)\n' >> a.txt
```

**Task**

- `a.txt`: the staged change (`a2`) stays staged; the unstaged line `a3 (mistake)` is gone.
- `b.txt`: its change (`b2`) is no longer staged but still in the file.

**Check**

```bash
git status --short          # expect exactly: "M  a.txt" and " M b.txt"
cat a.txt                   # expect: a1, a2
git diff --staged --stat    # only a.txt
git diff --stat             # only b.txt
```

<details><summary>Hint</summary>

`git restore` restores the working tree from the index by default; `--staged` restores the index from HEAD.

</details>

<details><summary>Solution</summary>

```bash
git restore a.txt
git restore --staged b.txt
```

Why: there are three copies of each file (HEAD, index, working tree), and each `restore` form copies one layer onto the next.

</details>

### D02 · detached HEAD rescue  (phase 1, ~10 min)

**Setup**

```bash
rm -rf ~/lab/git/d02 && mkdir -p ~/lab/git/d02 && cd ~/lab/git/d02
git init -q -b main
git config user.name lab
git config user.email lab@example.com
for n in 1 2 3; do echo "c$n" >> log.txt; git add log.txt; git commit -qm "c$n"; done
git switch -q --detach HEAD~1
echo "try A" > experiment.txt; git add experiment.txt; git commit -qm "experiment 1"
echo "try B" >> experiment.txt; git commit -qam "experiment 2"
git switch main
```

Read the warning `git switch main` printed before you clear the screen.

**Task**

A branch named `experiment` exists, points at "experiment 2", and its history is c1, c2, experiment 1, experiment 2. `main` is unchanged.

**Check**

```bash
git log --format=%s main..experiment   # expect: experiment 2, experiment 1
git log --format=%s -1 main            # expect: c3
git log --oneline --graph --all
```

<details><summary>Hint</summary>

The commits still exist; only nothing points at them. The warning, or `git reflog`, has the hash.

</details>

<details><summary>Solution</summary>

```bash
git reflog -3
git branch experiment HEAD@{1}
```

Why: a branch is only a pointer; `HEAD@{1}` is where HEAD was one move ago, which was the last detached commit.

</details>

---

## Phase 2 · Changing history

### D03 · amend a message and a forgotten file  (phase 2, ~5 min)

**Setup**

```bash
rm -rf ~/lab/git/d03 && mkdir -p ~/lab/git/d03 && cd ~/lab/git/d03
git init -q -b main
git config user.name lab
git config user.email lab@example.com
echo "base" > base.txt; git add .; git commit -qm "init"
echo "Read me first" > README.md
echo "remember the notes" > notes.txt
git add README.md
git commit -qm "Add readem"
```

**Task**

The last commit has the message `Add readme` and contains both `README.md` and `notes.txt`. There are still exactly two commits.

**Check**

```bash
git log --format=%s              # expect: Add readme, init
git show --stat --format= HEAD   # README.md and notes.txt
git status --short               # expect: nothing
```

<details><summary>Hint</summary>

Stage the missing file first, then amend once.

</details>

<details><summary>Solution</summary>

```bash
git add notes.txt
git commit --amend -m "Add readme"
```

Why: `--amend` builds a new commit from the current index and replaces the tip; the old one survives only in the reflog.

</details>

### D04 · split one commit into two  (phase 2, ~10 min)

**Setup**

```bash
rm -rf ~/lab/git/d04 && mkdir -p ~/lab/git/d04 && cd ~/lab/git/d04
git init -q -b main
git config user.name lab
git config user.email lab@example.com
printf 'total = a + b + 1\n' > calc.txt
git add . && git commit -qm "init"
printf 'total = a + b\n' > calc.txt
printf 'export as csv\n' > export.txt
git add . && git commit -qm "misc changes"
git tag before-split
```

**Task**

`misc changes` is replaced by two commits: `fix off-by-one in calc` (only `calc.txt`), then `add csv export` (only `export.txt`). The final content is identical to `before-split`.

**Check**

```bash
git log --format=%s                       # expect: add csv export, fix off-by-one in calc, init
git show --stat --format= HEAD~1          # calc.txt only
git show --stat --format= HEAD            # export.txt only
git diff before-split HEAD && echo same   # expect: same
```

<details><summary>Hint</summary>

A mixed reset moves the branch back one commit but leaves the changes in the working tree.

</details>

<details><summary>Solution</summary>

```bash
git reset HEAD~1
git add calc.txt && git commit -m "fix off-by-one in calc"
git add export.txt && git commit -m "add csv export"
```

Why: `reset --mixed` moves the branch and the index, not the files, so you can re-stage the same changes in smaller pieces.

</details>

### D05 · squash three commits with rebase -i  (phase 2, ~10 min)

**Setup**

```bash
rm -rf ~/lab/git/d05 && mkdir -p ~/lab/git/d05 && cd ~/lab/git/d05
git init -q -b main
git config user.name lab
git config user.email lab@example.com
echo "project" > README.md; git add .; git commit -qm "init"
for n in 1 2 3; do echo "parser step $n" >> parser.txt; git add .; git commit -qm "wip $n"; done
git tag before-squash
```

**Task**

The three `wip` commits become one commit with the message `add parser`, on top of `init`. Content is identical to `before-squash`.

**Check**

```bash
git log --format=%s                        # expect: add parser, init
git diff before-squash HEAD && echo same   # expect: same
```

<details><summary>Hint</summary>

`git rebase -i HEAD~3`, keep the first line as `pick`, mark the other two as `squash` or `fixup`.

</details>

<details><summary>Solution</summary>

```bash
git rebase -i HEAD~3
```

The editor opens a todo list (oldest first; hashes differ, and the exact line format may vary slightly by version). Change it from

```text
pick 1a2b3c4 wip 1
pick 5d6e7f8 wip 2
pick 9a0b1c2 wip 3
```

to

```text
pick 1a2b3c4 wip 1
squash 5d6e7f8 wip 2
squash 9a0b1c2 wip 3
```

Save and close. A second editor shows the combined messages: replace them all with `add parser`, save, close.

Without an editor, the same thing:

```bash
GIT_SEQUENCE_EDITOR="sed -i -e '2,3s/^pick/fixup/'" git rebase -i HEAD~3
git commit --amend -m "add parser"
```

Why: rebase replays the commits; `squash` and `fixup` fold a commit into the one above it (`fixup` discards its message).

</details>

### D06 · recover a deleted branch with reflog  (phase 2, ~10 min)

**Setup**

```bash
rm -rf ~/lab/git/d06 && mkdir -p ~/lab/git/d06 && cd ~/lab/git/d06
git init -q -b main
git config user.name lab
git config user.email lab@example.com
echo "base" > base.txt; git add .; git commit -qm "init"
git switch -q -c feature
for n in 1 2 3; do echo "feature $n" >> feature.txt; git add .; git commit -qm "feature $n"; done
git switch -q main
git branch -D feature
clear
```

**Task**

Branch `feature` exists again with its three commits, using only `git reflog` to find them (the screen was cleared on purpose).

**Check**

```bash
git log --format=%s main..feature   # expect: feature 3, feature 2, feature 1
```

<details><summary>Hint</summary>

The branch's own reflog was deleted with it, but HEAD's reflog remembers where you were before `switch main`.

</details>

<details><summary>Solution</summary>

```bash
git reflog
git branch feature HEAD@{1}
```

Why: `HEAD@{0}` is "checkout: moving from feature to main"; the entry before it is the last commit you made on `feature`.

</details>

### D07 · recover from reset --hard  (phase 2, ~15 min)

**Setup**

```bash
rm -rf ~/lab/git/d07 && mkdir -p ~/lab/git/d07 && cd ~/lab/git/d07
git init -q -b main
git config user.name lab
git config user.email lab@example.com
echo "base" > base.txt; git add .; git commit -qm "init"
echo "two days of work" > work.txt; git add .; git commit -qm "important work"
echo "draft: do not lose me" > draft.txt
git add draft.txt
git reset -q --hard HEAD~1
```

**Task**

Two things were lost: the commit `important work`, and `draft.txt`, which was staged but never committed. `main` is back at `important work`, and `draft.txt` exists with its original content.

**Check**

```bash
git log --format=%s -1   # expect: important work
cat work.txt             # expect: two days of work
cat draft.txt            # expect: draft: do not lose me
```

<details><summary>Hint</summary>

The commit is in the reflog. The draft was never in a commit, but `git add` already wrote it as a blob object, now dangling.

</details>

<details><summary>Solution</summary>

```bash
git reset --hard HEAD@{1}
git fsck --lost-found
cat .git/lost-found/other/*
cp .git/lost-found/other/<hash-from-fsck> draft.txt
```

Why: `git add` stores content in the object database immediately, so even never-committed staged work survives a reset until garbage collection prunes it.

</details>

### D08 · bisect with a test script  (phase 2, ~15 min)

**Setup**

```bash
rm -rf ~/lab/git/d08 && mkdir -p ~/lab/git/d08 && cd ~/lab/git/d08
git init -q -b main
git config user.name lab
git config user.email lab@example.com
printf 'echo $((2+2))\n' > calc.sh
git add calc.sh && git commit -qm "step 01"
for i in 02 03 04 05 06 07 08 09 10 11 12; do
  echo "$i" >> history.txt
  if [ "$i" = 07 ]; then printf 'echo $((2+3))\n' > calc.sh; fi
  git add . && git commit -qm "step $i"
done
cat > test.sh <<'EOF'
[ "$(sh calc.sh)" = 4 ]
EOF
```

`test.sh` is untracked on purpose, so it stays in place while bisect checks out older commits.

**Task**

Let `git bisect run` find the first bad commit (not by reading diffs). Save its full hash in `answer.txt`, then end the bisect session so you are back on `main`.

**Check**

```bash
git log -1 --format=%s "$(cat answer.txt)"   # the subject of the first bad commit
git symbolic-ref --short HEAD                # expect: main
sh calc.sh                                   # still broken on main, that is fine
```

<details><summary>Hint</summary>

Mark the first commit good and HEAD bad, then `git bisect run sh test.sh`; exit 0 means good, non-zero means bad.

</details>

<details><summary>Solution</summary>

```bash
git bisect start HEAD "$(git rev-list --max-parents=0 HEAD)"
git bisect run sh test.sh
git rev-parse refs/bisect/bad > answer.txt
git bisect reset
```

Why: bisect halves the range each step, so 12 commits need about 4 test runs; `refs/bisect/bad` holds the answer until you reset.

</details>

### D09 · undo a pushed commit with revert  (phase 2, ~10 min)

**Setup**

```bash
rm -rf ~/lab/git/d09 && mkdir -p ~/lab/git/d09 && cd ~/lab/git/d09
git init -q --bare -b main remote.git
git clone -q remote.git work
cd work
git config user.name lab
git config user.email lab@example.com
echo "rate=10" > config.txt; git add .; git commit -qm "add config"
echo "rate=1000" > config.txt; git commit -qam "raise rate limit"
echo "docs" > README.md; git add .; git commit -qm "add readme"
git push -q -u origin main
```

**Task**

The remote's `main` has `rate=10` again and still has `README.md`. Nothing already pushed is rewritten: the three original commits remain in the remote's history, with one new commit on top.

**Check**

```bash
git -C ../remote.git show main:config.txt      # expect: rate=10
git -C ../remote.git show main:README.md       # expect: docs
git -C ../remote.git log --format=%s main      # expect: Revert "raise rate limit", add readme, raise rate limit, add config
```

<details><summary>Hint</summary>

Others may already have the bad commit, so add a commit that does the opposite instead of removing it.

</details>

<details><summary>Solution</summary>

```bash
git revert --no-edit HEAD~1
git push
```

Why: `revert` creates a new commit with the inverse patch, so a plain fast-forward push works and nobody's history breaks.

</details>

### D10 · cherry-pick a fix onto a release branch  (phase 2, ~10 min)

**Setup**

```bash
rm -rf ~/lab/git/d10 && mkdir -p ~/lab/git/d10 && cd ~/lab/git/d10
git init -q -b main
git config user.name lab
git config user.email lab@example.com
printf 'for i in 0..n+1\n' > calc.txt
git add . && git commit -qm "v1.0"
git branch release/1.0
echo "feature X" > feature-x.txt; git add .; git commit -qm "add feature X"
printf 'for i in 0..n\n' > calc.txt; git commit -qam "fix: off-by-one in calc"
echo "feature Y" > feature-y.txt; git add .; git commit -qm "add feature Y"
```

**Task**

`release/1.0` contains the off-by-one fix and neither feature. The new commit's message records which commit it came from. `main` is unchanged.

**Check**

```bash
git show release/1.0:calc.txt                  # expect: for i in 0..n
git ls-tree --name-only release/1.0            # expect: calc.txt only
git log -1 --format=%B release/1.0             # contains: (cherry picked from commit ...)
git log --format=%s -1 main                    # expect: add feature Y
```

<details><summary>Hint</summary>

Find the fix with `git log --oneline --grep fix main`, then apply just that commit with `-x`.

</details>

<details><summary>Solution</summary>

```bash
git switch release/1.0
git cherry-pick -x main~1
```

Why: cherry-pick replays one commit's patch onto another base; `-x` appends the original hash so the link is traceable.

</details>

### D11 · stash including untracked files  (phase 2, ~10 min)

**Setup**

```bash
rm -rf ~/lab/git/d11 && mkdir -p ~/lab/git/d11 && cd ~/lab/git/d11
git init -q -b main
git config user.name lab
git config user.email lab@example.com
echo "app v1" > app.txt; git add .; git commit -qm "init"
echo "half-finished change" >> app.txt
echo "new module, not added yet" > module.txt
```

**Task**

An urgent commit `hotfix` adding `fix.txt` (content `fixed`) must land on `main` without your work in progress in it. Afterwards your work in progress is back exactly as it was and the stash is empty.

**Check**

```bash
git log --format=%s -1             # expect: hotfix
git show --stat --format= HEAD     # expect: fix.txt only
git status --short                 # expect: " M app.txt" and "?? module.txt"
git stash list | wc -l             # expect: 0
```

<details><summary>Hint</summary>

Plain `git stash` leaves untracked files behind, and a later `git add .` would sweep them into the hotfix.

</details>

<details><summary>Solution</summary>

```bash
git stash push -u -m "wip before hotfix"
git status --short                 # empty
echo fixed > fix.txt && git add fix.txt && git commit -m "hotfix"
git stash pop
```

Why: `-u` (`--include-untracked`) stores untracked files in the stash and cleans them from the working tree; `pop` restores them.

</details>

### D12 · find which commit introduced a string  (phase 2, ~10 min)

**Setup**

```bash
rm -rf ~/lab/git/d12 && mkdir -p ~/lab/git/d12 && cd ~/lab/git/d12
git init -q -b main
git config user.name lab
git config user.email lab@example.com
printf 'timeout = 30\n' > config.py; git add .; git commit -qm "init"
printf 'timeout = 30\nretries = 3\n' > config.py; git commit -qam "tune retries"
printf 'timeout = 30\nretries = 3\nlegacy_mode = True\n' > config.py; git commit -qam "add cache layer"
echo "docs" > README.md; git add .; git commit -qm "docs"
printf 'timeout = 30\nretries = 3\nlegacy_mode = False\n' > config.py; git commit -qam "adjust defaults"
printf 'timeout = 60\nretries = 3\n' > config.py; git commit -qam "cleanup"
echo "more docs" >> README.md; git commit -qam "docs again"
```

**Task**

Write into `answer.txt` the full hashes (one per line) of the commit that first added `legacy_mode` and the commit that removed it, without reading each diff. Then explain in notes.md why "adjust defaults" did not show up, and which option would show it.

**Check**

```bash
git log -S legacy_mode --format=%H | sort | diff - <(sort answer.txt) && echo ok
```

<details><summary>Hint</summary>

`git log -S <string>` lists commits that change the number of occurrences of the string.

</details>

<details><summary>Solution</summary>

```bash
git log -S legacy_mode --oneline
git log -S legacy_mode --format=%H > answer.txt
git log -G legacy_mode --oneline    # also shows "adjust defaults"
```

Why: `-S` counts occurrences, so changing `True` to `False` keeps the count at one; `-G` matches any added or removed line that fits the regex.

</details>

---

## Phase 3 · Working with others

### D13 · merge conflict  (phase 3, ~10 min)

**Setup**

```bash
rm -rf ~/lab/git/d13 && mkdir -p ~/lab/git/d13 && cd ~/lab/git/d13
git init -q -b main
git config user.name lab
git config user.email lab@example.com
echo "hello" > greeting.txt; git add .; git commit -qm "init"
git switch -q -c en
echo "hello, world" > greeting.txt; git commit -qam "greet the world"
git switch -q main
echo "hello, everyone" > greeting.txt; git commit -qam "greet everyone"
git merge en
```

**Task**

The merge is completed as a merge commit with two parents, and `greeting.txt` contains exactly `hello, world and everyone`.

**Check**

```bash
cat greeting.txt                        # expect: hello, world and everyone
git log -1 --format=%P | wc -w          # expect: 2
grep -c '^<<<<<<<' greeting.txt         # expect: 0
git status --short                      # expect: nothing
```

<details><summary>Hint</summary>

Edit the file to the final text, remove all markers, then `git add` marks it resolved.

</details>

<details><summary>Solution</summary>

```bash
echo "hello, world and everyone" > greeting.txt
git add greeting.txt
git commit --no-edit
```

Why: during a conflict, the index holds three versions (stages 1, 2, 3, see `git ls-files -u`); `git add` collapses them to one.

</details>

### D14 · rebase conflict  (phase 3, ~15 min)

**Setup**

```bash
rm -rf ~/lab/git/d14 && mkdir -p ~/lab/git/d14 && cd ~/lab/git/d14
git init -q -b main
git config user.name lab
git config user.email lab@example.com
echo "color=blue" > app.txt; git add .; git commit -qm "init"
git switch -q -c feature
echo "color=green" > app.txt; git commit -qam "make it green"
echo "feature" > feature.txt; git add .; git commit -qm "add feature file"
git switch -q main
echo "color=red" > app.txt; git commit -qam "make it red"
git switch -q feature
git rebase main
```

**Task**

`feature` sits on top of `main` (linear history), keeps both of its commits, ends with `color=green`, and no rebase is in progress.

**Check**

```bash
git merge-base --is-ancestor main feature && echo linear
git log --format=%s main..feature      # expect: add feature file, make it green
git show feature:app.txt               # expect: color=green
test -d .git/rebase-merge || echo "no rebase in progress"
```

<details><summary>Hint</summary>

During a rebase "ours" is the branch you are rebasing onto and "theirs" is your own commit, the reverse of a merge.

</details>

<details><summary>Solution</summary>

```bash
echo "color=green" > app.txt
git add app.txt
GIT_EDITOR=true git rebase --continue
```

Why: rebase replays each commit and stops on the one that conflicts; `GIT_EDITOR=true` keeps the existing message without opening an editor.

</details>

### D15 · rerere  (phase 3, ~15 min)

**Setup**

```bash
rm -rf ~/lab/git/d15 && mkdir -p ~/lab/git/d15 && cd ~/lab/git/d15
git init -q -b main
git config user.name lab
git config user.email lab@example.com
git config rerere.enabled true
echo "hello" > greeting.txt; git add .; git commit -qm "init"
git switch -q -c en
echo "hello, world" > greeting.txt; git commit -qam "greet the world"
git switch -q main
echo "hello, everyone" > greeting.txt; git commit -qam "greet everyone"
git merge en
```

**Task**

1. Resolve to `hello, world and everyone` and commit the merge.
2. Throw that merge away with `git reset --hard HEAD~1`, run `git merge en` again, and see the conflict resolved without editing.
3. Finish the second merge. End state: one merge commit, file content as in step 1.

**Check**

```bash
cat greeting.txt                         # expect: hello, world and everyone
git log --merges --oneline | wc -l       # expect: 1
ls .git/rr-cache/*/                      # expect: postimage  preimage
```

<details><summary>Hint</summary>

rerere records the resolution when you commit; on the replay, the merge still stops, but the file is already fixed.

</details>

<details><summary>Solution</summary>

```bash
echo "hello, world and everyone" > greeting.txt
git add greeting.txt && git commit --no-edit
git reset --hard HEAD~1
git merge en                        # "Resolved 'greeting.txt' using previous resolution."
cat greeting.txt
git add greeting.txt && git commit --no-edit
```

Why: rerere stores the conflict (preimage) and your fix (postimage) keyed by the conflict's content, and reapplies the fix whenever the same conflict appears.

</details>

### D16 · force-with-lease vs force  (phase 3, ~20 min)

**Setup**

```bash
rm -rf ~/lab/git/d16 && mkdir -p ~/lab/git/d16 && cd ~/lab/git/d16
git init -q --bare -b main remote.git
git clone -q remote.git alice
cd ~/lab/git/d16/alice
git config user.name lab
git config user.email lab@example.com
echo "base" > base.txt; git add .; git commit -qm "base"; git push -q -u origin main
cd ~/lab/git/d16
git clone -q remote.git bob
cd ~/lab/git/d16/bob
git config user.name lab
git config user.email lab@example.com
git switch -q -c feature
echo "one" > bob.txt; git add .; git commit -qm "bob: start feature"
git push -q -u origin feature
cd ~/lab/git/d16/alice
git fetch -q
git switch -q feature
echo "tests" > alice.txt; git add .; git commit -qm "alice: add tests"
git push -q
cd ~/lab/git/d16/bob
echo "two" >> bob.txt; git commit -q -a --amend --no-edit
```

You are Bob. You amended a commit you had already pushed, and you have not fetched since Alice pushed on top of it.

**Task**

1. Try `git push --force-with-lease` and read why it is rejected.
2. Get the remote `feature` to contain your amended commit and Alice's commit, without ever using `--force`.

**Check**

```bash
git -C ../remote.git log --format=%s feature   # expect: alice: add tests, bob: start feature, base
git -C ../remote.git show feature:bob.txt      # expect: one, two
git -C ../remote.git show feature:alice.txt    # expect: tests
```

<details><summary>Hint</summary>

The lease compares the remote with your `origin/feature`; after a fetch it passes, so integrate Alice's work before you push.

</details>

<details><summary>Solution</summary>

```bash
git push --force-with-lease          # rejected (stale info)
git fetch
git log --oneline --graph --all      # see Alice's commit on the old version of yours
git cherry-pick origin/feature
git push --force-with-lease
```

Why: plain `--force` at step 1 would have silently erased Alice's commit; the lease refuses when the remote moved since you last looked. Note that a fetch alone renews the lease, which is why `--force-if-includes` exists.

</details>

---

## Phase 4 · Internals

### D17 · walk the object graph with cat-file  (phase 4, ~15 min)

**Setup**

```bash
rm -rf ~/lab/git/d17 && mkdir -p ~/lab/git/d17 && cd ~/lab/git/d17
git init -q -b main
git config user.name lab
git config user.email lab@example.com
mkdir src
echo "print('hi')" > src/app.txt
echo "readme" > README.md
git add . && git commit -qm "first release"
git tag -a v1 -m "release 1"
```

**Task**

Starting from `cat .git/refs/tags/v1` and using only `git cat-file -t` and `git cat-file -p`, follow the hashes by hand: tag, commit, root tree, `src` tree, `app.txt` blob. Write the five hashes, one per line in that order, into `walk.txt`. Then print the blob's size with `cat-file -s` and compare it with the file.

**Check**

```bash
git rev-parse v1 'v1^{commit}' 'v1^{tree}' v1:src v1:src/app.txt | diff - walk.txt && echo ok
echo "$(git cat-file -s v1:src/app.txt) $(wc -c < src/app.txt)"   # two equal numbers
```

<details><summary>Hint</summary>

`cat-file -p` on a tag shows `object`, on a commit shows `tree`, and on a tree lists entries with their hashes.

</details>

<details><summary>Solution</summary>

```bash
tag=$(cat .git/refs/tags/v1);  git cat-file -t $tag; git cat-file -p $tag
commit=<object line>;          git cat-file -p $commit
tree=<tree line>;              git cat-file -p $tree
src=<hash of src>;             git cat-file -p $src
blob=<hash of app.txt>;        git cat-file -p $blob; git cat-file -s $blob
printf '%s\n' $tag $commit $tree $src $blob > walk.txt
```

Why: everything is content addressed; each object names its children by hash, so the whole snapshot is reachable from one ref.

</details>

### D18 · a commit built only with plumbing  (phase 4, ~20 min)

**Setup**

```bash
rm -rf ~/lab/git/d18 && mkdir -p ~/lab/git/d18 && cd ~/lab/git/d18
git init -q -b main
git config user.name lab
git config user.email lab@example.com
```

**Task**

Without `add`, `commit`, `restore` or `checkout`: `main` has one commit `built by hand` containing `hello.txt` with the content `hello plumbing`, and `git status` is clean.

**Check**

```bash
git log --format=%s                   # expect: built by hand
git show HEAD:hello.txt               # expect: hello plumbing
git cat-file -p 'HEAD^{tree}'         # one entry: 100644 blob ... hello.txt
git status --porcelain                # expect: nothing
```

<details><summary>Hint</summary>

blob (`hash-object -w`), then index (`update-index --add --cacheinfo`), then tree (`write-tree`), then commit (`commit-tree`), then ref (`update-ref`).

</details>

<details><summary>Solution</summary>

```bash
blob=$(echo "hello plumbing" | git hash-object -w --stdin)
git update-index --add --cacheinfo 100644,$blob,hello.txt
tree=$(git write-tree)
commit=$(git commit-tree $tree -m "built by hand")
git update-ref refs/heads/main $commit
git status --short                    # " D hello.txt": in the index, not on disk
git checkout-index -a
```

Why: the porcelain commands are these five steps; the file never existed in the working tree, so `checkout-index` writes it from the index.

</details>

### D19 · loose objects, packs and packed refs  (phase 4, ~15 min)

**Setup**

```bash
rm -rf ~/lab/git/d19 && mkdir -p ~/lab/git/d19 && cd ~/lab/git/d19
git init -q -b main
git config user.name lab
git config user.email lab@example.com
for n in 1 2 3 4 5; do echo "line $n" >> data.txt; git add .; git commit -qm "c$n"; done
```

**Task**

Before touching anything, write in notes.md how many loose objects you expect (count commits, trees and blobs). Then pack the repository so that no loose objects remain, and find where the `main` ref is stored afterwards.

**Check**

```bash
git count-objects -v | grep -E '^(count|in-pack|packs):'   # expect: count: 0, in-pack: 15, packs: 1
ls .git/refs/heads/                                       # expect: empty
grep main .git/packed-refs
git verify-pack -v .git/objects/pack/*.idx | tail -n 2
```

<details><summary>Hint</summary>

Each commit here adds one commit, one tree and one blob. `git gc` packs objects and refs.

</details>

<details><summary>Solution</summary>

```bash
git count-objects -v       # count: 15
find .git/objects -type f | head
git gc
git count-objects -v
cat .git/packed-refs
```

Why: `gc` moves reachable loose objects into one packfile (with deltas) and moves loose refs into `packed-refs`. If you see `.git/reftable/` instead, your git uses the reftable ref backend.

</details>

---

## Phase 5 · Professional setup

### D20 · .gitattributes to normalise CRLF  (phase 5, ~15 min)

**Setup**

```bash
rm -rf ~/lab/git/d20 && mkdir -p ~/lab/git/d20 && cd ~/lab/git/d20
git init -q -b main
git config user.name lab
git config user.email lab@example.com
git config core.autocrlf false
printf 'line one\r\nline two\r\n' > notes.txt
printf '#!/bin/sh\r\necho hi\r\n' > run.sh
git add . && git commit -qm "add files with CRLF"
git ls-files --eol
```

**Task**

A committed `.gitattributes` makes `*.txt` text and `*.sh` text with `eol=lf`. The repository stores LF for both files, and the working-tree copies have LF too (`sh run.sh` prints `hi` cleanly).

**Check**

```bash
git ls-files --eol                       # expect i/lf and w/lf for notes.txt and run.sh
git show HEAD:run.sh | grep -c $'\r'     # expect: 0
sh run.sh                                # expect: hi
git status --short                       # expect: nothing
```

<details><summary>Hint</summary>

Adding attributes changes nothing already stored; `git add --renormalize .` re-cleans tracked files, and files only get rewritten on disk when checked out again.

</details>

<details><summary>Solution</summary>

```bash
printf '* text=auto\n*.txt text\n*.sh text eol=lf\n' > .gitattributes
git add .gitattributes
git add --renormalize .
git commit -m "normalise line endings"
rm notes.txt run.sh
git restore notes.txt run.sh
git ls-files --eol
```

Why: line endings are converted at check-in (clean) and checkout (smudge). Explicit `text` is used because `text=auto` leaves files that are already stored with CRLF alone.

</details>

### D21 · worktree for a hotfix mid-feature  (phase 5, ~15 min)

**Setup**

```bash
rm -rf ~/lab/git/d21 && mkdir -p ~/lab/git/d21/repo && cd ~/lab/git/d21/repo
git init -q -b main
git config user.name lab
git config user.email lab@example.com
echo "v1" > app.txt; git add .; git commit -qm "release"
git switch -q -c feature
echo "half-done" >> app.txt
echo "draft" > feature-notes.txt
```

**Task**

`main` gets a commit `hotfix` adding `fix.txt`, made in a second working tree at `~/lab/git/d21/hotfix`. Your feature work stays untouched (no stash, no commit). Afterwards the extra worktree is removed.

**Check**

```bash
git log --format=%s main            # expect: hotfix, release
git status --short                  # expect: " M app.txt" and "?? feature-notes.txt"
git branch --show-current           # expect: feature
git worktree list | wc -l           # expect: 1
```

<details><summary>Hint</summary>

`git worktree add <path> <branch>` checks a branch out into another directory that shares this repository.

</details>

<details><summary>Solution</summary>

```bash
git worktree add ../hotfix main
cd ../hotfix
echo fixed > fix.txt && git add fix.txt && git commit -m "hotfix"
cd ../repo
git worktree remove ../hotfix
```

Why: worktrees share one object store and ref set but each has its own HEAD, index and files; one branch can be checked out in only one worktree at a time.

</details>

### D22 · the nested (embedded) repo problem  (phase 5, ~20 min)

This is the problem in `D:\AdoptXP\git\` from the plan.

**Setup**

```bash
rm -rf ~/lab/git/d22 && mkdir -p ~/lab/git/d22/outer && cd ~/lab/git/d22/outer
git init -q -b main
git config user.name lab
git config user.email lab@example.com
echo "app" > app.txt
mkdir lib && cd lib
git init -q -b main
git config user.name lab
git config user.email lab@example.com
echo "util" > util.txt; git add .; git commit -qm "lib init"
cd ..
git status
git add .
git commit -qm "add app and lib"
```

Look at what `git status` and `git add .` printed before going on.

**Task**

Part A, observe: run `git ls-files -s` and `git show --stat HEAD`. Note in notes.md what the outer repo stored for `lib` (mode and hash) and why `util.txt` is not in it.

Part B, fix 1 (absorb): `lib/util.txt` is tracked by the outer repo as a normal file, and `lib` is no longer a repository.

Part C, fix 2 (submodule): rerun the setup, then make `lib` a proper submodule whose source is `~/lab/git/d22/lib-upstream`.

**Check**

```bash
# after Part B
git ls-files -s lib         # expect: 100644 ... lib/util.txt
test -d lib/.git || echo "lib is plain files"
# after Part C
git ls-files -s lib         # expect: 160000 ... lib
cat .gitmodules             # [submodule "lib"] with path and url
git submodule status        # one line for lib
```

<details><summary>Hint</summary>

The outer repo stored a gitlink (mode 160000): a commit hash, no files and no URL, so a clone gets an empty `lib`.

</details>

<details><summary>Solution</summary>

```bash
# fix 1: absorb the files
git rm -q --cached lib
rm -rf lib/.git
git add lib
git commit -m "track lib as plain files"

# fix 2: proper submodule (after rerunning the setup)
git rm -q --cached lib
mv lib ../lib-upstream
git -c protocol.file.allow=always submodule add "$HOME/lab/git/d22/lib-upstream" lib
git commit -m "track lib as a submodule"
```

Why: git never tracks a directory that contains its own `.git`; you either remove the inner history (fix 1) or record where it comes from in `.gitmodules` (fix 2). Since git 2.38.1, local-file submodule URLs need `protocol.file.allow=always`.

</details>

### D23 · remove a committed secret with git filter-repo  (phase 5, ~25 min)

**Rotate the secret first.** Once a secret has been pushed, assume it is copied. Revoke and replace it at the provider, then rewrite history. Rewriting only limits future exposure; it cannot recall clones, forks, caches or CI logs.

Install once: `sudo apt install git-filter-repo`.

**Setup**

```bash
rm -rf ~/lab/git/d23 && mkdir -p ~/lab/git/d23/work && cd ~/lab/git/d23/work
git init -q -b main
git config user.name lab
git config user.email lab@example.com
printf 'DEBUG = False\n' > settings.py
git add . && git commit -qm "init"
printf 'DEBUG = False\nAPI_KEY = "lab-fake-9f8e7d6c"\n' > settings.py
printf 'DB_PASSWORD=lab-fake-pass\n' > .env
git add . && git commit -qm "add api client"
printf 'import os\nDEBUG = False\nAPI_KEY = os.environ["API_KEY"]\n' > settings.py
git rm -q .env
echo ".env" > .gitignore
git add . && git commit -qm "read key from env"
echo "docs" > README.md; git add .; git commit -qm "docs"
git log --all -p | grep lab-fake
```

**Task**

In a fresh clone at `~/lab/git/d23/clean`: no commit contains `lab-fake-9f8e7d6c` (replaced by `***REMOVED***`) and `.env` never appears in history. All four commit messages are kept.

**Check**

```bash
cd ~/lab/git/d23/clean
git log --all -p | grep -c lab-fake                  # expect: 0
git log --all --format= --name-only | grep -cx .env  # expect: 0
git show HEAD~2:settings.py                          # API_KEY = "***REMOVED***"
git log --format=%s                                  # docs, read key from env, add api client, init
git -C ../work log --all -p | grep -c lab-fake       # still > 0: the old copy is not cleaned
```

<details><summary>Hint</summary>

filter-repo wants a fresh clone (`git clone --no-local`); combine `--invert-paths --path .env` with `--replace-text <file>`.

</details>

<details><summary>Solution</summary>

```bash
cd ~/lab/git/d23
git clone -q --no-local work clean
printf 'lab-fake-9f8e7d6c\n' > expressions.txt
cd clean
git filter-repo --invert-paths --path .env --replace-text ../expressions.txt
git remote -v              # empty: filter-repo removes origin on purpose
```

Why: every commit after the change gets a new hash, so all collaborators must re-clone; the original repo and any other clone still hold the secret, which is why rotation comes first.

</details>
