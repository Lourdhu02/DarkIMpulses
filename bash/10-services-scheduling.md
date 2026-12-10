# 10 · Services & scheduling

Keep a program running as a service that restarts on failure and starts at boot, read its logs,
and run jobs on a schedule with cron or systemd timers.

## Mental model

On Ubuntu, process 1 is **systemd**. It starts everything else from unit files and supervises it.
A unit is a small INI file describing one thing: a service (`.service`), a timer (`.timer`),
a socket, a mount. You tell systemd what you want; it starts, stops, restarts and logs.

```mermaid
flowchart LR
  I[inactive] -->|start| A[activating]
  A -->|ExecStart running| R[active]
  R -->|stop| D[deactivating]
  D --> I
  A -->|start fails| F[failed]
  R -->|process crashes| F
  F -->|"Restart=on-failure, after RestartSec"| A
  F -->|reset-failed| I
```

- **start/stop** act now. **enable/disable** decide whether it starts at boot. They are
  independent: a unit can be enabled but stopped, or running but disabled.
- System units live in `/etc/systemd/system/` (yours) and `/usr/lib/systemd/system/` (packages).
  User units, run as you without root, live in `~/.config/systemd/user/`.
- Everything a service prints to stdout or stderr goes to the **journal**. `journalctl` reads it.
  No log files to set up.
- For schedules there are two tools. **cron** is the classic one-line-per-job table. **systemd
  timers** are units that trigger a service; they log to the journal, can catch up missed runs,
  and can be checked with `systemctl list-timers`.

```text
 crontab line
 ┌───────────── minute        0-59
 │ ┌─────────── hour          0-23
 │ │ ┌───────── day of month  1-31
 │ │ │ ┌─────── month         1-12
 │ │ │ │ ┌───── day of week   0-7  (0 and 7 = Sunday)
 │ │ │ │ │
 * * * * *  command
 30 2 * * *     every day at 02:30
 */15 * * * *  every 15 minutes
 0 9 * * 1-5    09:00 Monday to Friday
 0 0 1 * *      midnight on the 1st of each month
 @reboot        once, when cron starts at boot
```

## Commands

### systemctl

| Command | What it does |
|---|---|
| `systemctl status ssh` | State, PID, memory, last log lines |
| `sudo systemctl start api` | Start now |
| `sudo systemctl stop api` | Stop now |
| `sudo systemctl restart api` | Stop and start |
| `sudo systemctl reload nginx` | Re-read config without restart (if the unit supports it) |
| `sudo systemctl enable api` | Start at boot |
| `sudo systemctl enable --now api` | Enable and start in one step |
| `sudo systemctl disable --now api` | Stop and do not start at boot |
| `systemctl is-active api` / `is-enabled api` | One word answer, useful in scripts |
| `systemctl list-units --type=service` | Loaded services and their state |
| `systemctl list-units --failed` | What is broken |
| `systemctl list-unit-files --state=enabled` | What starts at boot |
| `systemctl cat api` | Show the unit file and drop-ins |
| `sudo systemctl edit api` | Create a drop-in override |
| `sudo systemctl daemon-reload` | Re-read unit files after you change them |
| `sudo systemctl reset-failed api` | Clear the failed state |
| `sudo systemctl mask api` | Make it impossible to start; `unmask` to undo |
| `systemctl list-timers` | Timers, next and last run |
| `systemctl --user status` | The same commands for your user units, no sudo |

### journalctl

| Command | What it does |
|---|---|
| `journalctl -u api` | All logs of one unit |
| `journalctl -u api -f` | Follow live |
| `journalctl -u api -n 50 --no-pager` | Last 50 lines, print and exit |
| `journalctl -u api --since "1 hour ago"` | Time window; also `today`, `"2026-12-10 09:00"` |
| `journalctl -u api --since today --until "12:00"` | Bounded window |
| `journalctl -p err -b` | Errors and worse since this boot |
| `journalctl -u api -g Traceback` | Only lines matching a pattern |
| `journalctl -u api -o cat` | Message text only, no prefix |
| `journalctl -k` | Kernel messages (GPU, OOM killer) |
| `journalctl --user -u lab-tick` | Logs of a user unit |
| `journalctl --disk-usage` | Journal size |

Members of the `adm` or `systemd-journal` group can read the system journal without sudo.

### cron and at

| Command | What it does |
|---|---|
| `crontab -e` | Edit your crontab |
| `crontab -l` | List it |
| `crontab -r` | Delete all your jobs (no confirmation) |
| `sudo crontab -u alice -l` | Another user's crontab |
| `ls /etc/cron.d /etc/cron.daily` | System jobs from packages |
| `echo "cmd" \| at now + 10 minutes` | Run once later (`sudo apt install at`) |
| `atq` / `atrm 3` | List / remove pending at jobs |

### Transient units and calendar checks

| Command | What it does |
|---|---|
| `systemd-run --user --unit=demo sleep 300` | Run a command as a temporary user service |
| `systemd-run --user --on-active=60 touch ~/lab/x` | Run once in 60 seconds |
| `systemd-run --user --on-calendar='*:0/5' cmd` | Run every 5 minutes until stopped |
| `systemd-analyze calendar 'Mon..Fri 09:00'` | Check an `OnCalendar` expression and the next run |
| `systemd-analyze verify api.service` | Lint a unit file |

## Recipes

### Run a Python API as a service

```bash
sudo tee /etc/systemd/system/api.service >/dev/null <<'EOF'
[Unit]
Description=Model inference API
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/srv/api
EnvironmentFile=-/etc/api.env
Environment=PYTHONUNBUFFERED=1
ExecStart=/srv/api/.venv/bin/python -m uvicorn app:app --host 127.0.0.1 --port 8000
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now api
systemctl status api
```

Use absolute paths in `ExecStart`; there is no shell and no `PATH` from your login. The `-` before
the `EnvironmentFile` path means "fine if missing". Keep secrets there with mode 600.

### Watch a crash-restart loop

```bash
journalctl -u api -f
systemctl show api -p NRestarts -p ActiveState -p Result
```

`NRestarts` counts automatic restarts. If systemd gives up (start limit hit), fix the cause,
then `sudo systemctl reset-failed api`.

### Change one setting without editing the package's unit

```bash
sudo systemctl edit api
# in the editor:
# [Service]
# Environment=CUDA_VISIBLE_DEVICES=1
sudo systemctl restart api
systemctl cat api      # shows the override under /etc/systemd/system/api.service.d/
```

### A user service, no root

```bash
mkdir -p ~/.config/systemd/user
cat > ~/.config/systemd/user/tb.service <<'EOF'
[Unit]
Description=TensorBoard

[Service]
ExecStart=%h/proj/.venv/bin/tensorboard --logdir %h/proj/runs --host 127.0.0.1 --port 6006
Restart=on-failure

[Install]
WantedBy=default.target
EOF
systemctl --user daemon-reload
systemctl --user enable --now tb
sudo loginctl enable-linger "$USER"     # keep user services running after logout and at boot
```

`%h` is your home folder. Without linger, user services stop when your last session ends.

### Nightly job with a systemd timer

```bash
sudo tee /etc/systemd/system/backup.service >/dev/null <<'EOF'
[Unit]
Description=Sync checkpoints to backup disk

[Service]
Type=oneshot
ExecStart=/usr/bin/rsync -a /data/checkpoints/ /mnt/backup/checkpoints/
EOF
sudo tee /etc/systemd/system/backup.timer >/dev/null <<'EOF'
[Unit]
Description=Nightly checkpoint backup

[Timer]
OnCalendar=*-*-* 02:30
Persistent=true
RandomizedDelaySec=10m

[Install]
WantedBy=timers.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now backup.timer
systemctl list-timers backup.timer
```

You enable the timer, not the service. `Persistent=true` runs a missed job after the machine was off.

### The same job with cron

```bash
crontab -e
# add:
# 30 2 * * * /usr/bin/rsync -a /data/checkpoints/ /mnt/backup/checkpoints/ >> $HOME/backup.log 2>&1
```

Redirect output yourself; cron otherwise tries to mail it, and on most servers it vanishes.

### Run something after the current job finishes, tonight

```bash
echo "cd ~/proj && ./eval.sh > eval.log 2>&1" | at 23:00
atq
```

## Gotchas

- Editing a unit file does nothing until `sudo systemctl daemon-reload`. systemd warns you in
  `status` output when the file changed on disk.
- `enable` does not start the service and `start` does not survive a reboot. Use `enable --now`.
- `ExecStart` is not a shell. Pipes, `&&`, `~` and `$(...)` do not work. Use absolute paths, or
  `ExecStart=/bin/bash -c '...'` when you truly need a shell.
- Python buffers output when not on a terminal, so logs arrive late or never. Set
  `PYTHONUNBUFFERED=1` or run `python -u`.
- `Restart=always` hides crash loops. Prefer `on-failure` and read the journal.
- cron runs with a minimal environment: `PATH` is roughly `/usr/bin:/bin`, no venv, no `.bashrc`.
  Use absolute paths, or set `PATH=...` at the top of the crontab.
- `%` is special in crontab lines (it means newline). Escape it as `\%`, for example in
  `date +\%F`.
- `crontab -r` sits next to `crontab -e` on the keyboard and deletes everything. Keep a copy:
  `crontab -l > ~/crontab.bak`.
- cron uses the system time zone; check with `timedatectl`. Timers accept a zone:
  `OnCalendar=*-*-* 02:30 Europe/Berlin`.
- A user service stops at logout unless linger is enabled.
- WSL note: systemd only runs if `/etc/wsl.conf` contains `[boot]` with `systemd=true`. Current
  Ubuntu WSL images ship with it on; check with `ps -p 1 -o comm=` (should print `systemd`). After
  changing `wsl.conf`, run `wsl --shutdown` from PowerShell and reopen Ubuntu.
- WSL note: the distro can shut down a short while after the last terminal closes, so services and
  timers do not run around the clock the way they do on a server.

## Drills

Work in `~/lab/svc`. Drills 1–10 need no sudo: they use user units and transient units, which
are removed when stopped. Drill 7 edits your crontab and drill 8 needs `at`.

1. Check that systemd is PID 1, then list failed system units and all timers.

<details><summary>Answer</summary>

```bash
mkdir -p ~/lab/svc && cd ~/lab/svc
ps -p 1 -o comm=
systemctl list-units --failed
systemctl list-timers --all --no-pager
```
</details>

2. Show the status, unit file and enabled state of `cron`. Is it active?

<details><summary>Answer</summary>

```bash
systemctl status cron --no-pager
systemctl cat cron
systemctl is-enabled cron; systemctl is-active cron
```
</details>

3. Read the last 20 journal lines of `cron`, then only errors and worse from this boot.

<details><summary>Answer</summary>

```bash
journalctl -u cron -n 20 --no-pager
journalctl -p err -b --no-pager | tail -20
```
</details>

4. Start a transient user service `lab-tick` that prints the date every 5 seconds. Follow its log,
   then stop it.

<details><summary>Answer</summary>

```bash
systemd-run --user --unit=lab-tick bash -c 'while true; do date; sleep 5; done'
systemctl --user status lab-tick --no-pager
journalctl --user -u lab-tick -f       # Ctrl-C after a few lines
systemctl --user stop lab-tick
```
</details>

5. Make a transient service that fails, and see the `failed` state and exit code.

<details><summary>Answer</summary>

```bash
systemd-run --user --unit=lab-fail bash -c 'echo starting; exit 3'
sleep 1
systemctl --user status lab-fail --no-pager    # Active: failed, status=3
systemctl --user reset-failed lab-fail
```
</details>

6. Check three `OnCalendar` expressions: weekdays at 09:00, every 15 minutes, the first Monday of
   each month at 03:00.

<details><summary>Answer</summary>

```bash
systemd-analyze calendar 'Mon..Fri 09:00'
systemd-analyze calendar '*:0/15'
systemd-analyze calendar 'Mon *-*-01..07 03:00'
```
</details>

7. Add a cron job that appends the date to `~/lab/svc/cron.log` every minute. Wait two minutes,
   check the log, then remove the job.

<details><summary>Answer</summary>

```bash
crontab -l > ~/lab/svc/crontab.bak 2>/dev/null || true
( cat ~/lab/svc/crontab.bak; echo "* * * * * date +\%T >> $HOME/lab/svc/cron.log" ) | crontab -
crontab -l
# wait two minutes
cat ~/lab/svc/cron.log
crontab ~/lab/svc/crontab.bak     # restore the previous crontab
```
</details>

8. Needs `sudo apt install at`. Schedule `touch ~/lab/svc/at-was-here` two minutes from now, list
   the queue, and check the file afterwards.

<details><summary>Answer</summary>

```bash
echo "touch $HOME/lab/svc/at-was-here" | at now + 2 minutes
atq
# two minutes later
ls -l ~/lab/svc/at-was-here
```
</details>

9. Write a real user service `lab-web.service` in `~/lab/svc` that serves `~/lab/svc` on
   `127.0.0.1:8100` with `Restart=on-failure`. Link it in, start it, curl it.

<details><summary>Answer</summary>

```bash
cat > ~/lab/svc/lab-web.service <<'EOF'
[Unit]
Description=Lab web server

[Service]
WorkingDirectory=%h/lab/svc
ExecStart=/usr/bin/python3 -m http.server 8100 --bind 127.0.0.1
Restart=on-failure
RestartSec=2
EOF
systemctl --user link ~/lab/svc/lab-web.service
systemctl --user start lab-web
curl -s http://127.0.0.1:8100/ | head -3
```
</details>

10. Kill the main process of `lab-web` with SIGKILL and watch systemd restart it. Then stop it and
    remove the link.

<details><summary>Answer</summary>

```bash
systemctl --user show lab-web -p MainPID
systemctl --user kill -s KILL lab-web
sleep 3
systemctl --user show lab-web -p MainPID -p NRestarts    # new PID, NRestarts=1
journalctl --user -u lab-web -n 10 --no-pager
systemctl --user stop lab-web
systemctl --user disable lab-web     # removes the link in ~/.config/systemd/user
```
</details>

11. Turn drill 7 into a user timer: `lab-stamp.service` (oneshot, appends the date to
    `~/lab/svc/timer.log`) and `lab-stamp.timer` every minute. Check `list-timers`, then remove both.

<details><summary>Answer</summary>

```bash
cd ~/lab/svc
cat > lab-stamp.service <<'EOF'
[Service]
Type=oneshot
ExecStart=/bin/bash -c 'date +%%T >> %h/lab/svc/timer.log'
EOF
cat > lab-stamp.timer <<'EOF'
[Timer]
OnCalendar=*:*:00
EOF
systemctl --user link ~/lab/svc/lab-stamp.service ~/lab/svc/lab-stamp.timer
systemctl --user start lab-stamp.timer
systemctl --user list-timers
# after two minutes
cat timer.log
systemctl --user stop lab-stamp.timer
systemctl --user disable lab-stamp.timer lab-stamp.service
```
</details>

12. Needs sudo. Turn on linger for your user, confirm it, and turn it off again.

<details><summary>Answer</summary>

```bash
sudo loginctl enable-linger "$USER"
loginctl show-user "$USER" -p Linger      # Linger=yes
sudo loginctl disable-linger "$USER"
```
</details>

## Next

→ [11 · Security & firewall](11-security-firewall.md)
