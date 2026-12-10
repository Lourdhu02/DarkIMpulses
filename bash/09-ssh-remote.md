# 09 · SSH & remote work

Log in to remote GPU machines with keys, name them in a config file, copy data both ways, and
tunnel to Jupyter or TensorBoard running on the far side.

## Mental model

SSH checks two identities. First your client checks the **server** against `~/.ssh/known_hosts`.
Then the server checks **you**, usually by asking you to sign something with a private key whose
public half is listed in its `~/.ssh/authorized_keys`. The private key never leaves your machine.

```mermaid
flowchart TD
  A[ssh gpu-box] --> B["read ~/.ssh/config"]
  B --> C["TCP connect to HostName:Port"]
  C --> D[server sends its host key]
  D --> E{in known_hosts?}
  E -- no --> F[ask you to accept fingerprint]
  E -- changed --> G[refuse: possible attack]
  E -- yes --> H[encrypted channel]
  F --> H
  H --> I[client offers public key]
  I --> J{in authorized_keys?}
  J -- yes --> K[client signs challenge with private key]
  K --> L[shell or command runs]
  J -- no --> M[password, if allowed, or denied]
```

- A key pair is two files: `id_ed25519` (private, keep it, protect with a passphrase) and
  `id_ed25519.pub` (public, give it to any server).
- `ssh-agent` holds decrypted keys in memory so you type the passphrase once per session.
- `~/.ssh/config` turns `ssh -p 2222 -i ~/.ssh/lab ubuntu@203.0.113.7` into `ssh gpu`.
  `scp`, `rsync`, `sftp` and VS Code Remote all read it.
- SSH refuses keys and configs that other users can read or write. Permissions matter here.
- One SSH connection can carry other TCP traffic: that is port forwarding, and it is how you reach
  services bound to `127.0.0.1` on a remote box.

```text
 ~/.ssh/                     drwx------  700   only you
 ├── config                  -rw-------  600
 ├── id_ed25519              -rw-------  600   private key
 ├── id_ed25519.pub          -rw-r--r--  644   public key, safe to share
 ├── known_hosts             -rw-------  600   servers you trust
 └── authorized_keys         -rw-------  600   (on servers) who may log in

 local forward:  ssh -L 8888:localhost:8888 gpu
 laptop:8888  ==>  [ ssh tunnel ]  ==>  gpu: localhost:8888 (jupyter)
```

## Commands

### Keys and agent

| Command | What it does |
|---|---|
| `ssh-keygen -t ed25519 -C "you@laptop"` | New key pair in `~/.ssh/id_ed25519` |
| `ssh-keygen -t ed25519 -f ~/.ssh/gpu -C gpu` | Key pair with a chosen name |
| `ssh-keygen -p -f ~/.ssh/id_ed25519` | Change or add a passphrase |
| `ssh-keygen -lf ~/.ssh/id_ed25519.pub` | Show a key's fingerprint |
| `ssh-keygen -R gpu.example.com` | Remove a host from `known_hosts` |
| `ssh-keyscan -t ed25519 host` | Print a server's host key |
| `ssh-copy-id -i ~/.ssh/gpu.pub user@host` | Append your public key to the server's `authorized_keys` |
| `eval "$(ssh-agent -s)"` | Start an agent for this shell |
| `ssh-add ~/.ssh/gpu` | Load a key into the agent |
| `ssh-add -l` / `ssh-add -D` | List / remove loaded keys |

### Connecting

| Command | What it does |
|---|---|
| `ssh user@host` | Log in |
| `ssh -p 2222 user@host` | Non-default port |
| `ssh -i ~/.ssh/gpu user@host` | Use a specific key |
| `ssh gpu 'nvidia-smi'` | Run one command, print output, exit |
| `ssh -t gpu htop` | Force a terminal for interactive programs |
| `ssh -J bastion gpu` | Jump through a bastion host |
| `ssh -v gpu` | Debug output: which config, keys, and auth methods |
| `ssh -G gpu` | Print the effective config for a host, no connection |
| `~.` (after Enter) | Kill a frozen session |

### Copying

| Command | What it does |
|---|---|
| `scp file gpu:/data/` | Copy a file up |
| `scp gpu:/data/out.csv .` | Copy a file down |
| `scp -r runs/ gpu:/data/runs` | Copy a folder |
| `scp -P 2222 file user@host:` | Port is capital `-P` for scp |
| `rsync -avzP src/ gpu:/data/src/` | Sync a folder: archive, verbose, compress, progress and resume |
| `rsync -avzP --delete src/ gpu:/data/src/` | Also delete remote files missing locally |
| `rsync -avn --delete src/ dst/` | Dry run: show what would change |
| `rsync -avP --exclude '.venv' --exclude '*.pt' . gpu:proj/` | Skip patterns |
| `sftp gpu` | Interactive: `ls`, `cd`, `get`, `put`, `lcd`, `bye` |

`rsync` must be installed on both ends. Trailing slash on the source means "the contents of".

### Port forwarding

| Command | What it does |
|---|---|
| `ssh -N -L 8888:localhost:8888 gpu` | Local port 8888 reaches the remote's `localhost:8888` |
| `ssh -N -L 6006:localhost:6006 -L 8888:localhost:8888 gpu` | Several at once |
| `ssh -N -L 5433:db.internal:5432 gpu` | Reach a host only the server can see |
| `ssh -N -R 9000:localhost:8000 gpu` | Remote port 9000 reaches your local 8000 |
| `ssh -N -D 1080 gpu` | SOCKS proxy through the server |
| `ssh -f -N -L ...` | Same, in the background |

`-N` means no remote command, just the tunnel.

### Server side

| Command | What it does |
|---|---|
| `sudo apt install openssh-server` | Install the SSH server |
| `systemctl status ssh` | Is it running (on Ubuntu the unit is `ssh`, socket-activated) |
| `sudo sshd -t` | Test the config for errors |
| `sudo sshd -T \| grep -i passwordauth` | Effective settings |
| `sudo journalctl -u ssh -f` | Watch login attempts |
| `ls /etc/ssh/sshd_config.d/` | Drop-in config folder, included first |

## Recipes

### First key and first login

```bash
ssh-keygen -t ed25519 -C "$USER@$(hostname)"
ssh-copy-id -i ~/.ssh/id_ed25519.pub ubuntu@203.0.113.7
ssh ubuntu@203.0.113.7
```

Use a passphrase. With the agent, you still only type it once per session.

### A config file for your machines

```bash
mkdir -p ~/.ssh && chmod 700 ~/.ssh
cat >> ~/.ssh/config <<'EOF'
Host *
    ServerAliveInterval 30
    ServerAliveCountMax 3
    AddKeysToAgent yes

Host bastion
    HostName bastion.example.com
    User ubuntu
    IdentityFile ~/.ssh/gpu

Host gpu
    HostName 10.0.3.15
    User ubuntu
    Port 22
    IdentityFile ~/.ssh/gpu
    IdentitiesOnly yes
    ProxyJump bastion
EOF
chmod 600 ~/.ssh/config
```

For each option, the first value found wins, so put specific `Host` blocks before broad ones
if they set the same option. The keepalives stop idle sessions from being cut by NAT and firewalls.

### Jupyter and TensorBoard on a remote GPU box

```bash
# on the server, inside tmux:
jupyter lab --no-browser --port 8888 --ip 127.0.0.1
tensorboard --logdir runs --port 6006 --host 127.0.0.1
# on your machine:
ssh -N -L 8888:localhost:8888 -L 6006:localhost:6006 gpu
# browse http://localhost:8888 and http://localhost:6006
```

The services stay private on the server; only your tunnel reaches them.

### Push code, pull results

```bash
rsync -avzP --exclude '.git' --exclude '.venv' ./ gpu:~/proj/
ssh gpu 'cd ~/proj && nohup python train.py > train.log 2>&1 &'
rsync -avzP gpu:~/proj/checkpoints/ ./checkpoints/
```

Re-running `rsync` copies only what changed, and `-P` resumes partial files.

### Mirror a folder exactly, safely

```bash
rsync -avn --delete data/ gpu:/data/ds/    # read the list first
rsync -av  --delete data/ gpu:/data/ds/
```

`--delete` with the wrong slash or path empties the destination. Always dry run first.

### Harden a new server

```bash
sudo tee /etc/ssh/sshd_config.d/10-hardening.conf >/dev/null <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
EOF
sudo sshd -t && sudo systemctl restart ssh
```

Keep your current session open and test a new login in a second terminal before you log out.

### A host key changed

```bash
ssh-keygen -R 10.0.3.15
ssh gpu      # verify the new fingerprint with the provider before typing yes
```

Normal after a server is rebuilt on the same IP. Suspicious otherwise.

## Gotchas

- `Permissions 0644 for 'id_ed25519' are too open`: run `chmod 600` on the private key and
  `chmod 700 ~/.ssh`. On the server, a group-writable home or `.ssh` also silently blocks keys.
- `Too many authentication failures`: the agent offered too many keys. Add
  `IdentitiesOnly yes` and an `IdentityFile` for that host.
- Never copy the private key to servers. Use `ProxyJump` instead of hopping with keys on the
  bastion. Avoid agent forwarding (`-A`) on shared machines.
- `scp` uses `-P` for port, `ssh` uses `-p`. `rsync` takes `-e 'ssh -p 2222'`, or use a config host.
- `rsync src dst/` copies the folder `src` into `dst/src`; `rsync src/ dst/` copies its contents.
- A tunnel fails with "address already in use" when the local port is taken; pick another, such
  as `-L 18888:localhost:8888`.
- Disabling passwords before your key works locks you out. Test, then harden.
- On Ubuntu, `sshd` is started by `ssh.socket`. If you change `Port`, run
  `sudo systemctl daemon-reload` and `sudo systemctl restart ssh.socket`.
- A closed laptop kills the SSH session and the job in it. Run long jobs in `tmux` (file 15).
- WSL note: Windows keys live in `C:\Users\<you>\.ssh`, WSL keys in `~/.ssh`. They are separate,
  and so are the Windows OpenSSH agent and the WSL agent. Copy a key from `/mnt/c/...` into
  `~/.ssh` and `chmod 600` it; files under `/mnt/c` usually show as too open and are refused.

## Drills

Work in `~/lab/ssh`. Drills 1–4 need nothing extra. Drills 5–12 log in to your own machine and
need the SSH server: `sudo apt install openssh-server`, then `systemctl status ssh`. They add a
lab key to `~/.ssh/authorized_keys`; drill 12 removes it.

1. Generate an ed25519 key pair `~/lab/ssh/id_lab` with an empty passphrase (lab only) and the
   comment `lab`. Show its fingerprint and permissions.

<details><summary>Answer</summary>

```bash
mkdir -p ~/lab/ssh && cd ~/lab/ssh
ssh-keygen -t ed25519 -f ~/lab/ssh/id_lab -N '' -C lab
ssh-keygen -lf id_lab.pub
ls -l id_lab id_lab.pub
```
</details>

2. Write a lab config `~/lab/ssh/config` with a host `me` pointing at `localhost`, your user, port
   22, the lab key, `IdentitiesOnly yes`. Print the effective settings without connecting.

<details><summary>Answer</summary>

```bash
cat > ~/lab/ssh/config <<EOF
Host me
    HostName localhost
    User $USER
    Port 22
    IdentityFile ~/lab/ssh/id_lab
    IdentitiesOnly yes
    ServerAliveInterval 30
EOF
chmod 600 ~/lab/ssh/config
ssh -F ~/lab/ssh/config -G me | grep -E '^(hostname|user|port|identityfile|serveraliveinterval) '
```
</details>

3. Use `rsync` locally: make `src/` with 3 files, sync to `dst/`, delete one file in `src/`, then
   dry run and real run with `--delete`.

<details><summary>Answer</summary>

```bash
cd ~/lab/ssh && mkdir -p src && touch src/{a,b,c}.txt
rsync -av src/ dst/
rm src/b.txt
rsync -avn --delete src/ dst/   # "deleting b.txt"
rsync -av --delete src/ dst/ && ls dst
```
</details>

4. Show the slash difference: `rsync -a src dst2/` versus `rsync -a src/ dst3/`.

<details><summary>Answer</summary>

```bash
cd ~/lab/ssh
rsync -a src dst2/ && find dst2    # dst2/src/...
rsync -a src/ dst3/ && find dst3   # dst3/a.txt ...
```
</details>

5. Needs openssh-server. Authorise the lab key for your own account and log in with the lab
   config. Accept the host key.

<details><summary>Answer</summary>

```bash
mkdir -p ~/.ssh && chmod 700 ~/.ssh
cat ~/lab/ssh/id_lab.pub >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
ssh -F ~/lab/ssh/config me 'echo logged in as $(whoami) on $(hostname)'
```
</details>

6. Run three remote commands in one call and capture the output in a local file.

<details><summary>Answer</summary>

```bash
ssh -F ~/lab/ssh/config me 'uptime; df -h ~; nproc' > ~/lab/ssh/remote.txt
cat ~/lab/ssh/remote.txt
```
</details>

7. Copy `src/` to `~/lab/ssh/remote-copy` over SSH with `scp -r`, then with `rsync`.

<details><summary>Answer</summary>

```bash
cd ~/lab/ssh
scp -F config -r src me:lab/ssh/remote-copy
rsync -avP -e 'ssh -F ~/lab/ssh/config' src/ me:lab/ssh/remote-rsync/
ls remote-copy remote-rsync
```
</details>

8. Start a web server bound to `127.0.0.1:8000`, then reach it through an SSH tunnel on local
   port 9000.

<details><summary>Answer</summary>

```bash
cd ~/lab/ssh && python3 -m http.server 8000 --bind 127.0.0.1 &
ssh -F config -f -N -L 9000:localhost:8000 me
curl -s http://localhost:9000/ | head -5
pkill -f 'ssh -F config -f -N -L 9000'; kill %1
```
</details>

9. Watch the authentication steps with `ssh -v` and find the line that says which key was
   accepted.

<details><summary>Answer</summary>

```bash
ssh -v -F ~/lab/ssh/config me true 2>&1 | grep -iE 'offering|accepted|authenticated'
```
</details>

10. Put a passphrase on a copy of the key, load it into a fresh agent, and log in without typing
    the passphrase again.

<details><summary>Answer</summary>

```bash
cd ~/lab/ssh && cp id_lab id_lab2 && cp id_lab.pub id_lab2.pub
ssh-keygen -p -f id_lab2           # set a passphrase
eval "$(ssh-agent -s)"
ssh-add ~/lab/ssh/id_lab2 && ssh-add -l
ssh -o IdentitiesOnly=yes -i ~/lab/ssh/id_lab2 localhost true && echo ok
ssh-agent -k
```
</details>

11. Remove `localhost` from `known_hosts`, connect again and see the first-contact prompt. Compare
    the fingerprint with `ssh-keyscan`.

<details><summary>Answer</summary>

```bash
ssh-keygen -R localhost
ssh-keyscan -t ed25519 localhost 2>/dev/null | ssh-keygen -lf -
ssh -F ~/lab/ssh/config me true     # compare the fingerprint shown, then yes
```
</details>

12. Clean up: remove the lab key line from `authorized_keys` and confirm login with it now fails.

<details><summary>Answer</summary>

```bash
grep -v -F "$(cat ~/lab/ssh/id_lab.pub)" ~/.ssh/authorized_keys > ~/lab/ssh/ak.tmp
cat ~/lab/ssh/ak.tmp > ~/.ssh/authorized_keys && rm ~/lab/ssh/ak.tmp
ssh -F ~/lab/ssh/config -o BatchMode=yes me true || echo "denied, as expected"
```
</details>

## Next

→ [10 · Services & scheduling](10-services-scheduling.md)
