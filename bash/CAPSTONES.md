# Capstones

Eight small projects, one at the end of each of weeks 1 to 8 (see [PLAN.md](PLAN.md)). Each one
combines the two files of its week with everything before it.

Rules for all of them:

- Work in `~/lab/capstones/NN-name/`. Scripts are written from an empty file.
- Every script starts with `#!/usr/bin/env bash` and `set -euo pipefail`, prints a usage message
  on `-h` or on bad arguments (exit code 2), quotes every expansion, and holds no hard-coded
  home path.
- A script must be safe to run twice. The second run must not fail and must not duplicate work.
- The acceptance checks are commands. Run them yourself; each one must print what the comment
  says or exit 0. A capstone passes when all of them pass on a second, clean run.
- `shellcheck script.sh` prints nothing (from week 4 on; go back and fix the earlier ones then).
- No solutions are given. If you are stuck, the handbook file named in "Uses" has every piece.

```mermaid
flowchart LR
  C1[1 Triage] --> C2[2 Share + watchdog] --> C3[3 Health report] --> C4[4 Provision]
  C4 --> C5[5 Backup] --> C6[6 Rotate + audit] --> C7[7 Env + GPU report] --> C8[8 Job runner]
  C8 --> F[Final: all from one repo]
```

## 1 · Dataset triage report

Week 1. Uses: 01, 02.

Someone left you a messy dataset folder. Inventory it, archive the stale part, and report.

Requirements:

1. `mkdata.sh DIR` builds the test tree under `DIR`: `raw/` with 40 CSV files
   `part_00.csv` to `part_39.csv`, each with a header `id,label,score` and 50 data rows;
   `raw/old/` with 10 more CSV files whose modification time is 30 days ago; `tmp/` with 5
   empty `.tmp` files; one file whose name contains a space; one symlink `latest` pointing to
   the newest part with a relative target.
2. `triage.sh DIR` prints a report to stdout with these sections, in this order: file count per
   extension; the 5 largest files with human sizes; the total number of data rows across all
   CSV files (headers not counted); the count of rows per `label`, most frequent first; the
   list of empty files; the list of broken symlinks.
3. `triage.sh -a DIR` also packs every file older than 14 days into
   `DIR/archive/old-YYYY-MM-DD.tar.gz`, verifies the archive lists the same number of files,
   and only then deletes the originals.
4. Nothing outside `DIR` is read or written. File names with spaces are handled.
5. Diagnostics go to stderr, the report to stdout.

Acceptance checks:

```bash
cd ~/lab/capstones/01-triage
./mkdata.sh "$PWD/ds" && ./mkdata.sh "$PWD/ds"                 # second run does not fail
find ds/raw -name '*.csv' | wc -l                              # 50
./triage.sh ds > report.txt 2> err.txt; echo $?                # 0
grep -c . err.txt                                              # 0
grep -E '^ *2500$|rows.*2500' report.txt                       # total data rows: 2500
./triage.sh -a ds >/dev/null && tar -tzf ds/archive/old-*.tar.gz | grep -c '\.csv$'   # 10
find ds/raw/old -name '*.csv' | wc -l                          # 0
./triage.sh -a ds >/dev/null; echo $?                          # 0, nothing left to archive
./triage.sh 2>/dev/null; echo $?                               # 2
readlink ds/latest | grep -c '^/'                              # 0, the target is relative
```

## 2 · Shared folder and a process watchdog

Week 2. Uses: 03, 04.

Two parts: a project folder a group can share safely, and a script that supervises a job.

Requirements:

1. `mkshare.sh DIR` creates `DIR` so that: the directory has the setgid bit and mode `2770`;
   `DIR/secrets/` is `700`; `DIR/secrets/token.env` is created `600` from birth (no moment
   when it is readable by others); `DIR/drop/` is world-writable with the sticky bit;
   `DIR/bin/` holds an executable `hello` that prints `hello`.
2. `mkshare.sh --check DIR` prints one line per path with symbolic mode, octal mode and
   `owner:group`, and exits 1 if any mode differs from the list above.
3. `watchdog.sh -n NAME -- CMD [ARGS...]` starts `CMD` in the background with stdin from
   `/dev/null`, writes its PID to `NAME.pid` and its output to `NAME.log`, and restarts it if
   it exits with a non-zero status, at most 3 times. A zero exit ends the watchdog with 0.
4. On SIGTERM or SIGINT the watchdog sends SIGTERM to the child, waits up to 5 seconds, sends
   SIGKILL only if the child is still alive, removes `NAME.pid`, and exits.
5. `watchdog.sh -s NAME` prints `running PID` or `stopped`, using the PID file and `kill -0`.

Acceptance checks:

```bash
cd ~/lab/capstones/02-share
./mkshare.sh "$PWD/proj" && ./mkshare.sh "$PWD/proj"
stat -c '%a' proj proj/secrets proj/secrets/token.env proj/drop | paste -sd' '   # 2770 700 600 1777
./mkshare.sh --check proj; echo $?                             # 0
chmod 644 proj/secrets/token.env; ./mkshare.sh --check proj; echo $?   # 1
PATH="$PWD/proj/bin:$PATH" hello                               # hello
./watchdog.sh -n ok -- true; echo $?                           # 0
./watchdog.sh -n bad -- false; echo $?; grep -ci restart bad.log   # non-zero, then 3
./watchdog.sh -n long -- sleep 300 & sleep 1
./watchdog.sh -s long                                          # running <pid>
kill %1; sleep 1; ./watchdog.sh -s long; pgrep -f 'sleep 300' || echo gone   # stopped, gone
ls long.pid 2>/dev/null | wc -l                                # 0
```

## 3 · Disk and network health report

Week 3. Uses: 05, 06, and 02 for the formatting.

One command that answers "is this box healthy" for storage and network.

Requirements:

1. `health.sh` prints four sections: `DISK`, `INODES`, `LISTEN`, `REACH`.
2. `DISK`: every real filesystem (no tmpfs, no squashfs) with use percent; a line is marked
   `WARN` when use is at or above a threshold given by `-t PERCENT` (default 80).
3. `INODES`: the same for inode use.
4. `-d DIR` adds the five largest immediate subfolders of `DIR`, largest first, staying on one filesystem.
5. `LISTEN`: every listening TCP socket with address and port; a line is marked `PUBLIC` when
   the address is not loopback.
6. `REACH`: for each `host:port` line in the file given by `-e FILE`, print `open`, `refused` or
   `timeout` with a 2 second limit; for each `http://` or `https://` line, print the status code.
7. Exit code: 0 when nothing is marked `WARN` and every endpoint is `open` or `2xx`, else 1.
8. The script needs no sudo and must work when no endpoint file is given.

Acceptance checks:

```bash
cd ~/lab/capstones/03-health
./health.sh > out.txt; echo $?                                 # 0 on a healthy box
grep -cE '^(DISK|INODES|LISTEN|REACH)' out.txt                 # 4
./health.sh -t 1 >/dev/null; echo $?                           # 1, everything is above 1 percent
python3 -m http.server 8123 --bind 127.0.0.1 >/dev/null 2>&1 & sleep 1
printf '127.0.0.1:8123\n127.0.0.1:8124\nhttp://127.0.0.1:8123/\nhttp://127.0.0.1:8123/missing\n' > ep.txt
./health.sh -e ep.txt | grep -A5 '^REACH'                      # open, refused, 200, 404
./health.sh -e ep.txt >/dev/null; echo $?                      # 1
./health.sh | grep 8123 | grep -c PUBLIC                       # 0, it is bound to loopback
kill %1
./health.sh -d ~/lab | grep -c capstones                       # 1 or more
./health.sh -x 2>/dev/null; echo $?                            # 2
```

## 4 · Provision a fresh WSL distro from a script

Week 4. Uses: 07, 08, and 03 for sudo.

Take a brand-new Ubuntu distro to your working setup with one script that is safe to rerun.

Requirements:

1. `provision.sh` reads the package list from `packages.txt` (one name per line, `#` comments
   and blank lines ignored) and installs only the packages that are missing. The list holds at
   least `jq`, `tree` and `shellcheck`; `bin/` holds at least a script `hello-lab`.
2. `apt update` runs at most once per day: skip it when the package lists are younger than 24 hours.
3. It creates `~/lab`, `~/.local/bin` and `~/.ssh` (mode 700), and installs every file in
   `bin/` into `~/.local/bin` with mode 755.
4. It appends a marked block to `~/.bashrc` (between `# >>> lab >>>` and `# <<< lab <<<`) that
   puts `~/.local/bin` on `PATH`; rerunning never duplicates the block.
5. `-n` is a dry run: print every action, change nothing, and need no sudo.
6. It refuses to run as root, checks that it is on Ubuntu using `/etc/os-release`, and prints
   which implementation of `sudo` and of `ls` the machine has.
7. Every step logs one line with a timestamp to stderr and to `~/lab/provision.log`. A failing
   step stops the script with the failing line number in the message.
8. Test it on a throwaway distro, not your main one. From PowerShell:
   `wsl --install -d Ubuntu-26.04 --name labtest`, and afterwards `wsl --unregister labtest`.

Acceptance checks (inside the throwaway distro):

```bash
cd ~/lab/capstones/04-provision
shellcheck provision.sh; echo $?                               # 0
./provision.sh -n; echo $?                                     # 0, prints the plan
dpkg -l | grep -cE '^ii +(jq|tree|shellcheck) '                # 0 before the real run
./provision.sh; echo $?                                        # 0
for p in $(grep -v '^#' packages.txt); do dpkg -s "$p" >/dev/null 2>&1 || echo "missing $p"; done   # prints nothing
./provision.sh 2>&1 | grep -ci 'apt.* install'                 # 0 on the second run: nothing to install
grep -c '# >>> lab >>>' ~/.bashrc                              # 1, also after the second run
stat -c '%a' ~/.ssh                                            # 700
bash -lc 'command -v hello-lab'                                # a path under ~/.local/bin
sudo ./provision.sh; echo $?                                   # non-zero: refuses to run as root
wc -l < ~/lab/provision.log                                    # greater than 0
```

## 5 · Backup with rsync, checksums and a timer

Week 5. Uses: 09, 10, and 11 for checksums.

Mirror a folder, prove the copy is intact, and make it happen every night without you.

Requirements:

1. `backup.sh SRC DEST` mirrors `SRC` into `DEST/current/` with rsync, preserving times and
   permissions, deleting files that disappeared from `SRC`.
2. Before deleting anything in `DEST` it prints what a dry run would delete; with more than
   `-m N` deletions (default 20) it stops and exits 3 unless `-f` is given.
3. After the copy it writes `DEST/SHA256SUMS` for every file in `current/` and verifies it.
   `backup.sh --verify DEST` only verifies and exits non-zero if any file fails.
4. `DEST` may be a remote in the form `host:path` using a host from an SSH config; test it
   against your own machine with the lab key from file 09.
5. A lock prevents two runs at once: the second run exits 4 immediately.
6. `backup.service` (oneshot) and `backup.timer` (daily at 02:30, `Persistent=true`) are user
   units that call the script by absolute path. Output goes to the journal.
7. The last line of every run is `backup ok files=N bytes=N seconds=N` or `backup FAILED reason=...`.

Acceptance checks:

```bash
cd ~/lab/capstones/05-backup
mkdir -p src && for i in $(seq 1 30); do echo "file $i" > "src/f$i.txt"; done
./backup.sh src dst | tail -1                                  # backup ok files=30 ...
diff -r src dst/current; echo $?                               # 0
./backup.sh --verify dst; echo $?                              # 0
echo tampered >> dst/current/f7.txt; ./backup.sh --verify dst; echo $?   # non-zero, names f7.txt
./backup.sh src dst >/dev/null; ./backup.sh --verify dst; echo $?        # 0 again
rm src/f1.txt src/f2.txt; ./backup.sh src dst | grep -c 'deleting'       # 2
rm src/f*.txt; ./backup.sh src dst; echo $?                    # 3, too many deletions
./backup.sh -f src dst; echo $?                                # 0
systemd-analyze verify --user backup.service backup.timer; echo $?       # 0
systemctl --user link "$PWD/backup.service" "$PWD/backup.timer" && systemctl --user start backup.timer
systemctl --user list-timers backup.timer --no-pager | grep -c '02:30'   # 1
systemctl --user start backup.service; journalctl --user -u backup -n 1 --no-pager -o cat   # backup ok ...
systemctl --user stop backup.timer; systemctl --user disable backup.timer backup.service
```

## 6 · Log rotation on a systemd timer, plus an audit

Week 6. Uses: 12, 11, 10.

Keep experiment logs from eating the disk, and get a one-page security picture of the box.

Requirements:

1. `rotate.sh DIR` rotates every `*.log` in `DIR` that is larger than `-s SIZE` (default 1M):
   `app.log` becomes `app.log.1`, older copies shift up, and everything from `.2` on is
   gzip-compressed. At most `-k N` old copies are kept (default 5).
2. The live file is truncated in place, not removed, so a process that holds it open keeps
   writing to the same file. Lines written during the rotation must not be lost from both files.
3. Write the rotation logic yourself; do not call `logrotate`. Afterwards write the equivalent
   `logrotate` config in `rotate.conf` and compare the behaviour.
4. `rotate.service` and `rotate.timer` are user units: every 15 minutes, logging one summary
   line to the journal with tag `rotate` (`rotated=N kept=N removed=N`).
5. `audit.sh` prints: listeners that are not on loopback; today's sessions opened for your user;
   the last 10 sudo commands if readable; files under a given directory named `.env`, `*.pem`
   or `id_*` whose mode allows group or other access; whether unattended upgrades are on;
   whether a reboot is pending.
6. `audit.sh` exits 1 when it finds a public listener or a loose secret, else 0. It needs no sudo
   and must say `skipped (needs sudo)` for the parts it cannot read.

Acceptance checks:

```bash
cd ~/lab/capstones/06-rotate
mkdir -p logs && seq 1 200000 > logs/app.log && echo small > logs/tiny.log
./rotate.sh logs; ls logs | paste -sd' '                       # app.log app.log.1 tiny.log
stat -c '%s' logs/app.log                                      # 0
( while true; do date >> logs/app.log; sleep 0.1; done ) & w=$!
for i in 1 2 3; do head -c 2M /dev/urandom | base64 >> logs/app.log; ./rotate.sh logs; done; kill $w
ls logs/app.log.* | paste -sd' '                               # app.log.1 app.log.2.gz app.log.3.gz app.log.4.gz
./rotate.sh -k 2 logs; ls logs/app.log.* | wc -l               # 2 at most
gzip -t logs/*.gz; echo $?                                     # 0
systemd-analyze calendar '*:0/15' | grep -c 'Next elapse'      # 1
systemctl --user link "$PWD/rotate.service" "$PWD/rotate.timer" && systemctl --user start rotate.service
journalctl --user -t rotate -n 1 --no-pager -o cat             # rotated=... kept=... removed=...
systemctl --user disable rotate.timer rotate.service
mkdir -p t && (umask 077; echo K=1 > t/.env); ./audit.sh t; echo $?   # 0
chmod 644 t/.env; ./audit.sh t | grep -c '\.env'; ./audit.sh t; echo $?   # 1, then exit 1
```

## 7 · Reproducible environment and GPU report

Week 7. Uses: 13, 14, and 08.

Rebuild a project's Python environment from its lock file on any machine, and state plainly
what GPU stack the machine has.

Requirements:

1. `mkenv.sh PROJECT_DIR` creates `PROJECT_DIR/.venv` from the lock it finds, in this order:
   `uv.lock` (with `uv sync`), else `requirements.txt` (with `python3 -m venv` and
   `python -m pip`). With neither, exit 2 with a message.
2. It never installs into the system Python, never uses sudo, and never activates anything:
   every call uses the environment's interpreter by path.
3. If `.venv` exists but its interpreter is broken (the folder was moved), it deletes and recreates it.
4. `-c DIR` sets the pip, uv and Hugging Face cache locations to subfolders of `DIR` for this run.
5. At the end it prints the interpreter path, the Python version and the number of installed
   packages, and writes `PROJECT_DIR/env.lock.txt` with the frozen versions.
6. `gpureport.sh` prints `driver`, `max_cuda`, one line per GPU (index, name, memory used and
   total) and, when a path to a Python interpreter is given with `-p`, `torch`, `torch_cuda` and
   `cuda_available`. Without an NVIDIA driver it prints `no NVIDIA driver` and exits 1.
7. `gpureport.sh -w PERCENT` exits 3 when any GPU's memory use is above that percent.
   The parsing must also work on the fake CSV from file 13, drill 3, given with `-f FILE`.

Acceptance checks:

```bash
cd ~/lab/capstones/07-env
mkdir -p p1 && echo 'requests' > p1/requirements.txt
./mkenv.sh p1 | tail -3                                        # interpreter path, version, package count
p1/.venv/bin/python -c 'import requests, sys; print(sys.prefix)'   # .../p1/.venv
./mkenv.sh p1; echo $?                                         # 0, fast: nothing to do
mv p1 p2 && ./mkenv.sh p2 && p2/.venv/bin/python -c 'import requests'; echo $?   # 0, rebuilt
mkdir -p empty && ./mkenv.sh empty; echo $?                    # 2
./mkenv.sh -c "$PWD/cache" p2 && ls cache | wc -l              # 1 or more
python3 -m pip list 2>/dev/null | grep -ci '^requests '        # unchanged from before: system Python untouched
printf '0, 7000, 8151\n1, 200, 8151\n2, 6100, 8151\n' > fake.csv
./gpureport.sh -f fake.csv -w 50; echo $?                      # lists GPU 0 and 2, exit 3
./gpureport.sh -f fake.csv -w 90; echo $?                      # 0
./gpureport.sh | head -2                                       # driver and max_cuda, or "no NVIDIA driver"
PATH=/usr/bin:/bin ./gpureport.sh; echo $?                     # 1 where nvidia-smi is not on that PATH (WSL)
```

## 8 · GPU job runner with tmux and logging

Week 8. Uses: 15, 16, and 04, 12, 13.

Start a training job the way you would on a rented GPU box: detached, logged, observable,
stoppable, and repeatable from a container.

Requirements:

1. `runjob.sh start NAME -- CMD [ARGS...]` creates a detached tmux session `job-NAME` running
   `CMD` with unbuffered output. It refuses (exit 4) if that session already exists.
2. Each run gets `runs/NAME/YYYYmmdd-HHMMSS/` containing `cmd.txt` (the exact command),
   `env.txt` (`CUDA_VISIBLE_DEVICES`, hostname, start time), `out.log` (stdout and stderr, every
   line prefixed with a timestamp), `exit_code` (written when the command ends) and `pid`.
   `runs/NAME/latest` is a relative symlink to the newest run.
3. `-g IDS` sets `CUDA_VISIBLE_DEVICES` for the job. When `nvidia-smi` works, a second tmux
   window samples utilisation and memory every 5 seconds into `gpu.csv`; without a GPU the
   window is skipped and `env.txt` says so.
4. `runjob.sh status NAME` prints `running`, `finished rc=N` or `unknown`, plus the last 3 log lines.
5. `runjob.sh stop NAME` sends SIGINT to the job, waits up to 10 seconds, then SIGTERM, then
   SIGKILL only as a last step, and records which signal ended it.
6. `runjob.sh wait NAME` blocks until the job ends and exits with the job's exit code.
7. `runjob.sh list` shows every job session with its state.
8. Container part: a `Dockerfile` (requirements copied before the code, a `.dockerignore`
   that excludes `runs/`, `.venv/`, `.env`) builds `lab-job:1`. `runjob.sh start -i lab-job:1 NAME -- CMD`
   runs the same command with `docker run --rm`, the run folder bind-mounted, the container
   user set to your UID and GID, and `--gpus all` only when a GPU is present.

Acceptance checks (use the `fake_train.sh` from file 15 as the job):

```bash
cd ~/lab/capstones/08-runjob
./runjob.sh start t1 -- ./fake_train.sh 20; echo $?            # 0
./runjob.sh start t1 -- ./fake_train.sh 20; echo $?            # 4, already running
tmux has-session -t job-t1; echo $?                            # 0
sleep 3; ./runjob.sh status t1 | head -1                       # running
head -1 runs/t1/latest/out.log | grep -cE '^[0-9]{4}-[0-9]{2}-[0-9]{2}'   # 1, lines are timestamped
readlink runs/t1/latest | grep -c '^/'                         # 0
./runjob.sh wait t1; echo $?                                   # 0
cat runs/t1/latest/exit_code; grep -c '^' runs/t1/latest/cmd.txt   # 0, then 1
./runjob.sh status t1 | head -1                                # finished rc=0
./runjob.sh start bad -- bash -c 'echo boom; exit 7'; ./runjob.sh wait bad; echo $?   # 7
./runjob.sh start t2 -- ./fake_train.sh 300; sleep 2; ./runjob.sh stop t2; echo $?    # 0
pgrep -f 'fake_train.sh 300' || echo gone                      # gone
tmux ls 2>/dev/null | grep -c '^job-'                          # 0
./runjob.sh start -g 0 t3 -- bash -c 'echo "gpus=$CUDA_VISIBLE_DEVICES"'; ./runjob.sh wait t3
grep -c 'gpus=0' runs/t3/latest/out.log                        # 1
docker build -q -t lab-job:1 . && ./runjob.sh start -i lab-job:1 c1 -- ./fake_train.sh 5 && ./runjob.sh wait c1; echo $?   # 0
stat -c '%U' runs/c1/latest/out.log                            # your user, not root
docker rmi lab-job:1
```

## Final · Everything from one repository

Week 9. Uses: 17, 18, and all eight capstones.

1. One git repository holds the eight capstone folders, your dotfiles (`bashrc`, `bash_aliases`,
   `tmux.conf`, `gitconfig`) and a `bootstrap.sh` that links the dotfiles into place and then
   calls `provision.sh`. A `.gitignore` keeps `runs/`, `.venv/`, `.env`, logs and archives out.
2. History is small commits with clear messages, one branch per capstone you reworked, merged
   or rebased onto `main`.
3. Aliases and functions you really used during the nine weeks live in `bash_aliases`; each one
   has earned its place by being typed at least ten times.
4. On a fresh throwaway distro: clone, run `bootstrap.sh`, open a new shell, and rerun the
   acceptance checks of capstones 1 to 8.

Acceptance checks:

```bash
cd ~/lab/capstones
git status --short | wc -l                                     # 0, everything committed
git ls-files | grep -cE '(^|/)(\.env|\.venv/|runs/)'           # 0
git log --oneline | wc -l                                      # 20 or more
for s in */*.sh; do bash -n "$s" || echo "syntax: $s"; done    # prints nothing
shellcheck */*.sh; echo $?                                     # 0
bash -ic 'type mkcd gs' >/dev/null; echo $?                    # 0 after bootstrap in a new shell
readlink ~/.bash_aliases | grep -c dotfiles                    # 1
```
