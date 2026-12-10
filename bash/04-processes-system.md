# 04 · Processes & system

See what is running, control it with signals and job control, and read the machine's load,
memory, and identity.

## Mental model

A **process** is a running program with its own memory, open files, environment, and a numeric
**PID**. Every process except PID 1 has a parent (**PPID**). New processes are made by `fork`
(copy the parent) and then `exec` (replace the copy with a new program). Your shell does this for
every command you type.

```mermaid
flowchart LR
  P[Parent: bash] -->|fork| C[Child copy]
  C -->|exec| R[Running]
  R <-->|wait for IO / scheduled| S[Sleeping]
  R -->|SIGSTOP / Ctrl+Z| T[Stopped]
  T -->|SIGCONT / fg / bg| R
  R -->|exit or killed| Z[Zombie]
  Z -->|parent calls wait| G[Gone]
```

- A **zombie** has finished but its parent has not collected the exit code yet. It uses no CPU or
  memory, just a slot in the process table. Many zombies point to a buggy parent.
- If a parent dies first, the orphan is adopted by PID 1 (systemd), which reaps it.
- **Signals** are small messages the kernel delivers to a process: "please stop", "reload",
  "die now". Most can be caught and handled; `SIGKILL` and `SIGSTOP` cannot.
- A **job** is the shell's view of a pipeline you started from that terminal. Jobs belong to the
  terminal session; when it closes, they get `SIGHUP`.

The `STAT` column in `ps` tells you what each process is doing:

```text
 STAT  meaning                                   what to think
 ----  ----------------------------------------  -------------------------------------
  R    running or ready to run                   using or waiting for a CPU
  S    sleeping, interruptible                   normal idle: waiting for input, timer
  D    uninterruptible sleep (usually disk IO)   stuck on IO; cannot be killed until it returns
  T    stopped (Ctrl+Z or SIGSTOP)               resume with fg, bg, or SIGCONT
  Z    zombie                                    parent has not reaped it
  I    idle kernel thread                        ignore

 extra letters:  s session leader   + foreground group   l multithreaded
                 <  high priority   N low priority (niced)
```

## Commands

### List and find processes

| Command | What it does |
|---|---|
| `ps` | Processes in this terminal only. |
| `ps aux` | Every process, BSD style: USER, PID, %CPU, %MEM, VSZ, RSS, STAT, START, TIME, COMMAND. |
| `ps -ef` | Every process, System V style: UID, PID, PPID, C, STIME, TTY, TIME, CMD. |
| `ps -ef --forest` | Same, drawn as a tree. `ps auxf` is the BSD-style equivalent. |
| `ps -o pid,ppid,stat,ni,etime,%cpu,%mem,cmd -p 1234` | Pick columns for one PID. `etime` is elapsed time. |
| `ps aux --sort=-%mem \| head` | Top memory users. `--sort=-%cpu` for CPU. |
| `pstree -p` | Process tree with PIDs. `pstree -p $$` from your shell down. |
| `pgrep -a python` | PIDs and command lines of processes named `python`. |
| `pgrep -af train.py` | Match against the full command line (`-f`), show it (`-a`). |
| `pidof sshd` | PIDs of a program by exact name. |

### Live views

| Command | What it does |
|---|---|
| `top` | Live table. Keys: `P` sort CPU, `M` sort memory, `1` per-CPU, `c` full command, `k` kill, `q` quit. |
| `top -o %MEM` | Start sorted by memory. `top -u alice` one user. |
| `htop` | Friendlier `top` with tree view (`F5`) and mouse. `sudo apt install htop`. |
| `watch -n 2 'ps aux --sort=-%cpu \| head'` | Re-run any command every 2 seconds. |

### Signals

| Command | What it does |
|---|---|
| `kill PID` | Send SIGTERM (15): ask it to exit cleanly. |
| `kill -9 PID` | SIGKILL: kernel removes it, no cleanup. Last resort. |
| `kill -s HUP PID` | Send by name. `kill -l` lists all signals. |
| `kill -0 PID` | Send nothing; exit status tells you if the PID exists and you may signal it. |
| `pkill -f 'train.py --run 3'` | Signal by matching the full command line. Check with `pgrep -af` first. |
| `pkill -u alice` | Signal all of a user's processes (needs sudo for other users). |
| `killall name` | Signal by exact program name. |
| `timeout 30s cmd` | Run `cmd`, send SIGTERM after 30 s. `timeout -k 5s 30s` then SIGKILL 5 s later. |

| Signal | Number | Sent by | Default effect | Catchable |
|---|---|---|---|---|
| `SIGHUP` | 1 | Terminal closed; also "reload config" for daemons | Exit | yes |
| `SIGINT` | 2 | `Ctrl+C` | Exit (Python raises `KeyboardInterrupt`) | yes |
| `SIGQUIT` | 3 | `Ctrl+\` | Exit with core dump | yes |
| `SIGKILL` | 9 | `kill -9`, the OOM killer | Exit immediately | no |
| `SIGTERM` | 15 | `kill`, `systemctl stop`, `docker stop` | Exit | yes |
| `SIGSTOP` | 19 | `kill -STOP` | Pause | no |
| `SIGTSTP` | 20 | `Ctrl+Z` | Pause | yes |
| `SIGCONT` | 18 | `fg`, `bg`, `kill -CONT` | Resume | yes |

### Jobs (inside one shell)

| Command | What it does |
|---|---|
| `cmd &` | Start in the background; prints `[job] PID`. |
| `Ctrl+Z` | Stop (pause) the foreground job. |
| `jobs -l` | List this shell's jobs with PIDs. |
| `fg %1` | Bring job 1 to the foreground. `fg` alone takes the most recent. |
| `bg %1` | Resume a stopped job in the background. |
| `kill %1` | Signal a job by job number. |
| `disown -h %1` | Keep the job running when the shell exits (no SIGHUP). |
| `nohup cmd > out.log 2>&1 &` | Start immune to hangup, output to a file. |
| `wait` | Block until all background jobs finish. `wait %1` for one. |

### Priority

| Command | What it does |
|---|---|
| `nice -n 10 cmd` | Start with lower priority. Range -20 (highest) to 19 (lowest), default 0. |
| `renice -n 15 -p PID` | Change priority of a running process. Raising priority (lower number) needs `sudo`. |
| `ionice -c3 cmd` | Run with idle IO priority; good for big copies next to training. |

### System state

| Command | What it does |
|---|---|
| `uptime` | Time up, users, load averages over 1, 5, 15 minutes. |
| `nproc` | Number of CPUs available. Compare load to this. |
| `free -h` | Memory and swap. Read the `available` column, not `free`. |
| `vmstat 1 5` | Every second, 5 times: run queue `r`, blocked `b`, swap in/out `si so`, IO, CPU `us sy id wa`. |
| `lsof -p PID` | Files, sockets, libraries a process has open. |
| `lsof -i :8000` | Who has port 8000 open. Other users' processes need `sudo`. |
| `lsof +D ~/lab` | Who has files open under a directory (slow on big trees). |
| `uname -a` | Kernel name, version, architecture. `uname -r` kernel release only. |
| `hostnamectl` | Hostname, OS, kernel, virtualization (shows `wsl` under WSL). |
| `lscpu` | CPU model, cores, threads, sockets, caches, flags. |
| `cat /etc/os-release` | Distribution name and version. |

### /proc: the kernel's live view as files

| Path | What it holds |
|---|---|
| `/proc/PID/cmdline` | The full command line, NUL-separated. `tr '\0' ' ' < /proc/PID/cmdline` |
| `/proc/PID/status` | Name, state, PPID, UID, memory (`VmRSS`), threads. |
| `/proc/PID/environ` | Environment of the process, NUL-separated (your own processes or sudo). |
| `/proc/PID/fd/` | Open file descriptors as symlinks. |
| `/proc/PID/cwd` | Symlink to its working directory. |
| `/proc/loadavg`, `/proc/meminfo`, `/proc/cpuinfo` | System-wide numbers behind `uptime`, `free`, `lscpu`. |
| `/proc/self` | Whichever process is reading it. `$$` in bash is your shell's PID. |

### Environment variables

| Command | What it does |
|---|---|
| `env` / `printenv` | List exported variables. `printenv PATH` one variable. |
| `echo "$HOME"` | Expand one variable. |
| `VAR=1 cmd` | Set a variable for that one command only. |
| `export VAR=1` | Set it for this shell and every child started from it. |
| `unset VAR` | Remove it. |
| `echo "$PATH" \| tr : '\n'` | One search directory per line. First match wins. |
| `export PATH="$HOME/.local/bin:$PATH"` | Prepend a directory. Put it in `~/.bashrc` to persist. |
| `type -a python` | Every `python` bash would find, in order, including aliases and functions. |
| `command -v python` | Path of the one that would run (script-friendly `which`). |

## Recipes

### Find what is eating CPU or memory

```bash
ps aux --sort=-%cpu | head -5
ps aux --sort=-%mem | head -5
```

Quick snapshot without `top`; `RSS` is real memory in KiB.

### Stop a training run cleanly, then force it

```bash
pgrep -af train.py
pkill -TERM -f train.py; sleep 10; pgrep -f train.py && pkill -KILL -f train.py
```

SIGTERM lets the script save a checkpoint if it handles the signal; SIGKILL only if it hangs.

### Keep a job running after you disconnect

```bash
nohup python train.py > train.log 2>&1 &
echo $! > train.pid
```

`$!` is the PID of the last background job. tmux is usually better (file 15).

### Rescue a command you forgot to background

```bash
# Ctrl+Z, then:
bg
disown -h %1
```

The job keeps running and will not get SIGHUP when you close the terminal.

### Who is holding a port or a deleted file

```bash
lsof -i :8888
lsof -nP | grep '(deleted)'
```

The second shows files deleted but still held open; their space is not freed until the process exits.

### Run preprocessing without slowing training

```bash
nice -n 19 ionice -c3 python preprocess.py
```

Lowest CPU and idle IO priority; it only uses what training leaves.

### Is the machine overloaded

```bash
uptime; nproc; free -h; vmstat 1 5
```

Load well above `nproc`, high `wa` in vmstat, or nonzero `si`/`so` (swapping) explain slowness.

### Inspect a process from /proc

```bash
pid=$(pgrep -n python)
grep -E 'State|PPid|VmRSS|Threads' /proc/$pid/status
readlink /proc/$pid/cwd
```

`pgrep -n` picks the newest match.

## Gotchas

- `kill -9` first is a habit to drop. The process cannot flush buffers, delete lock files, or
  save checkpoints. Try SIGTERM (and SIGINT) first.
- `pkill -f python` matches every Python process, including your notebook and editor helpers.
  Always run `pgrep -af` with the same pattern before `pkill -f`.
- A process in state `D` ignores even SIGKILL until its IO returns. Look at the disk or network
  mount, not the process.
- Load average counts runnable and uninterruptible tasks. On 16 CPUs, a load of 8 is fine.
  High load with idle CPU usually means processes waiting on disk or NFS.
- Linux uses spare memory as cache. Low `free` is normal; low `available` is the problem.
- `&` alone does not survive closing the terminal on every setup. Use `nohup`, `disown`, tmux,
  or a systemd service.
- Background jobs that read from the terminal get stopped (`T`). Redirect stdin:
  `cmd < /dev/null &`.
- `export` in a script does not change the parent shell. Use `source script.sh` to run it in the
  current shell.
- `PATH` order decides which `python` runs. After activating a venv, check with `type -a python`.
- The OOM killer sends SIGKILL with no warning. Check with `sudo dmesg | grep -i oom` or
  `journalctl -k | grep -i oom`.
- WSL note: PID 1 is systemd only if `/etc/wsl.conf` has `systemd=true` (the default on new
  installs). WSL memory is capped by `.wslconfig` on the Windows side, so `free -h` shows that cap.

## Drills

Work in `~/lab/proc`. Start with `mkdir -p ~/lab/proc && cd ~/lab/proc`.

1. Print your shell's PID and its parent's PID, then show the tree from PID 1 down to your shell.
<details><summary>Answer</summary>

```bash
echo "$$ $PPID"
ps -o pid,ppid,cmd -p $$
pstree -ps $$
```
</details>

2. Show the five processes using the most memory, with only PID, %MEM, RSS, and command.
<details><summary>Answer</summary>

```bash
ps -eo pid,%mem,rss,cmd --sort=-%mem | head -6
```
</details>

3. Start `sleep 600` in the background, list jobs with PIDs, then bring it to the foreground and
   stop it with `Ctrl+C`.
<details><summary>Answer</summary>

```bash
sleep 600 &
jobs -l
fg %1
# Ctrl+C
```
</details>

4. Start `sleep 601` in the foreground, pause it with `Ctrl+Z`, check its STAT, then resume it in
   the background and check again.
<details><summary>Answer</summary>

```bash
sleep 601
# Ctrl+Z
ps -o pid,stat,cmd -C sleep     # T
bg
ps -o pid,stat,cmd -C sleep     # S
```
</details>

5. Find the `sleep 601` process with `pgrep`, send it SIGTERM, and confirm it is gone.
<details><summary>Answer</summary>

```bash
pgrep -af 'sleep 601'
pkill -f 'sleep 601'
pgrep -af 'sleep 601' || echo gone
```
</details>

6. Write a script that ignores SIGTERM. Show that `kill` does not stop it but `kill -9` does.
<details><summary>Answer</summary>

```bash
cat > stubborn.sh <<'EOF'
trap 'echo got TERM, ignoring' TERM
while true; do sleep 1; done
EOF
bash stubborn.sh & pid=$!
kill $pid; sleep 2; kill -0 $pid && echo still alive
kill -9 $pid
```
</details>

7. Write a script that catches SIGINT and SIGTERM and writes `saved` to `ckpt.txt` before
   exiting. Run it in the background and stop it with SIGTERM.
<details><summary>Answer</summary>

```bash
cat > graceful.sh <<'EOF'
trap 'echo saved > ckpt.txt; exit 0' INT TERM
while true; do sleep 1; done
EOF
bash graceful.sh & pid=$!
sleep 1; kill $pid; wait $pid; cat ckpt.txt
```
</details>

8. Start `nohup sleep 900 > nohup.log 2>&1 &`, save the PID to a file, then use the file to
   check and end it.
<details><summary>Answer</summary>

```bash
nohup sleep 900 > nohup.log 2>&1 &
echo $! > job.pid
ps -o pid,stat,etime,cmd -p "$(cat job.pid)"
kill "$(cat job.pid)"
```
</details>

9. Start `yes > /dev/null` at nice 15, find its NI value, then raise it to 19 with `renice`.
   Clean up.
<details><summary>Answer</summary>

```bash
nice -n 15 yes > /dev/null &
ps -o pid,ni,%cpu,cmd -p $!
renice -n 19 -p $!
ps -o pid,ni,cmd -p $!
kill $!
```
</details>

10. Read your shell's state, PPID, and memory from `/proc`, and list its open file descriptors.
<details><summary>Answer</summary>

```bash
grep -E 'State|PPid|VmRSS' /proc/$$/status
ls -l /proc/$$/fd
```
</details>

11. Report CPU count, load averages, available memory, kernel release, and OS version.
<details><summary>Answer</summary>

```bash
nproc
cat /proc/loadavg
free -h | awk '/Mem:/ {print $7}'
uname -r
grep PRETTY_NAME /etc/os-release
```
</details>

12. Open a file with `tail -f`, then use `lsof` to find which process holds it.
<details><summary>Answer</summary>

```bash
touch watched.log
tail -f watched.log & pid=$!
lsof watched.log
kill $pid
```
</details>

13. Set `RUN_NAME=test1` for a single `bash -c` call and show it there. Then show it is not set in
    your shell. Then export it and check a child sees it.
<details><summary>Answer</summary>

```bash
RUN_NAME=test1 bash -c 'echo "child: $RUN_NAME"'
echo "parent: ${RUN_NAME:-unset}"
export RUN_NAME=test1
bash -c 'echo "child now: $RUN_NAME"'
unset RUN_NAME
```
</details>

14. Put a script `hello` in `~/lab/proc/bin`, add that folder to the front of `PATH` for this
    shell, and confirm `type -a hello` finds it.
<details><summary>Answer</summary>

```bash
mkdir -p bin && printf '#!/usr/bin/env bash\necho hello from lab\n' > bin/hello
chmod +x bin/hello
export PATH="$HOME/lab/proc/bin:$PATH"
type -a hello && hello
```
</details>

15. Run `vmstat 1 5` while a CPU burner runs, and point out the `r` and `us` columns changing.
<details><summary>Answer</summary>

```bash
yes > /dev/null & pid=$!
vmstat 1 5
kill $pid
```
</details>

## Next

→ [05 · Disk & storage](05-disk-storage.md)
