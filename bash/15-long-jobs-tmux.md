# 15 · Long-running jobs

Start a training run, close the laptop, and find it still running, logged, and checkable tomorrow.

## Mental model

When you log in, the terminal (or SSH connection) owns a **session**. Your shell is its leader, and
every command you start belongs to it. When the connection drops, the kernel sends `SIGHUP`
("hang up") to the shell, and bash passes `SIGHUP` on to its jobs. The default action for
`SIGHUP` is to exit. That is why a 10-hour training run dies when Wi-Fi blinks.

```mermaid
flowchart TD
  A[SSH or terminal closes] --> B[Kernel sends SIGHUP to bash]
  B --> C[bash sends SIGHUP to its jobs]
  C --> D{Job protected?}
  D -- no --> E[Job exits: training lost]
  D -- nohup / disown / setsid --> F[Job keeps running, no terminal]
  D -- inside tmux --> G[tmux server holds the terminal]
  G --> H[You reattach later and see live output]
```

There are three ways to survive:

- **Ignore the signal**: `nohup` sets `SIGHUP` to ignored before starting the command.
- **Leave the family**: `disown` removes a job from bash's list; `setsid` starts it in a new session.
- **Keep a terminal alive somewhere else**: `tmux` (or `screen`) runs a server that owns the
  terminals. Your SSH session only *views* them. Disconnecting just detaches the view.

For interactive work (watching loss curves, poking at a REPL), use tmux. For fire-and-forget,
use `nohup` or `systemd-run`. Either way, write output to a log file you can read later.

```text
tmux server (keeps running after you disconnect)
└── session "train"                 tmux new -s train
    ├── window 0 "run"              Ctrl+b c   (new window)
    │   ├── pane 0  python train.py
    │   └── pane 1  watch nvidia-smi    Ctrl+b %  (split left|right)
    └── window 1 "logs"
        ├── pane 0  tail -f train.log
        └── pane 1  htop                Ctrl+b "  (split top/bottom)

prefix = Ctrl+b, then release, then the key
```

WSL note: tmux survives closing the Windows Terminal tab, but not `wsl --shutdown` or a Windows
reboot. On a cloud server it survives everything except a server reboot.

## Commands

### Detach from the terminal

| Command | What it does |
|---|---|
| `nohup cmd > log 2>&1 &` | Run immune to SIGHUP, output to `log`, in background: `nohup python train.py > train.log 2>&1 &` |
| `echo $!` | PID of the last background job: `echo $! > train.pid` |
| `disown` | Remove the most recent job from bash's job table: `disown %1` |
| `disown -h %1` | Keep the job listed but do not send it SIGHUP |
| `setsid -f cmd` | Start in a new session, no controlling terminal: `setsid -f python train.py > log 2>&1` |
| `jobs -l` | List this shell's jobs with PIDs |
| `systemd-run --user cmd` | Run as a transient user unit: `systemd-run --user --unit=train --same-dir python train.py` |
| `journalctl --user -u NAME -f` | Follow output of that unit: `journalctl --user -u train -f` |
| `systemctl --user status NAME` | State, PID, recent lines: `systemctl --user status train` |
| `systemctl --user stop NAME` | Stop the unit (SIGTERM to its processes) |

### tmux sessions (from the shell)

`tmux` is installed by default on Ubuntu 26.04 (3.6). If not: `sudo apt install tmux`.

| Command | What it does |
|---|---|
| `tmux new -s NAME` | New named session, attached: `tmux new -s train` |
| `tmux new -A -s NAME` | Attach if it exists, else create: `tmux new -A -s main` |
| `tmux new -d -s NAME 'cmd'` | Create detached, running a command: `tmux new -d -s train 'python train.py'` |
| `tmux ls` | List sessions |
| `tmux attach -t NAME` | Reattach: `tmux attach -t train` (`tmux a` = most recent) |
| `tmux has-session -t NAME` | Exit status 0 if it exists, for scripts |
| `tmux send-keys -t NAME 'cmd' Enter` | Type into a session from outside |
| `tmux capture-pane -p -t NAME` | Print what the pane currently shows |
| `tmux kill-session -t NAME` | End a session and everything in it |
| `tmux kill-server` | End all sessions |
| `tmux source-file ~/.tmux.conf` | Reload config |

### tmux keys (inside, after the prefix `Ctrl+b`)

| Key | What it does |
|---|---|
| `d` | Detach (session keeps running) |
| `c` / `n` / `p` / `0`–`9` | New window / next / previous / jump to number |
| `,` | Rename window |
| `%` | Split into left and right panes |
| `"` | Split into top and bottom panes |
| arrows / `o` | Move to pane in that direction / next pane |
| `z` | Zoom the pane to full window and back |
| `x` | Kill pane (asks to confirm) |
| `s` / `w` | Pick a session / window from a list |
| `[` or `PgUp` | Copy mode: scroll back with arrows/PgUp, `q` to leave |
| `?` | List all key bindings |

### screen (older alternative)

| Command | What it does |
|---|---|
| `screen -S NAME` | New named session (prefix is `Ctrl+a`) |
| `Ctrl+a d` | Detach |
| `screen -ls` | List sessions |
| `screen -r NAME` | Reattach |

### Checking on jobs

| Command | What it does |
|---|---|
| `tail -f log` | Follow a growing log: `tail -f train.log` (`-F` survives log rotation) |
| `tail -n 50 log` | Last 50 lines |
| `ps -fp PID` | Is it alive, what command line: `ps -fp "$(cat train.pid)"` |
| `pgrep -af PATTERN` | Find by command line: `pgrep -af train.py` |
| `nvidia-smi` | GPU utilization, memory, processes |
| `nvidia-smi --query-gpu=utilization.gpu,memory.used --format=csv -l 5` | CSV every 5 s |
| `watch -n 2 nvidia-smi` | Refresh full view every 2 s |
| `tail --pid=PID -f /dev/null` | Block until PID exits (works for any process, not only children) |
| `kill PID` / `kill -INT PID` | Ask it to stop / send Ctrl+C equivalent |

## Recipes

### Minimal ~/.tmux.conf

```bash
cat > ~/.tmux.conf <<'EOF'
set -g mouse on                  # scroll and click panes with the mouse
set -g history-limit 50000       # long scrollback for training logs
set -g base-index 1              # windows start at 1
setw -g pane-base-index 1
set -g default-terminal "tmux-256color"
bind r source-file ~/.tmux.conf \; display "reloaded"
EOF
tmux source-file ~/.tmux.conf    # if a server is already running
```

Mouse mode makes the wheel enter copy mode; hold Shift to select text for the system clipboard.

### Fire and forget with nohup

```bash
cd ~/projects/llm
nohup python -u train.py --epochs 50 > train.log 2>&1 &
echo $! > train.pid
tail -f train.log                # Ctrl+C stops tail, not the training
```

`-u` turns off Python's output buffering so the log fills in real time.

### Already started it in the foreground

```bash
# training is running and you need to leave
# press Ctrl+Z to suspend it, then:
bg                               # resume in background
disown -h %1                     # do not forward SIGHUP to it
```

Output still goes to the old terminal, which disappears; next time redirect to a file from the start.

### The daily tmux workflow

```bash
ssh gpu-box
tmux new -A -s train             # create or reattach
source .venv/bin/activate
python -u train.py 2>&1 | tee -a train.log
# Ctrl+b d to detach, close laptop
# later:
ssh gpu-box
tmux attach -t train
```

`tee` shows output live and keeps a copy on disk.

### Timestamp every line of output

```bash
python -u train.py 2>&1 | while IFS= read -r line; do
  printf '%(%F %T)T %s\n' -1 "$line"
done | tee -a train.log
```

`printf '%(...)T'` is a bash builtin; `-1` means now. With `moreutils` installed, `| ts '%F %T'` does the same.

### Run as a transient systemd unit

```bash
systemd-run --user --unit=train-$(date +%s) --same-dir \
  -p StandardOutput=append:$PWD/train.log -p StandardError=append:$PWD/train.log \
  "$PWD/.venv/bin/python" -u train.py
systemctl --user list-units 'train-*'
```

You get status, exit code, and `systemctl --user stop`. User units stop at logout unless lingering
is on: `sudo loginctl enable-linger "$USER"`. WSL note: needs systemd enabled (default on 26.04).

### A detached multi-pane layout from a script

```bash
tmux new -d -s exp -n run 'python -u train.py 2>&1 | tee train.log'
tmux split-window -h -t exp:run 'watch -n 2 nvidia-smi'
tmux new-window -t exp -n logs 'tail -F train.log'
tmux attach -t exp
```

One command sets up training, GPU watch, and log view.

### Notify when a job finishes

```bash
pid=$(cat train.pid)
tail --pid="$pid" -f /dev/null; printf '\a'; echo "train $pid finished at $(date)" >> ~/done.txt
# or push to your phone with ntfy (pick a hard-to-guess topic):
# curl -d "train finished on $(hostname)" https://ntfy.sh/your-topic
```

`\a` rings the terminal bell; tmux marks the window with the bell flag.

### Check everything in one look

```bash
pgrep -af python; tail -n 5 train.log
nvidia-smi --query-gpu=index,utilization.gpu,memory.used,memory.total --format=csv
```

If the GPU is at 0% while the process is alive, it is stuck in data loading or waiting on I/O.

## Gotchas

- `nohup cmd &` without a redirect writes to `nohup.out` in the current dir. Always redirect.
- Order matters: `> log 2>&1` captures errors; `2>&1 > log` sends errors to the dead terminal.
- Python buffers stdout when it is not a terminal. Use `python -u` or `PYTHONUNBUFFERED=1`,
  or the log stays empty for minutes.
- `disown` without `-h` removes the job from `jobs`; you then manage it by PID only.
- Nested tmux (tmux inside an SSH inside tmux): the outer one eats `Ctrl+b`. Press `Ctrl+b Ctrl+b`
  to send the prefix to the inner one, or avoid nesting.
- `Ctrl+b` then `x` kills the pane and the training in it. Detach with `d`, not `x`.
- A tmux session does not survive a reboot. For jobs that must restart, write a systemd service (file 10).
- `kill -9` skips cleanup: checkpoints may be half-written. Try `kill` (TERM) or `kill -INT` first.
- `tail -f` on a file that gets rotated or recreated stops showing new data; use `tail -F`.
- Background jobs that read from the terminal stop with "Stopped (tty input)". Redirect stdin:
  `< /dev/null`.

## Drills

Sandbox: `mkdir -p ~/lab/tmux && cd ~/lab/tmux`. A fake training job to use throughout:

```bash
cat > fake_train.sh <<'EOF'
#!/usr/bin/env bash
for i in $(seq 1 ${1:-60}); do echo "step $i loss $((100 - i))"; sleep 1; done
echo "done"
EOF
chmod +x fake_train.sh
```

1. Start `./fake_train.sh 30` in the background with `nohup`, output to `run1.log`. Print its PID.
<details><summary>Answer</summary>

```bash
nohup ./fake_train.sh 30 > run1.log 2>&1 &
echo $!
```
</details>

2. Follow `run1.log` until you see step 10, then stop following without killing the job. Confirm it is alive.
<details><summary>Answer</summary>

```bash
tail -f run1.log        # Ctrl+C when step 10 appears
pgrep -af fake_train
```
</details>

3. Start `./fake_train.sh 120` in the foreground, suspend it, resume it in the background, and
   protect it from SIGHUP.
<details><summary>Answer</summary>

```bash
./fake_train.sh 120 > run3.log 2>&1
# Ctrl+Z
bg
disown -h %1
jobs -l
```
</details>

4. Save a PID to a file and block until that process exits, then print "finished".
<details><summary>Answer</summary>

```bash
./fake_train.sh 10 > run4.log 2>&1 &
echo $! > run4.pid
tail --pid="$(cat run4.pid)" -f /dev/null; echo finished
```
</details>

5. Prefix each output line with a timestamp and save to `run5.log` while still seeing it.
<details><summary>Answer</summary>

```bash
./fake_train.sh 5 2>&1 | while IFS= read -r l; do printf '%(%T)T %s\n' -1 "$l"; done | tee run5.log
```
</details>

6. Create a tmux session `lab`, split it left/right, run the fake job in one pane and `top` in the
   other, detach, list sessions, reattach.
<details><summary>Answer</summary>

```bash
tmux new -s lab
# in pane: ./fake_train.sh 300
# Ctrl+b %   then in new pane: top
# Ctrl+b d
tmux ls
tmux attach -t lab
```
</details>

7. Inside the `lab` session, scroll back through the pane output, then leave copy mode. Zoom one pane and unzoom.
<details><summary>Answer</summary>

```bash
# Ctrl+b [   arrows / PgUp to scroll, q to quit
# Ctrl+b z   zoom, Ctrl+b z again to restore
```
</details>

8. Without attaching, create a detached session `bg1` that runs `./fake_train.sh 60`, then print
   what its pane shows.
<details><summary>Answer</summary>

```bash
tmux new -d -s bg1 "$PWD/fake_train.sh 60"
sleep 3
tmux capture-pane -p -t bg1 | tail -n 3
```
</details>

9. Write a script `ensure.sh` that creates session `train` running the fake job only if the session
   does not already exist.
<details><summary>Answer</summary>

```bash
cat > ensure.sh <<'EOF'
#!/usr/bin/env bash
tmux has-session -t train 2>/dev/null || tmux new -d -s train "$HOME/lab/tmux/fake_train.sh 600"
tmux ls
EOF
chmod +x ensure.sh && ./ensure.sh && ./ensure.sh
```
</details>

10. Run the fake job as a transient user systemd unit named `labjob`, follow its journal, then stop it.
<details><summary>Answer</summary>

```bash
systemd-run --user --unit=labjob --same-dir "$PWD/fake_train.sh" 300
journalctl --user -u labjob -f     # Ctrl+C to stop following
systemctl --user stop labjob
```
</details>

11. Build a detached session `exp` with a `run` window (fake job tee'd to `exp.log`) and a `logs`
    window running `tail -F exp.log`. Attach and switch between windows.
<details><summary>Answer</summary>

```bash
tmux new -d -s exp -n run "$PWD/fake_train.sh 300 2>&1 | tee $PWD/exp.log"
tmux new-window -t exp -n logs "tail -F $PWD/exp.log"
tmux attach -t exp     # Ctrl+b n / Ctrl+b p
```
</details>

12. Clean up: kill every session you made and any leftover fake jobs.
<details><summary>Answer</summary>

```bash
for s in lab bg1 train exp; do tmux kill-session -t "$s" 2>/dev/null; done
pkill -f fake_train.sh
tmux ls; pgrep -af fake_train
```
</details>

## Next

→ [16 · Docker](16-docker.md)
