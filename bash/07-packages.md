# 07 · Packages

Install, inspect, pin and remove software on Ubuntu, add third-party repositories safely, and put
your own binaries on the PATH.

## Mental model

`apt` is a client for signed package repositories. It never searches the internet live: it works
from a local copy of each repository's index, which `apt update` refreshes.

```mermaid
flowchart LR
  A["sources in /etc/apt/sources.list.d"] --> B[apt update]
  B --> C["local index in /var/lib/apt/lists"]
  C --> D[apt install pkg]
  D --> E[resolve dependencies]
  E --> F["download .deb files to /var/cache/apt/archives"]
  F --> G[dpkg unpacks and configures]
  G --> H["files in /usr, /etc, /var"]
```

- A **repository** is a URL plus a suite (`resolute`, `resolute-updates`, `resolute-security` on
  26.04) and components (`main`, `universe`, `restricted`, `multiverse`).
- Every repository is signed. apt only trusts it if the source entry points at the right key with
  `Signed-By`. No key, no install.
- A package is a `.deb` archive: files plus metadata (version, dependencies, install scripts).
  `dpkg` is the low-level tool that installs one `.deb`. `apt` sits on top and fetches
  dependencies.
- Packages installed as dependencies are marked "automatic". When nothing needs them any more,
  `apt autoremove` cleans them up.
- Outside apt there are snaps (self-contained, auto-updating, sandboxed) and plain binaries you
  drop into a folder on your `PATH`. Python packages belong in virtual environments (file 14),
  never in system Python with `sudo pip`.

```text
 package file name
 python3.14_3.14.2-1ubuntu1_amd64.deb
 └───┬────┘ └─────┬───────┘ └─┬─┘
    name     version         architecture
            upstream-debian revision

 dpkg -l status columns
 ii  curl   8.18.0-1ubuntu2   amd64   command line tool for transferring data
 ││
 │└─ current state:  i installed, c config-files only, n not installed
 └── desired state:  i install,   r remove,  p purge,  h hold
```

## Commands

### Everyday apt

| Command | What it does |
|---|---|
| `sudo apt update` | Refresh the package index from every source |
| `apt list --upgradable` | What would be upgraded |
| `sudo apt upgrade` | Upgrade installed packages; never removes anything |
| `sudo apt full-upgrade` | Upgrade, removing or adding packages if needed |
| `sudo apt install htop jq` | Install packages and their dependencies |
| `sudo apt install ./tool_1.0_amd64.deb` | Install a local `.deb` and pull its dependencies |
| `sudo apt install pkg=1.2.3-1` | Install a specific version |
| `sudo apt install --no-install-recommends pkg` | Skip recommended extras (smaller servers) |
| `sudo apt remove pkg` | Remove the package, keep its config in `/etc` |
| `sudo apt purge pkg` | Remove the package and its config |
| `sudo apt autoremove` | Remove unneeded automatic dependencies |
| `sudo apt clean` | Delete downloaded `.deb` files from the cache |
| `apt search tensor` | Search names and descriptions |
| `apt show nvtop` | Version, size, dependencies, description |
| `apt list --installed` | Everything installed |
| `apt-cache policy pkg` | Installed and candidate version, and which repo each comes from |
| `apt-cache depends pkg` / `rdepends pkg` | What it needs / what needs it |
| `apt-get download pkg` | Download the `.deb` to the current folder, no root needed |
| `apt why pkg` | Explain why a package is installed (apt 3.1+) |

### dpkg, the low level

| Command | What it does |
|---|---|
| `dpkg -l` | List packages with status columns |
| `dpkg -l 'python3*'` | List matching packages |
| `dpkg -L curl` | Files installed by a package |
| `dpkg -S /usr/bin/ss` | Which package owns a file |
| `dpkg -s curl` | Status and metadata of an installed package |
| `dpkg -c file.deb` / `dpkg -I file.deb` | Contents / metadata of a `.deb` file |
| `sudo dpkg -i file.deb` | Install a `.deb` without resolving dependencies |
| `dpkg --print-architecture` | `amd64` or `arm64` |
| `less /var/log/apt/history.log` | What apt installed, upgraded, removed, and when |

### Holding versions

| Command | What it does |
|---|---|
| `sudo apt-mark hold pkg` | Freeze a package at its current version |
| `sudo apt-mark unhold pkg` | Release it |
| `apt-mark showhold` | List held packages |
| `apt-mark showmanual` | Packages you installed on purpose |
| `sudo apt-mark auto pkg` | Mark as automatic so `autoremove` may take it later |

### Repositories

| Command | What it does |
|---|---|
| `ls /etc/apt/sources.list.d/` | One file per source; `ubuntu.sources` is the base system |
| `cat /etc/apt/sources.list.d/ubuntu.sources` | The deb822 format in use on 26.04 |
| `sudo add-apt-repository ppa:owner/name` | Add a Launchpad PPA and its key |
| `sudo add-apt-repository --remove ppa:owner/name` | Remove it |
| `sudo add-apt-repository universe` | Enable a component |
| `sudo apt modernize-sources` | Convert old `.list` files to `.sources` |
| `sudo install -d -m 0755 /etc/apt/keyrings` | Folder for third-party keys |

`apt-key` is gone from current Ubuntu. Keys go in `/etc/apt/keyrings` and each source names its
own key with `Signed-By`, so a key only vouches for its own repository.

### Snap

| Command | What it does |
|---|---|
| `snap find name` | Search the Snap Store |
| `snap info name` | Channels and versions |
| `sudo snap install name` | Install a snap |
| `sudo snap install name --classic` | Install without the sandbox (editors, SDKs) |
| `snap list` | Installed snaps |
| `sudo snap refresh` | Update now (snaps also update on their own) |
| `sudo snap remove name` | Remove |

### Finding a command

| Command | What it does |
|---|---|
| `echo "$PATH" \| tr ':' '\n'` | The folders searched, in order |
| `command -v python3` | Path bash would run; best in scripts |
| `type -a python3` | Every match, plus aliases, functions, builtins |
| `which -a python3` | Every match on `PATH` (external tool) |
| `hash -r` | Forget remembered paths after moving binaries |

## Recipes

### Routine update on a server

```bash
sudo apt update && apt list --upgradable
sudo apt upgrade
sudo apt autoremove
[ -f /var/run/reboot-required ] && cat /var/run/reboot-required
```

Read the upgradable list first; kernel and driver upgrades on GPU boxes need a planned reboot.

### Add a third-party repository the modern way

```bash
sudo install -d -m 0755 /etc/apt/keyrings
curl -fsSL https://vendor.example.com/apt/key.asc | sudo tee /etc/apt/keyrings/vendor.asc >/dev/null
sudo tee /etc/apt/sources.list.d/vendor.sources >/dev/null <<EOF
Types: deb
URIs: https://vendor.example.com/apt
Suites: $(. /etc/os-release && echo "$VERSION_CODENAME")
Components: main
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/vendor.asc
EOF
sudo apt update
```

Replace the URLs with the vendor's documented ones. Armored keys (`.asc`) work directly; a binary
key would be made with `gpg --dearmor -o vendor.gpg`.

The same source in the older one-line format, still accepted:

```text
deb [arch=amd64 signed-by=/etc/apt/keyrings/vendor.asc] https://vendor.example.com/apt resolute main
```

### Which package gives me this command or file

```bash
dpkg -S "$(command -v ss)"      # installed file -> package
apt-cache policy iproute2       # where it came from
```

For a command you do not have yet, just type it: Ubuntu's command-not-found suggests a package.

### Install a single binary release for yourself

```bash
mkdir -p ~/.local/bin
cd /tmp && curl -fsSLO https://example.com/tool/v1.4.0/tool-linux-amd64.tar.gz
curl -fsSL https://example.com/tool/v1.4.0/SHA256SUMS | grep linux-amd64 | sha256sum -c -
tar -xzf tool-linux-amd64.tar.gz
install -m 0755 tool ~/.local/bin/tool
command -v tool
```

Ubuntu's `~/.profile` adds `~/.local/bin` to `PATH` at login if the folder exists. Use
`sudo install -m 0755 tool /usr/local/bin/` to make it available to every user.

### Freeze the NVIDIA driver during upgrades

```bash
dpkg -l | grep -E '^ii +nvidia-driver'
sudo apt-mark hold nvidia-driver-580     # use the name you saw
apt-mark showhold
```

Held packages show as "kept back" in `apt upgrade`. Unhold on purpose when you want the update.

### Remove a tool completely

```bash
sudo apt purge pkg
sudo apt autoremove --purge
dpkg -l | grep '^rc'            # packages with leftover config files
```

### Check automatic security updates

```bash
cat /etc/apt/apt.conf.d/20auto-upgrades
systemctl status unattended-upgrades --no-pager
sudo unattended-upgrade --dry-run --debug | tail -20
```

`unattended-upgrades` is installed and on by default; it applies security updates daily. Logs are
in `/var/log/unattended-upgrades/`.

### Inspect a .deb before installing it

```bash
mkdir -p ~/lab/pkg && cd ~/lab/pkg
apt-get download jq
dpkg -I jq_*.deb      # metadata and dependencies
dpkg -c jq_*.deb      # files it would install
```

## Gotchas

- `apt install` right after a fresh machine fails with "unable to locate package": run
  `sudo apt update` first.
- `apt upgrade` holds back packages that need new dependencies; `full-upgrade` installs them.
  Read what `full-upgrade` will remove before you say yes.
- `remove` keeps config. Reinstalling brings old settings back. Use `purge` for a clean slate.
- `sudo dpkg -i` does not fetch dependencies. Prefer `sudo apt install ./file.deb`
  (the `./` matters; without it apt searches the repositories).
- Do not use `curl ... | sudo bash` installers blindly. Read the script, or prefer the vendor's
  apt repository with a scoped key.
- Never `sudo pip install` into system Python. Ubuntu marks it externally managed and refuses by
  default; use a venv, `pipx`, or `uv` (file 14).
- `apt-key add` instructions in old guides do not work. Translate them into a key in
  `/etc/apt/keyrings` plus `Signed-By`.
- Two sources for the same package (Ubuntu and a PPA) give surprising versions. Check with
  `apt-cache policy pkg`.
- `which` misses aliases and functions. `type -a` tells the truth about what bash will run.
- After installing a binary into a new `PATH` folder, open a new shell or run `hash -r`.
- Two apt runs at once fail with "could not get lock". Wait for the other one; often it is
  `unattended-upgrades` right after boot. Never delete the lock files.
- WSL note: snaps need systemd, which is on in current Ubuntu WSL images (file 10). If `snap`
  says it cannot communicate with the daemon, systemd is off.

## Drills

Work in `~/lab/pkg`. Drills 1–9 need no sudo.

1. Count how many packages are installed. Then count how many you installed on purpose.

<details><summary>Answer</summary>

```bash
mkdir -p ~/lab/pkg && cd ~/lab/pkg
apt list --installed 2>/dev/null | tail -n +2 | wc -l
apt-mark showmanual | wc -l
```
</details>

2. Find which package owns `/usr/bin/ss`, `/usr/bin/curl` and `/usr/bin/ping`.

<details><summary>Answer</summary>

```bash
dpkg -S /usr/bin/ss /usr/bin/curl /usr/bin/ping
```
</details>

3. List the files the `iproute2` package installs into `/usr/bin` or `/usr/sbin`.

<details><summary>Answer</summary>

```bash
dpkg -L iproute2 | grep -E '/s?bin/'
```
</details>

4. Show the installed and candidate versions of `openssh-server` and `curl`, and which suite each
   comes from.

<details><summary>Answer</summary>

```bash
apt-cache policy openssh-server curl
```
</details>

5. Read the base system sources file and name the suites and components it enables.

<details><summary>Answer</summary>

```bash
grep -E '^(Suites|Components|Signed-By):' /etc/apt/sources.list.d/ubuntu.sources
```
</details>

6. Download the `jq` package without installing it, list its dependencies and the files it holds.

<details><summary>Answer</summary>

```bash
cd ~/lab/pkg
apt-get download jq
dpkg -I jq_*.deb | grep -i depends
dpkg -c jq_*.deb
```
</details>

7. Write (do not install) a deb822 source file `~/lab/pkg/vendor.sources` for a made-up repo, with
   the real codename and architecture filled in by the shell.

<details><summary>Answer</summary>

```bash
cd ~/lab/pkg
cat > vendor.sources <<EOF
Types: deb
URIs: https://vendor.example.com/apt
Suites: $(. /etc/os-release && echo "$VERSION_CODENAME")
Components: main
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/vendor.asc
EOF
cat vendor.sources
```
</details>

8. Make a tiny "binary" `hello-lab` in `~/lab/pkg/bin`, put that folder first on `PATH` for this
   shell only, and show how `command -v` and `type -a` find it.

<details><summary>Answer</summary>

```bash
mkdir -p ~/lab/pkg/bin
printf '#!/usr/bin/env bash\necho hello from lab\n' > ~/lab/pkg/bin/hello-lab
chmod +x ~/lab/pkg/bin/hello-lab
export PATH="$HOME/lab/pkg/bin:$PATH"
command -v hello-lab
type -a hello-lab
hello-lab
```
</details>

9. Shadow `ls` with a script of the same name in `~/lab/pkg/bin`. What does `type -a ls` show, and
   why does `ls` in your shell still behave the same? Clean up afterwards.

<details><summary>Answer</summary>

```bash
printf '#!/usr/bin/env bash\necho fake ls\n' > ~/lab/pkg/bin/ls && chmod +x ~/lab/pkg/bin/ls
hash -r
type -a ls        # alias first (ls --color=auto), then lab bin, then /usr/bin/ls
\ls               # backslash skips the alias, so the fake script runs
rm ~/lab/pkg/bin/ls && hash -r
```
</details>

10. Needs sudo. Install `tree`, check where its binary landed, then purge it and confirm no `rc`
    entry is left.

<details><summary>Answer</summary>

```bash
sudo apt update
sudo apt install tree
dpkg -L tree | grep bin
sudo apt purge tree
dpkg -l tree | tail -1     # un or no entry, not rc
```
</details>

11. Needs sudo. Hold `tree` (install it first), see it in `showhold`, then unhold and remove it.

<details><summary>Answer</summary>

```bash
sudo apt install tree
sudo apt-mark hold tree
apt-mark showhold
sudo apt-mark unhold tree
sudo apt purge tree
```
</details>

12. Needs sudo. Install a local `.deb` with apt so dependencies resolve: use the `jq` file from
    drill 6. Then find the install in the apt history log.

<details><summary>Answer</summary>

```bash
cd ~/lab/pkg
sudo apt install ./jq_*.deb
grep -A3 'jq' /var/log/apt/history.log | tail -8
```
</details>

## Next

→ [08 · Shell scripting](08-shell-scripting.md)
