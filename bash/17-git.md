# 17 · Git

Use git from the terminal every day: commit in small steps, branch, sync with a remote, and undo mistakes.

## Mental model

Git moves snapshots between four places. Most commands just move changes one step left or right.

```mermaid
flowchart LR
  W[Working tree: files you edit] -- git add --> S[Staging area: next commit]
  S -- git commit --> R[Local repo: .git history]
  R -- git push --> O[Remote: origin on GitHub]
  O -- git fetch --> R
  R -- git switch / restore --> W
  S -- git restore --staged --> W
```

- A **commit** is a full snapshot plus a pointer to its parent(s). History is a graph, not a list.
- A **branch** is a movable name pointing at one commit. `HEAD` is where you are now.
- `origin/main` is your local copy of where the remote's `main` was at the last `fetch`.
- Almost nothing is truly lost once committed: the **reflog** records every place `HEAD` has been.

```text
            C---D        feature   (git switch -c feature; two commits)
           /
  A---B---E---F          main      (others pushed E, F)
              ^
             HEAD

merge:   A---B---E---F---M          M has two parents (C-D and F)
              \         /
               C-------D

rebase:  A---B---E---F---C'---D'    C, D replayed on top of F as new commits
```

Git version on Ubuntu 26.04: 2.53. Older tutorials use `checkout` for everything; this file uses
`switch` (branches) and `restore` (files), which split that job in two.

## Commands

### Setup (once per machine)

| Command | What it does |
|---|---|
| `git config --global user.name "Name"` | Name stamped on your commits |
| `git config --global user.email "you@example.com"` | Email stamped on your commits |
| `git config --global init.defaultBranch main` | New repos start on `main` |
| `git config --global core.editor nvim` | Editor for commit messages and rebase |
| `git config --global pull.rebase true` | `git pull` rebases instead of merging |
| `git config --global --list` | Show settings (stored in `~/.gitconfig`) |

### Start and inspect

| Command | What it does |
|---|---|
| `git init` | New repo in the current folder |
| `git clone URL [DIR]` | Copy a remote repo: `git clone git@github.com:me/proj.git` |
| `git status -sb` | Short status with branch and ahead/behind counts |
| `git log --oneline --graph --all` | Compact history graph of all branches |
| `git log -p FILE` | History of one file with diffs |
| `git show COMMIT` | One commit's message and diff: `git show HEAD~1` |
| `git diff` | Working tree vs staging (unstaged changes) |
| `git diff --staged` | Staging vs last commit (what will be committed) |
| `git blame FILE` | Who last changed each line |

### Record

| Command | What it does |
|---|---|
| `git add FILE` / `git add .` | Stage a file / everything under here |
| `git add -p` | Stage hunk by hunk, answering y/n/s(plit)/q |
| `git commit -m "msg"` | Commit staged changes |
| `git commit --amend` | Replace the last commit (message and/or content). Unpushed only |
| `git restore FILE` | Discard unstaged edits to FILE (gone for good) |
| `git restore --staged FILE` | Unstage, keep the edits |
| `git rm --cached FILE` | Stop tracking but keep the file on disk |
| `git mv OLD NEW` | Rename and stage the rename |

### Branch and combine

| Command | What it does |
|---|---|
| `git branch` / `git branch -a` | Local branches / plus remote-tracking ones |
| `git switch NAME` | Move to a branch |
| `git switch -c NAME` | Create and move: `git switch -c exp/lr-sweep` |
| `git merge NAME` | Merge NAME into the current branch |
| `git rebase main` | Replay current branch's commits on top of `main` |
| `git rebase --continue` / `--abort` | After fixing conflicts / give up and restore |
| `git branch -d NAME` | Delete a merged branch (`-D` forces) |
| `git stash` / `git stash pop` | Shelve uncommitted changes / bring them back |
| `git stash list` | Show stashes |

### Remote

| Command | What it does |
|---|---|
| `git remote -v` | List remotes and URLs |
| `git remote add origin URL` | Connect a local repo to a remote |
| `git fetch` | Download remote commits; changes nothing you are working on |
| `git pull --rebase` | Fetch, then rebase your local commits on top |
| `git push -u origin main` | Push and set upstream (later just `git push`) |
| `git push --force-with-lease` | Overwrite remote branch only if nobody else pushed meanwhile |
| `git tag -a v0.1 -m "msg"` | Annotated tag on HEAD |
| `git push origin v0.1` | Tags are not pushed by default |

### Undo

| Command | What it does |
|---|---|
| `git reset --soft HEAD~1` | Undo last commit, keep changes staged |
| `git reset --mixed HEAD~1` | Undo last commit, keep changes unstaged (default) |
| `git reset --hard HEAD~1` | Undo last commit and delete its changes and all uncommitted work |
| `git revert COMMIT` | New commit that undoes COMMIT. Safe on shared branches |
| `git reflog` | Every position HEAD has had; find "lost" commits here |

### GitHub CLI and LFS (not installed by default)

`sudo apt install gh git-lfs` (Ubuntu 26.04 ships gh 2.46 and git-lfs 3.7).

| Command | What it does |
|---|---|
| `gh auth login` | Log in to GitHub (browser or token), sets up git credentials |
| `gh repo create NAME --private --source=. --push` | Create a repo from the current folder and push |
| `gh repo clone OWNER/REPO` | Clone without typing the URL |
| `gh pr create --fill` | Open a PR from the current branch using commit messages |
| `gh pr list` / `gh pr checkout N` | List PRs / check one out locally |
| `git lfs install` | Enable LFS hooks for your user (once) |
| `git lfs track "*.safetensors"` | Store matching files in LFS (writes `.gitattributes`) |
| `git lfs ls-files` | Files currently stored via LFS |

## Recipes

### First-time setup

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
git config --global init.defaultBranch main
git config --global core.editor nvim
git config --global pull.rebase true
```

Use the email your GitHub account knows, or the commits are not linked to you.

### A .gitignore for an ML project

```bash
cat > .gitignore <<'EOF'
.venv/
__pycache__/
*.pyc
.env
data/
outputs/
wandb/
*.pt
*.ckpt
*.safetensors
.ipynb_checkpoints/
EOF
git add .gitignore && git commit -m "Add gitignore"
```

Commit this before the first `git add .`; ignoring a file does not untrack one already committed.

### New project to GitHub in one go

```bash
mkdir -p ~/projects/tiny-llm && cd ~/projects/tiny-llm
git init
echo "# tiny-llm" > README.md
git add . && git commit -m "Initial commit"
gh repo create tiny-llm --private --source=. --push
```

Without `gh`: create the empty repo on the website, then `git remote add origin URL` and `git push -u origin main`.

### Feature branch and pull request

```bash
git switch main && git pull
git switch -c exp/cosine-lr
# edit, then
git add -p && git commit -m "Use cosine LR schedule"
git push -u origin exp/cosine-lr
gh pr create --fill
```

`add -p` makes you read every change, which catches debug prints and stray edits.

### Update your branch with the latest main

```bash
git fetch
git rebase origin/main        # fix conflicts, git add, git rebase --continue
git push --force-with-lease   # only because this branch is yours alone
```

Rebase rewrites commit IDs. Never rebase a branch others have pulled; use `git merge origin/main` there.

### Park work to fix something urgent

```bash
git stash push -m "half-done eval script"
git switch main && git switch -c hotfix/tokenizer
# fix, commit, push
git switch -
git stash pop
```

`git switch -` returns to the previous branch, like `cd -`.

### Recover from a bad reset

```bash
git reset --hard HEAD~3       # oops
git reflog | head             # find the commit before the reset, e.g. a1b2c3d
git reset --hard a1b2c3d
```

Commits stay in the reflog for about 90 days. Uncommitted work deleted by `--hard` is not in it.

### Large model files with Git LFS

```bash
git lfs install
git lfs track "*.safetensors" "*.pt"
git add .gitattributes model/adapter.safetensors
git commit -m "Add LoRA adapter"
git push
```

Commit `.gitattributes` first so the pattern applies; for many GB of weights, use the Hugging Face Hub instead.

## Gotchas

- `git add .` right after `git init` in a project with `data/` or `.venv/` commits gigabytes. Write
  `.gitignore` first. Removing a big file in a later commit does not shrink history.
- Never commit `.env` or tokens. If you did and pushed, rotate the secret; rewriting history is not enough.
- `git reset --hard` and `git restore FILE` delete uncommitted work without asking. Run
  `git stash` first if unsure.
- `--amend`, `rebase`, and `reset` rewrite history. Fine on unpushed commits; on pushed shared
  branches they force everyone else to repair their clones.
- `git push --force` overwrites others' work. Use `--force-with-lease`, and only on your branches.
- A detached HEAD (after `git switch --detach` or checking out a tag) is fine for looking; create
  a branch with `git switch -c NAME` before committing.
- `git pull` with diverged branches and no `pull.rebase` setting stops and asks you to choose. Set it once.
- Line endings: editing a WSL repo from Windows tools can turn LF into CRLF. Keep repos under `~`,
  not `/mnt/c`, and set `git config --global core.autocrlf input` on Linux.
- Notebooks (`.ipynb`) diff badly because outputs are stored in the file. Clear outputs before committing.

## Drills

Sandbox: `mkdir -p ~/lab/git && cd ~/lab/git`. Drills use repo-local config so `~/.gitconfig` is untouched.

1. Create repo `r1`, set a local name and email, commit a `README.md`. Show the log in one line.
<details><summary>Answer</summary>

```bash
git init -b main r1 && cd r1
git config user.name "Lab"; git config user.email "lab@example.com"
echo "# r1" > README.md && git add README.md && git commit -m "Initial commit"
git log --oneline
```
</details>

2. Change `README.md` and create `notes.txt`. Before committing, show short status, the unstaged
   diff, and then the staged diff after staging only README.
<details><summary>Answer</summary>

```bash
echo "more" >> README.md; echo "n" > notes.txt
git status -sb
git diff
git add README.md && git diff --staged
```
</details>

3. Unstage `README.md` without losing the edit, then discard the edit completely.
<details><summary>Answer</summary>

```bash
git restore --staged README.md
git restore README.md
git status -sb
```
</details>

4. Add a `.gitignore` that ignores `data/`, `*.pt`, `.venv/`, `.env`. Create one of each and prove git ignores them.
<details><summary>Answer</summary>

```bash
printf 'data/\n*.pt\n.venv/\n.env\n' > .gitignore
mkdir -p data .venv && touch data/x.csv model.pt .venv/a .env
git status -s
git check-ignore -v model.pt data/x.csv
git add .gitignore notes.txt && git commit -m "Ignore ML artifacts"
```
</details>

5. Edit two separate parts of a file, then use `git add -p` to commit only the first change.
<details><summary>Answer</summary>

```bash
seq 1 30 > nums.txt && git add nums.txt && git commit -m "nums"
sed -i '2s/.*/TWO/; 28s/.*/TWENTY-EIGHT/' nums.txt
git add -p nums.txt      # y for first hunk, n for second
git commit -m "Change line 2"; git diff
```
</details>

6. Create branch `feature`, make two commits, switch back to `main`, make one commit, and show the graph.
<details><summary>Answer</summary>

```bash
git commit -am "Change line 28"
git switch -c feature
echo a > a.txt && git add a.txt && git commit -m "a"
echo b > b.txt && git add b.txt && git commit -m "b"
git switch main
echo m > m.txt && git add m.txt && git commit -m "m"
git log --oneline --graph --all
```
</details>

7. Copy the repo (`cp -r r1 r1-rebase`). In `r1`, merge `feature` into `main`. In the copy, rebase
   `feature` onto `main`. Compare both graphs.
<details><summary>Answer</summary>

```bash
cd .. && cp -r r1 r1-rebase
cd r1 && git merge feature -m "Merge feature" && git log --oneline --graph --all
cd ../r1-rebase && git switch feature && git rebase main && git log --oneline --graph --all
```
</details>

8. Create a merge conflict on purpose (same line changed on two branches) and resolve it.
<details><summary>Answer</summary>

```bash
cd ~/lab/git/r1
git switch -c c1 && sed -i '1s/.*/from c1/' nums.txt && git commit -am "c1"
git switch main && sed -i '1s/.*/from main/' nums.txt && git commit -am "main"
git merge c1             # CONFLICT
nvim nums.txt            # keep what you want, remove <<< === >>> markers
git add nums.txt && git commit --no-edit
```
</details>

9. Make an uncommitted edit, stash it with a message, check the tree is clean, then pop it back.
<details><summary>Answer</summary>

```bash
echo wip >> README.md
git stash push -m "wip readme"
git status -s; git stash list
git stash pop
```
</details>

10. Fix the message of the last commit with `--amend`, then use `reset --soft` to undo it while keeping the changes staged.
<details><summary>Answer</summary>

```bash
git commit -am "typo mesage"
git commit --amend -m "Fix message"
git reset --soft HEAD~1
git status -s
```
</details>

11. Run `git reset --hard HEAD~2`, then recover the lost commits using the reflog.
<details><summary>Answer</summary>

```bash
git commit -m "Re-commit"
git log --oneline | head -3
git reset --hard HEAD~2
git reflog | head -5
git reset --hard HEAD@{1}
git log --oneline | head -3
```
</details>

12. Create a bare repo `remote.git` as a fake remote. Add it as `origin`, push `main` with upstream,
    clone it to `r2`, commit there, push, then `pull --rebase` in `r1`.
<details><summary>Answer</summary>

```bash
cd ~/lab/git && git init --bare -b main remote.git
cd r1 && git remote add origin ~/lab/git/remote.git && git push -u origin main && git remote -v
cd .. && git clone remote.git r2 && cd r2
git config user.name "Lab2"; git config user.email "lab2@example.com"
echo r2 > r2.txt && git add r2.txt && git commit -m "from r2" && git push
cd ../r1 && git pull --rebase && git log --oneline -3
```
</details>

13. Tag the current commit as `v0.1` with a message and push the tag to the fake remote.
<details><summary>Answer</summary>

```bash
git tag -a v0.1 -m "First lab release"
git push origin v0.1
git ls-remote --tags origin
```
</details>

## Next

→ [18 · Productivity](18-productivity.md)
