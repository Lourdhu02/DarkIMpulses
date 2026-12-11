# Bash · From first prompt to running your own GPU box

Goal: work on any Ubuntu machine from the terminal without looking things up, and script the
jobs an AI engineer does every week: move data, watch resources, run long training jobs, keep a
server patched and locked down.

Lab: Ubuntu 26.04 LTS on WSL2, GNU bash 5.3. Pace: 1 hour a day. Horizon: 9 weeks, 18 files,
8 capstones.

## The three rules

1. **Type every command.** No pasting, no completions from an editor. Tab completion in the
   shell is fine: it is part of the tool.
2. **Read `man` or `--help` before searching.** The answer is on the machine. `man tar`, then
   `/extract`. `tar --help | less`. Search the web only after both failed.
3. **Predict the output first.** Say or write what the command will print, then press Enter.
   A wrong prediction is the most useful thing that happens in the hour.

```mermaid
flowchart LR
  A[Recall yesterday from memory] --> B[Read the next section]
  B --> C[Predict, then type every command]
  C --> D[Do the drills without the answers]
  D --> E[Log it in review.csv]
  E --> F[Weekly capstone]
  F --> G[Quiz: pass at 80]
  G -->|failed| D
  G -->|passed| A
```

## Ubuntu 26.04 is not the Ubuntu in older guides

Ubuntu 26.04 ships `sudo-rs` (a Rust rewrite) as `sudo` and the Rust `uutils` coreutils as
`ls`, `cp`, `du`, `sort`, `stat` and the rest. Everyday flags behave like the GNU tools, but
some rare flags, error messages and output details differ from the GNU documentation and from
older tutorials. When a flag from a guide fails:

```bash
ls --version          # says "uutils coreutils" on this lab
ls --help | less      # the truth for the tool you actually have
sudo --version        # sudo-rs
```

The classic sudo is still installed as `sudo.ws`. `bash`, `grep`, `sed`, `awk`, `find` and `tar`
are still the usual implementations. Write down every difference you hit in `cheatsheet.md`.

## Environment: no assistance

- Work inside `~/lab/<topic>` in WSL. Nothing outside it gets touched unless a drill says so.
- Edit scripts in nvim or VS Code. `.vscode/settings.json` turns suggestions off in this folder.
- Allowed: `man`, `--help`, `help <builtin>`, `apropos`, the handbook files.
- Not allowed while drilling: the drill answers, copy and paste, code generators.

## Folder layout

```text
bash/
  PLAN.md               this file
  README.md             map of the 18 handbook files
  01-files-folders.md ... 18-productivity.md
  CAPSTONES.md          8 capstone specs, one per week
  cheatsheet.md         empty sheet you fill in from memory
  review.csv            the spaced-repetition queue
quiz/banks/bash/        one quiz per handbook file
~/lab/                  (in WSL) your working folders, one per topic
~/lab/capstones/        (in WSL) your capstone scripts, one folder each
```

## The daily hour

| Minutes | Block | Rule |
|---|---|---|
| 0–10 | Recall | Blank terminal, handbook closed. Type yesterday's commands from memory and say what each does. Check only afterwards |
| 10–50 | New | Read one section of the file, predict, type every command, then do the drills by hand. Open an answer only after a real attempt |
| 50–60 | Log | Update `review.csv`. Fill the matching rows of `cheatsheet.md` from memory. Write down one thing that surprised you |

A handbook file takes three days:

| Day | Work |
|---|---|
| 1 | Mental model, the command tables, the first third of the drills |
| 2 | Recipes, gotchas, the rest of the drills |
| 3 | Redo the drills you failed with the file closed, fill the cheatsheet section, take the quiz |

Day 7 of each week is the capstone.

## Spaced repetition

```text
done ──► +1d ──► +3d ──► +7d ──► +14d ──► +30d ──► done
           │       │       │        │        │
           └───────┴── fail ┴────────┴────────┴──► back to +1d
```

A review is ten minutes: pick five drills of that file at random and do them with the file
closed. It **passes** if at least four work on the first try. Anything else resets the file to +1d.

`review.csv` columns:

```text
id,file,first_done,last_review,next_review,step,score
1,01-files-folders,2026-12-11,2026-12-12,2026-12-15,2,5/5
```

`step` is the position on the schedule above (1 = +1d). `score` is drills right out of drills tried.
Reviews replace the 10-minute recall block on the day they are due.

## The nine weeks

Each file is about 3 hours. A file counts as done when its quiz in `quiz/banks/bash/` is passed.

| Week | Days 1–3 | Days 4–6 | Day 7 capstone |
|---|---|---|---|
| 1 | [01 Files & folders](01-files-folders.md) | [02 Text processing](02-text-processing.md) | Dataset triage report |
| 2 | [03 Permissions & users](03-permissions-users.md) | [04 Processes & system](04-processes-system.md) | Shared folder and a process watchdog |
| 3 | [05 Disk & storage](05-disk-storage.md) | [06 Networking](06-networking.md) | Disk and network health report |
| 4 | [07 Packages](07-packages.md) | [08 Shell scripting](08-shell-scripting.md) | Provision a fresh WSL distro from a script |
| 5 | [09 SSH & remote work](09-ssh-remote.md) | [10 Services & scheduling](10-services-scheduling.md) | Backup with rsync, checksums and a timer |
| 6 | [11 Security & firewall](11-security-firewall.md) | [12 Logs & monitoring](12-logs-monitoring.md) | Log rotation on a systemd timer, plus an audit |
| 7 | [13 GPU & CUDA](13-gpu-cuda.md) | [14 Python environments](14-python-envs.md) | Reproducible environment and GPU report |
| 8 | [15 Long-running jobs](15-long-jobs-tmux.md) | [16 Docker](16-docker.md) | GPU job runner with tmux and logging |
| 9 | [17 Git](17-git.md) | [18 Productivity](18-productivity.md) | Final: everything from one repo |

### Week 1 · Files and text

- Files: 01, 02.
- Capstone 1: build a messy dataset tree, then write `triage.sh` that inventories it, archives
  the old part and prints a text report made only with pipes.
- Done when: both quizzes passed, and you can write the "top 10 by count" pipeline cold.

### Week 2 · Permissions and processes

- Files: 03, 04.
- Capstone 2: a group-shared project folder with the right modes, and `watchdog.sh` that keeps
  a job alive and stops it cleanly.
- Done when: you can read any `ls -l` line aloud and say who may do what, and you reach for
  SIGTERM before SIGKILL without thinking.

### Week 3 · Disks and networks

- Files: 05, 06.
- Capstone 3: `health.sh`, one report covering space, inodes, the biggest folders, listeners
  and reachability of a list of endpoints.
- Done when: you can answer "where did the space go" and "which layer failed" with commands, not guesses.

### Week 4 · Packages and scripting

- Files: 07, 08.
- Capstone 4: `provision.sh` takes a fresh Ubuntu WSL distro to your working setup, and can
  run twice without breaking anything.
- Done when: your scripts start with `set -euo pipefail`, quote every expansion, and pass `shellcheck`.

### Week 5 · SSH and services

- Files: 09, 10.
- Capstone 5: `backup.sh` mirrors a folder with rsync, verifies it with checksums, and runs
  nightly from a user timer.
- Done when: you can log in to your own machine with a lab key and a config host, and you can
  write a service and a timer unit from a blank file.

### Week 6 · Security and logs

- Files: 11, 12.
- Capstone 6: `rotate.sh` rotates and compresses your lab logs from a systemd timer, and
  `audit.sh` reports listeners, logins, secrets with loose modes and pending updates.
- Done when: you can show what is listening on the box and explain every line.

### Week 7 · GPU and Python environments

- Files: 13, 14.
- Capstone 7: `mkenv.sh` rebuilds a project environment from a lock file, and `gpureport.sh`
  prints the driver, runtime and device facts or a clear "no GPU" message.
- Done when: you can say which of the three CUDA versions a given command reports.

### Week 8 · Long jobs and containers

- Files: 15, 16.
- Capstone 8: `runjob.sh` starts a training command in a detached tmux session with timestamped
  logs, GPU sampling and a clean stop; the same job also runs from a container image you build.
- Done when: a job you start survives closing the terminal, and you can find its log, PID and state in under a minute.

### Week 9 · Git and productivity

- Files: 17, 18.
- Final: put all eight capstone scripts and your dotfiles in one git repository, add aliases and
  functions you actually use, then rerun capstone 4 from that repository on a fresh distro and
  rerun every acceptance check in `CAPSTONES.md`.
- Last day: fill `cheatsheet.md` from a blank copy in one sitting, with no handbook.
- Done when: a new machine is ready from one clone and one command.

## Capstones

Specs and acceptance checks are in [CAPSTONES.md](CAPSTONES.md). The rules:

- One hour on day 7. If it takes longer, finish it in the next days' "New" block before moving on.
- Write the script from an empty file. Reading your own earlier scripts is allowed; drill answers are not.
- A capstone passes only when every acceptance check passes on a second, clean run.
- Every script: `#!/usr/bin/env bash`, `set -euo pipefail`, a usage message, quoted expansions, no hard-coded home path.

## Quizzes

One bank per file in `quiz/banks/bash/`. Ten questions are drawn per attempt, the pass mark is 80.
Take the quiz on day 3 of the file. A fail sends you back to the drills, not to rereading.
Passing a quiz without studying the file is allowed: that is the test-out path.

## Progress

Files (quiz passed):

- [ ] 01 Files & folders
- [ ] 02 Text processing
- [ ] 03 Permissions & users
- [ ] 04 Processes & system
- [ ] 05 Disk & storage
- [ ] 06 Networking
- [ ] 07 Packages
- [ ] 08 Shell scripting
- [ ] 09 SSH & remote work
- [ ] 10 Services & scheduling
- [ ] 11 Security & firewall
- [ ] 12 Logs & monitoring
- [ ] 13 GPU & CUDA
- [ ] 14 Python environments
- [ ] 15 Long-running jobs
- [ ] 16 Docker
- [ ] 17 Git
- [ ] 18 Productivity

Capstones (all acceptance checks pass):

- [ ] 1 Dataset triage report
- [ ] 2 Shared folder and a process watchdog
- [ ] 3 Disk and network health report
- [ ] 4 Provision a fresh WSL distro from a script
- [ ] 5 Backup with rsync, checksums and a timer
- [ ] 6 Log rotation on a systemd timer, plus an audit
- [ ] 7 Reproducible environment and GPU report
- [ ] 8 GPU job runner with tmux and logging

Finish:

- [ ] All 18 files past their +14 day review
- [ ] `cheatsheet.md` filled from memory in one sitting
- [ ] Final: fresh distro provisioned from your own repository
