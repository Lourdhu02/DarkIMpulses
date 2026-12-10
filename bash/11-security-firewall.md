# 11 · Security & firewall

Lock down a personal or GPU server: patch it, close ports, harden SSH, and keep secrets out of sight.

## Mental model

A GPU box is a juicy target. It has expensive compute (crypto miners love it), model weights,
datasets, and API tokens in `.env` files. Most break-ins are boring: a weak password on SSH,
an unpatched service, a Jupyter server open to the internet with no token, a key pushed to git.

Security is **layers**. Each layer assumes the one in front of it may fail.

```mermaid
flowchart LR
  A[Password guessing on SSH] --> F[Firewall: ufw default deny]
  B[Open Jupyter / dashboard port] --> F
  C[Known bug in old package] --> U[Updates: unattended-upgrades]
  D[Leaked token in git or history] --> S[Secrets: chmod 600, .gitignore]
  F --> H[SSH: keys only, no root, fail2ban]
  U --> P[Least privilege: normal user + sudo]
  H --> P
  S --> P
  P --> L[Logs: auth.log, journal, sudo log]
```

Principles that cover most cases:

- **Least privilege.** Work as a normal user. Use `sudo` per command, not a root shell.
  Services run as their own user. Files get the narrowest mode that works.
- **Small surface.** Only SSH is reachable from outside. Everything else (Jupyter, TensorBoard,
  Grafana, vLLM) binds to `127.0.0.1` and you reach it through an SSH tunnel (file 09).
- **Patch on autopilot.** Security updates install themselves daily.
- **Know what normal looks like.** Check open ports, logins, and logs now, so you notice change.

What the firewall sees, per packet:

```text
incoming packet ──► ufw rules (top to bottom, first match wins)
                     1  22/tcp   LIMIT IN   Anywhere      ← SSH, rate-limited
                     2  8888     DENY  IN   Anywhere      ← explicit deny (optional)
                     -  default: deny (incoming)          ← everything else dropped
outgoing packet ──► default: allow (outgoing)
```

WSL note: in WSL the Windows firewall sits in front of the Linux VM, and Windows decides what the
outside world can reach. `ufw` inside WSL is mostly for learning the commands. On a real server
or cloud VM, ufw (plus the cloud security group) is the real gate.

## Commands

### Updates

| Command | What it does |
|---|---|
| `sudo apt update && sudo apt upgrade` | Refresh package lists, install all upgrades |
| `apt list --upgradable` | Show what would be upgraded |
| `cat /etc/apt/apt.conf.d/20auto-upgrades` | Check that daily unattended upgrades are on (`"1"`) |
| `sudo dpkg-reconfigure -plow unattended-upgrades` | Turn automatic security updates on or off |
| `sudo unattended-upgrade --dry-run --debug` | Show what the automatic job would do |
| `ls /var/log/unattended-upgrades/` | Logs of past automatic runs |
| `cat /var/run/reboot-required` | Exists if a kernel or libc update needs a reboot |

### Firewall (ufw)

`ufw` is not installed in a fresh WSL image: `sudo apt install ufw`. Most server images have it.

| Command | What it does |
|---|---|
| `sudo ufw status verbose` | Show state, defaults, and rules |
| `sudo ufw default deny incoming` | Drop all inbound traffic unless a rule allows it |
| `sudo ufw default allow outgoing` | Allow outbound (apt, pip, model downloads) |
| `sudo ufw allow OpenSSH` | Allow SSH using the app profile (`sudo ufw app list`) |
| `sudo ufw limit ssh` | Allow SSH but block IPs with 6+ connections in 30 s |
| `sudo ufw allow from 203.0.113.7 to any port 22 proto tcp` | Allow SSH from one IP only |
| `sudo ufw enable` | Turn the firewall on (allow SSH first) |
| `sudo ufw status numbered` | Rules with numbers for deletion |
| `sudo ufw delete 3` | Delete rule number 3 |
| `sudo ufw delete allow 8888/tcp` | Delete a rule by its text |
| `sudo ufw disable` | Turn it off (rules are kept) |

### SSH and intrusion checks

| Command | What it does |
|---|---|
| `sudo sshd -t` | Test sshd config syntax before reloading |
| `sudo sshd -T \| grep -Ei 'passwordauth\|permitroot'` | Show the effective settings |
| `sudo systemctl reload ssh` | Apply config without dropping sessions |
| `sudo apt install fail2ban` | Ban IPs that fail SSH logins repeatedly |
| `sudo fail2ban-client status sshd` | Show failures and banned IPs for the SSH jail |
| `sudo fail2ban-client set sshd unbanip 203.0.113.7` | Unban an address |

### Who is here, what is open

| Command | What it does |
|---|---|
| `ss -tulpn` | Listening TCP/UDP sockets with process (`sudo` to see all processes); old name `netstat` |
| `who` | Users logged in now |
| `w` | Logged-in users plus what they are running and load |
| `last -n 20` | Recent logins and reboots (package `wtmpdb` on 26.04) |
| `lastb` | Failed logins (older releases only; see Gotchas) |
| `sudo journalctl -u ssh --since today` | SSH daemon log: accepted and failed logins |
| `sudo grep 'Failed password' /var/log/auth.log` | Failed password attempts (rsyslog file) |
| `sudo journalctl _COMM=sudo -n 20` | Recent sudo use: who ran what |

### Integrity and secrets

| Command | What it does |
|---|---|
| `sha256sum file.iso` | Print the SHA-256 hash of a file |
| `sha256sum -c SHA256SUMS --ignore-missing` | Check files against a published hash list |
| `gpg --verify SHA256SUMS.gpg SHA256SUMS` | Check that the hash list was signed by the vendor key |
| `chmod 600 .env` | Owner read/write only |
| `git check-ignore -v .env` | Confirm git ignores the file, and which rule does it |
| `read -rs HF_TOKEN && export HF_TOKEN` | Type a secret without echo or history |
| `history -d 1234` | Delete one history entry |
| `history -c && history -w` | Clear the session history and overwrite the file |

## Recipes

### First ten minutes on a new server

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install ufw fail2ban
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw limit OpenSSH
sudo ufw enable
sudo ufw status verbose
```

Patch, then close everything except SSH. `limit` adds rate limiting on top of allow.

### Harden SSH with a drop-in file

```bash
# keep a second SSH session open while you do this
sudo tee /etc/ssh/sshd_config.d/00-hardening.conf >/dev/null <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
PubkeyAuthentication yes
AllowUsers alice
EOF
sudo sshd -t && sudo systemctl reload ssh
sudo sshd -T | grep -Ei 'passwordauthentication|permitrootlogin'
```

Keys only, no root, one allowed user. The `00-` prefix matters: the first value read wins.

### Keep Jupyter off the internet

```bash
jupyter lab --no-browser --ip 127.0.0.1 --port 8888   # on the server
ssh -N -L 8888:localhost:8888 alice@gpu-box             # on your laptop
```

The port never opens in the firewall. Only someone with your SSH key can reach it.

### Audit open ports

```bash
sudo ss -tulpn | awk 'NR==1 || $5 !~ /^(127\.0\.0\.1|\[::1\])/'
```

Lists every listener not bound to localhost. Each line should be something you expect.

### Check who tried to get in

```bash
sudo journalctl -u ssh --since "24 hours ago" -g 'Failed|Invalid user' --no-pager \
  | grep -oE 'from [0-9a-f.:]+' | sort | uniq -c | sort -rn | head
```

Top source addresses of failed SSH logins in the last day.

### Verify a download before using it

```bash
cd ~/Downloads
sha256sum -c SHA256SUMS --ignore-missing
gpg --verify SHA256SUMS.gpg SHA256SUMS
```

The hash proves the file is intact. The signature proves the hash list came from the vendor.

### Store an API token safely

```bash
umask 077
printf 'HF_TOKEN=%s\n' "$(read -rsp 'token: ' t && echo "$t")" > .env
echo '.env' >> .gitignore
ls -l .env        # -rw------- 1 alice alice ...
```

`umask 077` makes the new file private from the start; the token never hits history.

### See what was done with sudo

```bash
sudo journalctl _COMM=sudo --since today -o short-iso | grep COMMAND
```

Every sudo call is logged with user, directory, and command.

## Gotchas

- Enabling ufw over SSH without `allow OpenSSH` first locks you out. Allow, check, then enable.
- Docker publishes ports by writing its own iptables rules, which bypass ufw. Bind containers to
  `127.0.0.1:8888:8888` instead of `8888:8888` (file 16).
- `sshd_config.d/*.conf` files load in name order and the **first** value wins. Cloud images
  ship `50-cloud-init.conf` that may set `PasswordAuthentication yes`; name yours `00-...`.
- Always run `sudo sshd -t` before reloading, and keep a second session open in case of a typo.
- On Ubuntu 22.10+ sshd is socket-activated. Changing the `Port` needs a
  `sudo systemctl daemon-reload && sudo systemctl restart ssh.socket`, not only a reload.
- Ubuntu 26.04 dropped `last`/`lastb` from util-linux. `sudo apt install wtmpdb` gives `last`
  back; for failed logins use the SSH journal or `auth.log`. Check with `type last lastb`.
- Ubuntu 26.04 uses `sudo-rs` as `sudo` (`sudo --version`). Daily use is the same; some rare
  sudoers options differ.
- A secret typed on the command line is in `~/.bash_history`. Ubuntu's `~/.bashrc` sets
  `HISTCONTROL=ignoreboth`, so a leading space skips history. Better: `read -rs`.
- `git rm --cached .env` stops tracking, but the secret stays in history. Rotate the key.
- `chmod 600` on `/mnt/c/...` does nothing by default: Windows drives ignore Linux modes. Keep
  secrets in your Linux home.
- `0.0.0.0` in `ss` output means "all interfaces". That is how dashboards leak.

## Drills

Work in `~/lab/security`. Drills that need `sudo` say so; none change firewall state on WSL
unless you choose to.

```bash
mkdir -p ~/lab/security && cd ~/lab/security
```

1. Check whether unattended upgrades are on, and whether a reboot is pending.

<details><summary>Answer</summary>

```bash
cat /etc/apt/apt.conf.d/20auto-upgrades
test -f /var/run/reboot-required && echo "reboot needed" || echo "no reboot needed"
```
</details>

2. List all listening sockets. Which are bound only to localhost?

<details><summary>Answer</summary>

```bash
ss -tulpn
ss -tuln | grep -E '127\.0\.0\.1|\[::1\]'
```
</details>

3. Start a throwaway web server on port 8765 bound to localhost, find it in `ss`, then stop it.

<details><summary>Answer</summary>

```bash
python3 -m http.server 8765 --bind 127.0.0.1 &
ss -tlnp | grep 8765
kill %1
```
</details>

4. Do the same bound to all interfaces. How does the `ss` line differ, and why does it matter?

<details><summary>Answer</summary>

```bash
python3 -m http.server 8765 --bind 0.0.0.0 &
ss -tlnp | grep 8765      # 0.0.0.0:8765 = reachable from the network
kill %1
```
</details>

5. Show who is logged in and what they run. Then count your own logins in the journal today.

<details><summary>Answer</summary>

```bash
who; w
journalctl --since today -g "session opened for user $USER" --no-pager | wc -l
```
</details>

6. Create `secret.env` with a fake token so that it is private from birth. Check its mode.

<details><summary>Answer</summary>

```bash
(umask 077; echo 'API_KEY=fake-123' > secret.env)
stat -c '%A %n' secret.env     # -rw-------
```
</details>

7. Make a git repo, ignore `*.env`, and prove git will not add `secret.env`.

<details><summary>Answer</summary>

```bash
git init -q repo && cd repo
cp ../secret.env . && echo '*.env' > .gitignore
git check-ignore -v secret.env
git status --short          # secret.env not listed
cd ..
```
</details>

8. Type a command with a leading space and confirm it is not in history.

<details><summary>Answer</summary>

```bash
echo "$HISTCONTROL"         # ignoreboth or ignorespace
 echo hidden-command
history | tail -3
```
</details>

9. Read a fake token into a variable without echo, export it, and check its length only.

<details><summary>Answer</summary>

```bash
read -rsp 'token: ' TOKEN; echo
export TOKEN
echo "${#TOKEN} chars"
unset TOKEN
```
</details>

10. Create two files and a `SHA256SUMS` list. Corrupt one file and make the check fail.

<details><summary>Answer</summary>

```bash
echo a > a.bin; echo b > b.bin
sha256sum a.bin b.bin > SHA256SUMS
sha256sum -c SHA256SUMS
echo x >> b.bin
sha256sum -c SHA256SUMS     # b.bin: FAILED
```
</details>

11. Sign `SHA256SUMS` with a throwaway GPG key in a private keyring and verify it.

<details><summary>Answer</summary>

```bash
export GNUPGHOME=~/lab/security/gnupg && mkdir -m 700 -p "$GNUPGHOME"
gpg --batch --passphrase '' --quick-gen-key 'lab <lab@example.invalid>' default default never
gpg --detach-sign --armor -o SHA256SUMS.asc SHA256SUMS
gpg --verify SHA256SUMS.asc SHA256SUMS
unset GNUPGHOME
```
</details>

12. (sudo) Show the last 10 sudo commands with ISO timestamps.

<details><summary>Answer</summary>

```bash
sudo journalctl _COMM=sudo -o short-iso --no-pager | grep COMMAND | tail -10
```
</details>

13. (sudo, real server or WSL for practice) Install ufw, set defaults, allow SSH with limit,
    enable, list numbered rules, delete one, then disable.

<details><summary>Answer</summary>

```bash
sudo apt install ufw
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw limit OpenSSH          # or: sudo ufw limit 22/tcp
sudo ufw allow 8765/tcp
sudo ufw enable
sudo ufw status numbered
sudo ufw delete allow 8765/tcp
sudo ufw disable                # on WSL; keep it on a server
```
</details>

14. (sudo) Print the effective sshd settings for password auth and root login.
    Needs `openssh-server` installed.

<details><summary>Answer</summary>

```bash
sudo sshd -T | grep -Ei '^(passwordauthentication|permitrootlogin|pubkeyauthentication)'
```
</details>

## Next

→ [12 · Logs & monitoring](12-logs-monitoring.md)
