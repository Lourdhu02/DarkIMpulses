# 12 · Logs & monitoring

Find the log that explains a failure, and watch CPU, memory, disk, and I/O while a job runs.

## Mental model

Two log systems live side by side on Ubuntu:

- **journald** collects everything from systemd services, the kernel, and anything that writes to
  stdout/stderr under systemd. Binary, indexed, queried with `journalctl`.
- **rsyslog** copies most of that into plain text files under `/var/log` (`syslog`, `auth.log`,
  `kern.log`). Old habits with `grep` and `tail` still work there.
- Some programs write their own files: `apt`, `dpkg`, `unattended-upgrades`, nginx, Postgres.

```mermaid
flowchart LR
  K[Kernel ring buffer] --> J[journald]
  S[systemd services stdout/stderr] --> J
  A[logger / your scripts] --> J
  J --> JF["/var/log/journal (binary)"]
  J --> R[rsyslog]
  R --> T["/var/log/syslog, auth.log, kern.log"]
  P[apt, dpkg, nginx, postgres] --> O["/var/log/apt, /var/log/dpkg.log, ..."]
  K --> D[dmesg]
  T --> LR[logrotate]
  O --> LR
```

Monitoring answers four questions. Learn one tool per question first:

```text
question          first look          detail                      unit to watch
────────────────  ──────────────────  ──────────────────────────  ─────────────────────────
CPU busy?         top / htop / btop   mpstat -P ALL 1, pidstat 1  %us %sy %wa, load average
Memory full?      free -h             vmstat 1                    "available", si/so (swap)
Disk full?        df -h               du -sh * | sort -h          Use%, inodes (df -i)
Disk slow?        vmstat 1 (wa)       iostat -xz 1, iotop         %util, r_await, w_await
GPU busy?         nvidia-smi          nvidia-smi dmon             sm %, mem MiB (file 13)
```

A training job that is slow is usually waiting on something: data loading (CPU or disk), swap
(memory), or the GPU. Watch all four at once and the bottleneck shows itself.

## Commands

### journalctl

Members of the `adm` group (the first Ubuntu user is) can read the system journal without sudo.

| Command | What it does |
|---|---|
| `journalctl -b` | Everything since this boot (`-b -1` = previous boot) |
| `journalctl --list-boots` | Boots the journal remembers |
| `journalctl -k` | Kernel messages only (like dmesg, but kept across boots) |
| `journalctl -u ssh` | One unit; repeat `-u` for more |
| `journalctl -f -u myjob` | Follow new lines, like `tail -f` |
| `journalctl -p err -b` | Priority err and worse (emerg, alert, crit, err) |
| `journalctl --since "1 hour ago"` | Time window; also `--until`, `"2026-12-10 09:00"`, `today` |
| `journalctl -n 50 --no-pager` | Last 50 lines, printed straight to stdout |
| `journalctl -o short-iso` | ISO timestamps; also `-o json`, `-o cat` |
| `journalctl -g 'CUDA\|nvidia'` | Filter messages by regex |
| `journalctl -t mytag` | Lines logged with a given tag (`logger -t mytag`) |
| `journalctl --user -u myjob` | Your user-level services |
| `journalctl --disk-usage` | Space used by the journal |
| `sudo journalctl --vacuum-size=500M` | Shrink the journal to 500 MB |
| `sudo journalctl --vacuum-time=2weeks` | Drop entries older than two weeks |

### Kernel and text logs

| Command | What it does |
|---|---|
| `sudo dmesg -T` | Kernel ring buffer with human times (sudo on servers; WSL allows without) |
| `sudo dmesg -T --level=err,warn` | Only errors and warnings |
| `sudo dmesg -w` | Follow new kernel messages |
| `tail -f /var/log/syslog` | Follow a file |
| `tail -F app.log` | Follow by name, survives rotation |
| `less +F /var/log/syslog` | Follow inside less; Ctrl-C to scroll, `F` to resume |
| `grep -i oom /var/log/kern.log` | Search a plain-text log |
| `zgrep -i error /var/log/syslog.2.gz` | Search a rotated, compressed log |

### logrotate

| Command | What it does |
|---|---|
| `cat /etc/logrotate.conf` | Global defaults |
| `ls /etc/logrotate.d/` | Per-package rules |
| `sudo logrotate -d /etc/logrotate.d/rsyslog` | Dry run with debug output |
| `sudo logrotate -f /etc/logrotate.d/myapp` | Force a rotation now |
| `logrotate -s state.txt my.conf` | Run as a normal user with your own state file |

### Resources

| Command | What it does |
|---|---|
| `top` | Live process list; `1` per-CPU, `M` sort by memory, `P` by CPU, `q` quit |
| `htop` | Friendlier top: `sudo apt install htop` |
| `btop` | Graphs for CPU, memory, disk, network: `sudo apt install btop` |
| `uptime` | Load averages for 1, 5, 15 minutes |
| `free -h` | Memory and swap; read the `available` column |
| `vmstat 1 5` | Every second, 5 times: run queue, swap in/out, I/O wait |
| `iostat -xz 1` | Per-disk utilisation and latency: `sudo apt install sysstat` |
| `mpstat -P ALL 1` | Per-CPU usage (sysstat) |
| `pidstat 1` | Per-process CPU each second (sysstat); `-d` for disk, `-r` for memory |
| `sudo iotop -o` | Only processes doing I/O: `sudo apt install iotop` (or `iotop-c`) |
| `df -h` / `df -i` | Free space / free inodes per filesystem |
| `du -sh -- * \| sort -h` | Size of each item here, largest last |
| `watch -n 1 -d 'free -h'` | Re-run every second, highlight changes |
| `nvidia-smi dmon` | One line per second of GPU stats (file 13) |

### Logging from your own scripts

| Command | What it does |
|---|---|
| `logger -t train "epoch 3 done"` | Write a line to the journal with tag `train` |
| `logger -t train -p user.err "NaN loss"` | Same, at error priority |
| `date -Is` | ISO 8601 timestamp: `2026-12-10T15:49:30+00:00` |
| `cmd 2>&1 \| tee -a run.log` | Show output and append it to a file |

## Recipes

### Why did my service die

```bash
systemctl status myjob
journalctl -u myjob -b -n 100 --no-pager -o short-iso
```

`status` shows the exit code and last lines; the journal shows what led up to it.

### Was it the OOM killer

```bash
journalctl -k -b -g 'out of memory|oom-kill|Killed process' --no-pager
```

A training job that vanished without a Python traceback was often killed by the kernel.

### Errors since the last boot, across everything

```bash
journalctl -b -p err -o short-iso --no-pager | tail -40
```

Start here after a crash or a reboot you did not expect.

### Find the bottleneck of a slow training run

```bash
vmstat 1 10          # high "wa" = waiting on disk; si/so > 0 = swapping
iostat -xz 1 3       # %util near 100 on the data disk = disk-bound
nvidia-smi dmon -c 10   # sm low while CPU busy = data loader is the bottleneck
```

Three views, ten seconds each. The one that is saturated is your problem.

### A one-line dashboard

```bash
watch -n 2 'date -Is; uptime; free -h | head -2; df -h / /data 2>/dev/null; \
nvidia-smi --query-gpu=utilization.gpu,memory.used,memory.total,temperature.gpu \
--format=csv,noheader 2>/dev/null'
```

Load, memory, disk, and GPU on one screen. Leave it in a tmux pane (file 15).

### What is eating the disk

```bash
df -h
sudo du -xh --max-depth=1 / 2>/dev/null | sort -h | tail -15
du -sh ~/.cache/* 2>/dev/null | sort -h | tail
```

`-x` stays on one filesystem. On ML boxes the answer is often `~/.cache` (models, pip, uv).

### Log a script properly

```bash
log() { printf '%s %s\n' "$(date -Is)" "$*" | tee -a ~/lab/logs/job.log; logger -t job "$*"; }
log "start"
python3 -c 'print("training...")' 2>&1 | tee -a ~/lab/logs/job.log
log "done rc=${PIPESTATUS[0]}"
```

Timestamps in a file you own, and the same line in the journal under tag `job`.

### Rotate your own logs without root

```bash
cat > ~/lab/logs/rotate.conf <<'EOF'
/home/*/lab/logs/*.log {
    size 1M
    rotate 5
    compress
    missingok
    notifempty
}
EOF
logrotate -s ~/lab/logs/rotate.state ~/lab/logs/rotate.conf
```

Run it from cron or a timer (file 10) to keep experiment logs in check.

## Gotchas

- `free` "free" memory is always low because Linux uses spare RAM for cache. Read `available`.
- `journalctl` opens a pager and truncates long lines. Add `--no-pager` in scripts and pipes.
- Without `-b`, `journalctl -p err` scans every boot it has, which can be slow and noisy.
- `tail -f` stops following after logrotate renames the file. Use `tail -F`.
- Ubuntu servers set `kernel.dmesg_restrict=1`, so plain `dmesg` fails without sudo. Use
  `journalctl -k` (works for `adm` members) or `sudo dmesg`.
- A journal with no size cap can eat gigabytes. Check `journalctl --disk-usage` once in a while.
- `iostat`, `mpstat`, `pidstat` come from `sysstat`; `htop`, `btop`, `iotop` are separate
  packages. None are installed on a minimal image.
- `df` shows space free; `du` shows space used by files you can see. Deleted files still held
  open by a process take space but are not in `du`. Find them with `sudo lsof +L1`.
- Load average counts processes waiting on disk too. High load with idle CPUs means I/O wait.
- WSL note: WSL boots fresh on each start, so `journalctl -b -1` may be short or missing, and
  `/` is a virtual disk (`ext4.vhdx`) that grows but does not shrink by itself.

## Drills

Work in `~/lab/logs`. Only drills marked sudo need it.

```bash
mkdir -p ~/lab/logs && cd ~/lab/logs
```

1. Show how many boots the journal remembers and how much disk it uses.

<details><summary>Answer</summary>

```bash
journalctl --list-boots --no-pager | tail -5
journalctl --disk-usage
```
</details>

2. Show error-level messages from the current boot with ISO timestamps, last 20 only.

<details><summary>Answer</summary>

```bash
journalctl -b -p err -o short-iso --no-pager | tail -20
```
</details>

3. Write three lines to the journal with tag `lab`, one of them at error priority. Read them back.

<details><summary>Answer</summary>

```bash
logger -t lab "hello one"
logger -t lab "hello two"
logger -t lab -p user.err "something failed"
journalctl -t lab -o short-iso --no-pager
journalctl -t lab -p err --no-pager
```
</details>

4. Follow the `lab` tag in one terminal while you log from another. Stop with Ctrl-C.

<details><summary>Answer</summary>

```bash
journalctl -f -t lab          # terminal 1
logger -t lab "live line"     # terminal 2
```
</details>

5. Show kernel messages from this boot with human timestamps, two ways.

<details><summary>Answer</summary>

```bash
journalctl -k -b --no-pager | tail
dmesg -T | tail               # needs sudo on most servers
```
</details>

6. Write a loop that appends a timestamped line to `app.log` every second in the background.
   Follow it with `tail -F`, then stop both.

<details><summary>Answer</summary>

```bash
( while true; do echo "$(date -Is) tick" >> app.log; sleep 1; done ) &
tail -F app.log               # Ctrl-C after a few lines
kill %1
```
</details>

7. Open `app.log` in `less +F`, stop following, search for a timestamp, then resume.

<details><summary>Answer</summary>

```bash
less +F app.log
# Ctrl-C, then /tick, n for next, F to follow again, q to quit
```
</details>

8. Take five one-second samples with `vmstat`. Which columns show swap and I/O wait?

<details><summary>Answer</summary>

```bash
vmstat 1 5
# si/so = swap in/out, wa = % CPU time waiting for I/O
```
</details>

9. Create a 1 GB file and watch disk activity while it is written. Delete it after.

<details><summary>Answer</summary>

```bash
vmstat 1 &                    # or: iostat -xz 1 (sysstat)
dd if=/dev/zero of=big.bin bs=1M count=1024 status=progress conv=fsync
kill %1
rm big.bin
```
</details>

10. Find the five largest items in `~/.cache` and the total size of your home.

<details><summary>Answer</summary>

```bash
du -sh ~/.cache/* 2>/dev/null | sort -h | tail -5
du -sh ~
```
</details>

11. Build a `watch` dashboard showing time, load, memory, and the size of `~/lab/logs`.
    Highlight changes.

<details><summary>Answer</summary>

```bash
watch -n 1 -d 'date -Is; uptime; free -h | head -2; du -sh ~/lab/logs'
```
</details>

12. Write a `log` function that prints a timestamped line to the screen, appends it to
    `job.log`, and sends it to the journal. Use it around a command that fails.

<details><summary>Answer</summary>

```bash
log() { printf '%s %s\n' "$(date -Is)" "$*" | tee -a job.log; logger -t job "$*"; }
log "start"
ls /nope 2>>job.log; rc=$?
log "end rc=$rc"
journalctl -t job -n 5 --no-pager
```
</details>

13. Make `app.log` bigger than 1 KB, rotate it with your own logrotate config and state file,
    and list the result.

<details><summary>Answer</summary>

```bash
seq 1 2000 >> app.log
cat > rotate.conf <<EOF
$HOME/lab/logs/app.log {
    size 1k
    rotate 3
    compress
    missingok
}
EOF
logrotate -v -s rotate.state rotate.conf
ls -l app.log*
```
</details>

14. (sudo) Install `sysstat` and `htop`, then run `iostat -xz 1 3` and `pidstat 1 3`.

<details><summary>Answer</summary>

```bash
sudo apt install sysstat htop
iostat -xz 1 3
pidstat 1 3
```
</details>

## Next

→ [13 · GPU & CUDA](13-gpu-cuda.md)
