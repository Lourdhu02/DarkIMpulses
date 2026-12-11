# Linux from the terminal

A hands-on handbook for working on Ubuntu through bash: files, text, processes, disks,
networks, servers, security, and the day-to-day of AI/ML work on GPU machines.

Target: Ubuntu 26.04 LTS on WSL2, GNU bash 5.3. The same commands work on a cloud Ubuntu server.

## Start

```bash
wsl                 # from PowerShell: open Ubuntu
cd ~ && mkdir -p lab
```

Every drill runs inside `~/lab/<topic>`. Nothing outside it gets touched.

## Map

```mermaid
flowchart LR
  A[Core] --> B[Servers & security] --> C[AI / ML] --> D[Dev workflow]
```

| Part | # | File | You'll be able to |
|---|---|---|---|
| Core | 01 | [Files & folders](01-files-folders.md) | Move, find, copy, link, archive |
| | 02 | [Text processing](02-text-processing.md) | grep, sed, awk, sort, pipes |
| | 03 | [Permissions & users](03-permissions-users.md) | chmod, chown, sudo, groups |
| | 04 | [Processes & system](04-processes-system.md) | ps, top, kill, signals, jobs |
| | 05 | [Disk & storage](05-disk-storage.md) | df, du, mounts, partitions |
| | 06 | [Networking](06-networking.md) | ip, ss, curl, dig, ports |
| | 07 | [Packages](07-packages.md) | apt, dpkg, snap, PATH |
| | 08 | [Shell scripting](08-shell-scripting.md) | Variables, loops, functions, safe scripts |
| Servers & security | 09 | [SSH & remote work](09-ssh-remote.md) | Keys, config, scp, rsync, tunnels |
| | 10 | [Services & scheduling](10-services-scheduling.md) | systemd, journalctl, cron, timers |
| | 11 | [Security & firewall](11-security-firewall.md) | ufw, hardening, fail2ban, updates |
| | 12 | [Logs & monitoring](12-logs-monitoring.md) | Reading logs, resource watching |
| AI / ML | 13 | [GPU & CUDA](13-gpu-cuda.md) | nvidia-smi, drivers, CUDA in WSL |
| | 14 | [Python environments](14-python-envs.md) | venv, uv, conda, model downloads |
| | 15 | [Long-running jobs](15-long-jobs-tmux.md) | tmux, nohup, surviving disconnects |
| | 16 | [Docker](16-docker.md) | Images, containers, GPU containers |
| Dev workflow | 17 | [Git](17-git.md) | Daily git from the terminal |
| | 18 | [Productivity](18-productivity.md) | Aliases, dotfiles, fzf, rg, zoxide |

## How each file works

```text
Mental model  →  Commands  →  Recipes  →  Gotchas  →  Drills
  the idea        tables       real tasks   mistakes    you type it
```

## Rules for practice

1. Type every command. Don't paste.
2. Predict the output before pressing Enter.
3. Use `man <command>` or `<command> --help` before searching the web.
4. Try each drill before you open its answer.
5. Two files a week at 1 hour a day: follow [PLAN.md](PLAN.md).

## Course

| File | What it is |
|---|---|
| [PLAN.md](PLAN.md) | The 9-week schedule, the daily hour, the progress checklist |
| [CAPSTONES.md](CAPSTONES.md) | Eight weekly projects with acceptance checks |
| [cheatsheet.md](cheatsheet.md) | An empty sheet you fill in from memory |
| [review.csv](review.csv) | The spaced-repetition queue |
| `../quiz/banks/bash/` | One quiz per file; a file is done when its quiz is passed |
