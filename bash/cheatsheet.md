# Cheatsheet

An empty sheet. Fill it in from memory, with the handbook closed, in the last ten minutes of
each session and again in one sitting on the last day of week 9. Check against the file only
after a row is written. A row you could not fill is tomorrow's recall block.

Keep a second, blank copy of this file so you can start over.

## Differences on Ubuntu 26.04

`sudo` is sudo-rs and the core tools are uutils. Note every flag or output that did not match
the GNU documentation or an older guide.

| Command | What the guide said | What this machine does |
|---|---|---|
| | | |
| | | |
| | | |
| | | |
| | | |
| | | |

## 01 · Files & folders

### Where things live

| Folder | What lives there |
|---|---|
| /etc | |
| /var | |
| /usr | |
| /usr/local | |
| /opt | |
| /tmp | |
| /mnt/c | |

### Commands

| Task | Command |
|---|---|
| list, long, hidden, human sizes, newest first | |
| make nested folders in one go | |
| copy a tree keeping times and modes | |
| symlink with a relative target | |
| hard link | |
| find by name | |
| find larger than 1 GiB | |
| find modified in the last 30 minutes | |
| run a command on find matches, batched | |
| create a gzip archive | |
| list an archive | |
| extract into a folder | |
| file name without folder and suffix | |
| absolute path with links resolved | |

### Gotchas

| Trap | What I do instead |
|---|---|
| safe form of rm -rf with a variable | |
| why quote the pattern in find -name | |
| where -delete must go | |
| what a trailing slash changes | |

### My own notes

| What surprised me | Why |
|---|---|
| | |
| | |
| | |

## 02 · Text processing

### Streams and redirection

| Task | Syntax |
|---|---|
| stdout to file, overwrite / append | |
| stderr to file | |
| both streams to one file | |
| stdout of a into stdin of b | |
| show and save at once | |
| here-doc without expansion | |

### Commands

| Task | Command |
|---|---|
| count lines | |
| skip the header line | |
| sort numerically by field 3 of a CSV | |
| count duplicates | |
| fields 1 and 3 of a CSV | |
| filter lines, ignore case | |
| lines that do not match | |
| only the matched part | |
| fixed string, no regex | |
| replace all, in place, keep a backup | |
| print lines 10 to 20 | |
| print fields 1 and last | |
| sum column 4, skipping the header | |
| count by key | |
| names with spaces through xargs | |
| query a JSON key | |

### Gotchas

| Trap | What I do instead |
|---|---|
| cmd > f 2>&1 versus cmd 2>&1 > f | |
| sort f > f | |
| uniq without sort | |
| sort -n on 10K 2M | |
| live stream through grep | |

### My own notes

| What surprised me | Why |
|---|---|
| | |
| | |
| | |

## 03 · Permissions & users

### Reading a mode

| Item | Meaning |
|---|---|
| r on a file / on a directory | |
| w on a file / on a directory | |
| x on a file / on a directory | |
| order in which the kernel picks a class | |
| what deleting a file needs | |

### Octal modes

| Mode | Letters and typical use |
|---|---|
| 600 | |
| 644 | |
| 700 | |
| 750 | |
| 755 | |
| 2775 | |
| 1777 | |

### Commands

| Task | Command |
|---|---|
| who am I, which groups | |
| add execute for the owner | |
| set exactly rw for owner, r for the rest | |
| recursive, x only on directories | |
| change owner and group | |
| show the mask for new files | |
| symbolic and octal mode of a file | |
| run one command as another user | |
| list what sudo allows me | |
| edit sudoers safely | |
| add a user to a group without dropping the others | |
| grant one extra user access with an ACL | |

### Special bits

| Bit | Octal, how ls shows it, effect |
|---|---|
| setuid | |
| setgid on a directory | |
| sticky on a directory | |

### Gotchas

| Trap | What I do instead |
|---|---|
| usermod -G without -a | |
| new group not visible in this shell | |
| chmod -R 644 on a tree | |
| sudo cmd > /root/file | |
| modes on /mnt/c | |

### My own notes

| What surprised me | Why |
|---|---|
| | |
| | |
| | |

## 04 · Processes & system

### STAT letters

| Letter | Meaning |
|---|---|
| R | |
| S | |
| D | |
| T | |
| Z | |

### Signals

| Signal | Number, sent by, catchable? |
|---|---|
| SIGHUP | |
| SIGINT | |
| SIGQUIT | |
| SIGKILL | |
| SIGTERM | |
| SIGSTOP | |
| SIGTSTP | |
| SIGCONT | |

### Commands

| Task | Command |
|---|---|
| every process, BSD style | |
| pick columns for one PID | |
| top memory users | |
| find by full command line | |
| ask a process to exit | |
| check a PID exists | |
| signal by command line | |
| run with a time limit | |
| start in background, keep after logout | |
| list jobs with PIDs | |
| resume a stopped job in the background | |
| protect a running job from SIGHUP | |
| start with low priority | |
| load averages and CPU count | |
| memory: which column to read | |
| who has port 8000 open | |
| what bash would run for a name | |

### /proc

| Path | What it holds |
|---|---|
| /proc/PID/cmdline | |
| /proc/PID/status | |
| /proc/PID/fd/ | |
| /proc/PID/cwd | |
| /proc/loadavg | |

### Environment

| Task | Syntax |
|---|---|
| set for one command | |
| set for this shell and its children | |
| prepend a folder to PATH | |
| run a file in the current shell | |

### Gotchas

| Trap | What I do instead |
|---|---|
| kill -9 first | |
| pkill -f python | |
| low free memory | |
| export inside a script | |

### My own notes

| What surprised me | Why |
|---|---|
| | |
| | |
| | |

## 05 · Disk & storage

### The four layers

| Layer | Example and command |
|---|---|
| block device | |
| partition | |
| filesystem | |
| mount point | |

### Commands

| Task | Command |
|---|---|
| devices with filesystem type and mount points | |
| which filesystem holds a path | |
| space per filesystem, with types | |
| inode use | |
| total size of one folder | |
| one level of subfolders, sorted | |
| stay on one filesystem | |
| logical size of a sparse file | |
| mount a filesystem read-only | |
| mount everything in fstab | |
| check fstab before a reboot | |
| active swap | |
| make a sparse file | |
| reserve real blocks fast | |
| write a test file with progress | |

### An fstab line

| Field | What I write and why |
|---|---|
| device field | |
| mount point | |
| type | |
| options | |
| dump and pass | |

### Gotchas

| Trap | What I do instead |
|---|---|
| df and du disagree | |
| rm of a log a service still writes | |
| No space left but df shows space | |
| mounting over a non-empty folder | |
| umount: target is busy | |
| ext4.vhdx on WSL | |

### My own notes

| What surprised me | Why |
|---|---|
| | |
| | |
| | |

## 06 · Networking

### Which layer failed

| Symptom | Layer and next command |
|---|---|
| could not resolve host | |
| connection refused | |
| connection timed out | |
| certificate problem | |
| 4xx or 5xx | |

### Addresses

| Item | Meaning |
|---|---|
| 127.0.0.1 | |
| 0.0.0.0 as a listen address | |
| ports below 1024 | |
| 22 / 53 / 80 / 443 | |
| 5432 / 6006 / 8888 | |

### Commands

| Task | Command |
|---|---|
| interfaces, brief | |
| default gateway | |
| interface and source IP for a destination | |
| listening sockets with processes | |
| filter listeners by port | |
| four pings | |
| resolve the way programs do | |
| ask one DNS server | |
| headers only | |
| follow redirects | |
| fail on HTTP errors, quiet | |
| POST JSON | |
| print only the status code | |
| resume a download | |
| is a TCP port open | |
| serve a folder on loopback only | |

### Gotchas

| Trap | What I do instead |
|---|---|
| ping fails | |
| dig versus getent hosts | |
| curl exit code on a 404 | |
| Bearer $T in single quotes | |
| works on the box, not from the laptop | |
| WSL NAT and localhost | |

### My own notes

| What surprised me | Why |
|---|---|
| | |
| | |
| | |

## 07 · Packages

### How apt works

| Piece | In my words |
|---|---|
| where sources live | |
| what apt update refreshes | |
| where .deb files are cached | |
| what dpkg does | |
| what Signed-By does | |

### Commands

| Task | Command |
|---|---|
| refresh the index | |
| see what would upgrade | |
| upgrade without removing anything | |
| install a local .deb with dependencies | |
| remove but keep config / remove with config | |
| drop unneeded dependencies | |
| installed and candidate version | |
| which package owns a file | |
| files a package installed | |
| download a .deb without installing | |
| freeze a package / list frozen ones | |
| packages I installed on purpose | |
| every match for a command name | |
| forget remembered paths | |

### dpkg -l status

| Letters | Meaning |
|---|---|
| ii | |
| rc | |
| hold | |

### Gotchas

| Trap | What I do instead |
|---|---|
| unable to locate package | |
| dpkg -i and dependencies | |
| apt-key in old guides | |
| sudo pip install | |
| could not get lock | |
| which versus type -a | |

### My own notes

| What surprised me | Why |
|---|---|
| | |
| | |
| | |

## 08 · Shell scripting

### Expansion order

| Step | What happens |
|---|---|
| 1 | |
| 2 | |
| 3 | |
| 4 | |
| 5 | |

### Exit codes

| Code | Meaning |
|---|---|
| 0 | |
| 1 | |
| 2 | |
| 126 | |
| 127 | |
| 128+N | |
| 130 / 137 / 141 | |

### Safety header

| Line | What it does and its limits |
|---|---|
| set -e | |
| set -u | |
| set -o pipefail | |
| trap ... EXIT | |
| trap ... ERR | |

### Parameter expansion

| Task | Syntax |
|---|---|
| default if unset or empty | |
| assign a default | |
| fail with a message if unset | |
| length | |
| substring | |
| basename without a process | |
| dirname without a process | |
| drop the extension / only the extension | |
| replace first / all | |
| upper / lower case | |

### Tests and arguments

| Task | Syntax |
|---|---|
| file / folder exists | |
| empty / non-empty string | |
| glob match | |
| regex match | |
| numeric compare | |
| number of arguments | |
| all arguments, each one word | |
| drop the first argument | |
| parse short options | |

### Arrays

| Task | Syntax |
|---|---|
| define | |
| all elements / count | |
| append | |
| last element | |
| associative array | |
| keys | |
| file into an array | |

### Patterns

| Pattern | Skeleton |
|---|---|
| loop over lines safely | |
| loop over files that may not exist | |
| temp folder that always gets removed | |
| retry a flaky command | |
| here-doc, literal and expanded | |

### Gotchas

| Trap | What I do instead |
|---|---|
| unquoted variable | |
| var = 1 | |
| (( n++ )) under set -e | |
| local out=$(cmd) | |
| pipe into while | |
| grep with no match under set -e | |
| CRLF line endings | |

### My own notes

| What surprised me | Why |
|---|---|
| | |
| | |
| | |

## 09 · SSH & remote work

### The two checks

| Step | Files involved |
|---|---|
| client checks server | |
| server checks client | |
| what ssh-agent does | |
| what never leaves my machine | |

### Files and modes

| File | Mode and purpose |
|---|---|
| ~/.ssh | |
| config | |
| id_ed25519 | |
| id_ed25519.pub | |
| known_hosts | |
| authorized_keys | |

### Commands

| Task | Command |
|---|---|
| new ed25519 key pair | |
| fingerprint of a key | |
| forget a host key | |
| install my public key on a server | |
| load a key into the agent | |
| run one remote command | |
| jump through a bastion | |
| effective config without connecting | |
| debug authentication | |
| copy a folder up | |
| sync a folder with resume | |
| dry run of a mirror with delete | |
| local forward to a remote loopback port | |
| reach a host only the server can see | |
| test sshd config | |

### A config block

| Option | What I set |
|---|---|
| Host | |
| HostName | |
| User | |
| IdentityFile | |
| IdentitiesOnly | |
| ProxyJump | |
| ServerAliveInterval | |

### Gotchas

| Trap | What I do instead |
|---|---|
| Permissions too open | |
| Too many authentication failures | |
| scp port flag versus ssh | |
| rsync src versus src/ | |
| disabling passwords too early | |
| keys under /mnt/c | |

### My own notes

| What surprised me | Why |
|---|---|
| | |
| | |
| | |

## 10 · Services & scheduling

### States and verbs

| Verb | Effect |
|---|---|
| start / stop | |
| enable / disable | |
| enable --now | |
| daemon-reload | |
| reset-failed | |
| mask | |

### Where units live

| Kind | Path |
|---|---|
| my system units | |
| package units | |
| user units | |

### A service unit

| Section or key | What I write |
|---|---|
| [Unit] | |
| [Service] ExecStart | |
| [Service] User, WorkingDirectory | |
| [Service] Restart, RestartSec | |
| [Service] Environment, EnvironmentFile | |
| [Install] | |

### A timer unit

| Key | Meaning |
|---|---|
| OnCalendar | |
| Persistent | |
| RandomizedDelaySec | |
| what gets enabled | |

### crontab fields

| Field or schedule | Value |
|---|---|
| minute | |
| hour | |
| day of month | |
| month | |
| day of week | |
| every 15 minutes | |
| 09:00 Monday to Friday | |
| at boot | |

### Commands

| Task | Command |
|---|---|
| state, PID and last log lines | |
| one-word state for scripts | |
| what is broken | |
| timers with next and last run | |
| logs of one unit, last 50, no pager | |
| follow a unit's log | |
| errors since this boot | |
| edit / list my crontab | |
| run a command as a temporary user unit | |
| check an OnCalendar expression | |
| keep user services after logout | |

### Gotchas

| Trap | What I do instead |
|---|---|
| edited a unit, nothing changed | |
| pipes and ~ in ExecStart | |
| PATH under cron | |
| % in a crontab line | |
| crontab -r | |
| user service at logout | |

### My own notes

| What surprised me | Why |
|---|---|
| | |
| | |
| | |

## 11 · Security & firewall

### Layers

| Layer | What it stops |
|---|---|
| firewall | |
| updates | |
| SSH | |
| secrets | |
| least privilege | |
| logs | |

### Commands

| Task | Command |
|---|---|
| state, defaults and rules of the firewall | |
| default policies | |
| allow SSH with rate limiting | |
| turn the firewall on | |
| delete a rule | |
| test sshd config | |
| effective sshd settings | |
| apply sshd config without dropping sessions | |
| banned addresses | |
| listeners not on loopback | |
| who is logged in | |
| failed SSH logins today | |
| recent sudo commands | |
| check files against a hash list | |
| verify a signature | |
| read a secret without echo | |
| is a file ignored by git | |

### sshd hardening drop-in

| Setting | Value |
|---|---|
| PasswordAuthentication | |
| KbdInteractiveAuthentication | |
| PermitRootLogin | |
| AllowUsers | |
| file name and why | |

### Gotchas

| Trap | What I do instead |
|---|---|
| ufw enable over SSH | |
| Docker and ufw | |
| first value wins in sshd_config.d | |
| secret on the command line | |
| git rm --cached of a secret | |
| last / lastb on 26.04 | |

### My own notes

| What surprised me | Why |
|---|---|
| | |
| | |
| | |

## 12 · Logs & monitoring

### Where logs go

| System | What, where, how to read |
|---|---|
| journald | |
| rsyslog | |
| program-specific files | |
| kernel ring buffer | |
| logrotate | |

### Four questions

| Question | First look, detail, unit to watch |
|---|---|
| CPU busy? | |
| memory full? | |
| disk full? | |
| disk slow? | |
| GPU busy? | |

### Commands

| Task | Command |
|---|---|
| this boot / previous boot | |
| kernel messages | |
| errors and worse since boot | |
| time window | |
| last 50 lines to stdout | |
| ISO timestamps | |
| filter by regex | |
| lines with my tag | |
| journal size / shrink it | |
| follow a file across rotation | |
| search a compressed rotated log | |
| dry run of a logrotate config | |
| logrotate as a normal user | |
| every second, five samples | |
| per-disk utilisation | |
| write a line to the journal with a tag | |
| show output and append to a file | |

### Gotchas

| Trap | What I do instead |
|---|---|
| free memory is low | |
| journalctl in a pipe | |
| -p err without -b | |
| tail -f after rotation | |
| dmesg without sudo | |
| high load, idle CPUs | |

### My own notes

| What surprised me | Why |
|---|---|
| | |
| | |
| | |

## 13 · GPU & CUDA

### Three versions

| Version | Where I read it, what it means |
|---|---|
| driver | |
| CUDA runtime | |
| CUDA toolkit | |
| the rule that links them | |

### Commands

| Task | Command |
|---|---|
| summary | |
| list GPUs | |
| pick fields as CSV | |
| bare numbers for scripts | |
| processes using GPU memory | |
| repeat every N seconds | |
| one line per second per GPU | |
| toolkit version | |
| recommended driver on a real server | |

### Choosing GPUs

| Task | Syntax |
|---|---|
| only GPU 1 | |
| GPUs 0 and 2 | |
| hide all GPUs | |
| make numbering match nvidia-smi | |
| when the variable must be set | |

### From Python

| Task | Call |
|---|---|
| can PyTorch use a GPU | |
| visible GPUs | |
| CUDA runtime of the wheel | |
| free and total memory | |
| allocated versus reserved | |
| what empty_cache returns | |

### Gotchas

| Trap | What I do instead |
|---|---|
| CUDA Version in the header | |
| is_available() False with a working nvidia-smi | |
| Linux driver inside WSL | |
| nvcc missing | |
| stray process holding memory | |

### My own notes

| What surprised me | Why |
|---|---|
| | |
| | |
| | |

## 14 · Python environments

### Four tools

| Tool | When I use it |
|---|---|
| venv | |
| uv | |
| conda (Miniforge) | |
| pipx | |

### What a venv is

| Piece | Meaning |
|---|---|
| bin/activate | |
| bin/python | |
| site-packages | |
| pyvenv.cfg | |
| what activation changes | |

### Commands

| Task | Command |
|---|---|
| create a venv | |
| use it in this shell / leave it | |
| install into the active env safely | |
| save exact versions | |
| rebuild from a list without activating | |
| create a venv with uv and a given Python | |
| add a dependency to a uv project | |
| make .venv match the lock | |
| run inside the project env | |
| install a CLI tool in its own env | |
| download one file of a model | |
| list and clean the model cache | |
| start Jupyter on loopback only | |

### Cache variables

| Variable | What moves |
|---|---|
| HF_HOME | |
| PIP_CACHE_DIR | |
| UV_CACHE_DIR | |
| TORCH_HOME | |

### Gotchas

| Trap | What I do instead |
|---|---|
| externally-managed-environment | |
| sudo pip install | |
| moved a venv folder | |
| pip and python disagree | |
| committing .venv | |
| envs under /mnt/c | |

### My own notes

| What surprised me | Why |
|---|---|
| | |
| | |
| | |

## 15 · Long-running jobs

### Why jobs die

| Step | What happens |
|---|---|
| what the kernel sends | |
| what bash does with it | |
| the default action | |

### Three ways to survive

| Way | Command and when |
|---|---|
| ignore the signal | |
| leave the family | |
| keep a terminal alive elsewhere | |

### Commands

| Task | Command |
|---|---|
| fire and forget, with a log | |
| PID of the last background job | |
| protect a running job | |
| start in a new session | |
| run as a transient user unit | |
| block until a PID exits | |
| new named tmux session | |
| attach or create | |
| create detached, running a command | |
| list sessions | |
| does a session exist (for scripts) | |
| type into a session from outside | |
| print what a pane shows | |
| end a session | |

### tmux keys after the prefix

| Action | Key |
|---|---|
| detach | |
| new window / next / previous | |
| split left and right | |
| split top and bottom | |
| zoom a pane | |
| scroll back | |
| kill a pane | |

### Gotchas

| Trap | What I do instead |
|---|---|
| nohup without a redirect | |
| empty log from Python | |
| Ctrl+b x | |
| nested tmux | |
| tmux and reboots | |
| job reading from the terminal | |

### My own notes

| What surprised me | Why |
|---|---|
| | |
| | |
| | |

## 16 · Docker

### Words

| Word | Meaning |
|---|---|
| image | |
| container | |
| volume | |
| bind mount | |
| registry | |
| build context | |

### Commands

| Task | Command |
|---|---|
| interactive shell, removed on exit | |
| detached, named, port on loopback only | |
| mount a host folder | |
| pass an env file | |
| expose all GPUs | |
| bigger shared memory | |
| running / all containers | |
| follow logs | |
| shell into a running container | |
| stop and remove | |
| build and tag | |
| layers of an image | |
| start a compose project | |
| stop it, keep volumes / delete volumes | |
| disk used by Docker | |
| remove unused images | |

### Dockerfile order

| Line | Why it sits here |
|---|---|
| FROM | |
| WORKDIR | |
| COPY requirements | |
| RUN install | |
| COPY code | |
| CMD | |

### Gotchas

| Trap | What I do instead |
|---|---|
| -p 8080:80 and the firewall | |
| root-owned files in a bind mount | |
| the latest tag | |
| data in the container layer | |
| secrets in ARG or COPY | |
| bus error in a DataLoader | |
| docker group membership | |

### My own notes

| What surprised me | Why |
|---|---|
| | |
| | |
| | |

## 17 · Git

### Four places

| Place | Command that moves changes in or out |
|---|---|
| working tree | |
| staging area | |
| local repository | |
| remote | |
| origin/main | |

### Commands

| Task | Command |
|---|---|
| short status | |
| history graph of all branches | |
| unstaged changes | |
| what will be committed | |
| stage hunk by hunk | |
| replace the last commit | |
| discard unstaged edits | |
| unstage, keep edits | |
| stop tracking, keep the file | |
| create and move to a branch | |
| merge / rebase | |
| shelve work and bring it back | |
| download without changing my work | |
| push and set upstream | |
| safe force push | |
| annotated tag and push it | |

### Undo

| Command | What it keeps and what it destroys |
|---|---|
| reset --soft HEAD~1 | |
| reset --mixed HEAD~1 | |
| reset --hard HEAD~1 | |
| revert COMMIT | |
| reflog | |

### Gotchas

| Trap | What I do instead |
|---|---|
| git add . before .gitignore | |
| committed a secret | |
| rebase on a shared branch | |
| push --force | |
| detached HEAD | |
| already-tracked file in .gitignore | |

### My own notes

| What surprised me | Why |
|---|---|
| | |
| | |
| | |

## 18 · Productivity

### Startup files

| Case or file | What is read, what belongs there |
|---|---|
| login shell | |
| interactive non-login shell | |
| script or cron | |
| ~/.profile | |
| ~/.bashrc | |
| ~/.bash_aliases | |
| ~/.bash_profile | |

### Readline keys

| Action | Key |
|---|---|
| start / end of line | |
| back / forward one word | |
| delete word left | |
| delete to start / end of line | |
| paste what was deleted | |
| search history | |
| last argument of the previous command | |
| edit the line in the editor | |

### History

| Task | Syntax |
|---|---|
| previous command | |
| last argument of the previous line | |
| rerun with a substitution | |
| skip a line from history | |
| timestamps in history | |
| append this session now | |

### Commands

| Task | Command |
|---|---|
| reload config in this shell | |
| is this a login shell | |
| define / remove an alias | |
| bypass an alias | |
| what a name really is | |
| print a function | |
| search man page descriptions | |
| recursive search, only Python files | |
| find files by extension | |
| fuzzy-pick a file | |
| jump to a frequent folder | |
| syntax-check a startup file | |

### Gotchas

| Trap | What I do instead |
|---|---|
| alias missing in tmux or over SSH | |
| PATH from .bashrc under cron | |
| alias inside a script | |
| ! in double quotes | |
| relative symlink to a dotfile | |
| fd and bat on Ubuntu | |

### My own notes

| What surprised me | Why |
|---|---|
| | |
| | |
| | |
