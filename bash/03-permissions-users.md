# 03 · Permissions & users

Read and change who can read, write, and run each file, and manage users, groups, and sudo.

## Mental model

Every process runs as a **user** (a number, the UID) with one primary group and some extra groups
(GIDs). Every file has one owner user, one owner group, and a set of permission bits. The kernel
compares the two on every access.

- UID 0 is `root`. Root skips almost all permission checks.
- UIDs 1–999 are system accounts for services (`www-data`, `postgres`, `systemd-*`).
- UIDs from 1000 up are humans. The first user created on Ubuntu or WSL gets 1000.
- Names are only labels. The disk stores numbers; `ls -l` looks the names up in `/etc/passwd`
  and `/etc/group`. Copy files between machines and the same UID may mean a different person.

The kernel picks exactly one class for you, in this order, and uses only that class's bits:

```mermaid
flowchart TD
  A[Process wants to open file] --> R{UID is 0?}
  R -- yes --> OK[Allowed, mostly]
  R -- no --> O{UID = file owner?}
  O -- yes --> U[Use owner bits]
  O -- no --> G{File group in my groups?}
  G -- yes --> GB[Use group bits]
  G -- no --> OT[Use other bits]
```

So an owner with `r--` cannot write even if "other" has `rw-`. Classes do not add up.

```text
 -rwxr-xr--  1  alice  ml  4096  Dec 10 14:00  train.sh
 │└┬┘└┬┘└┬┘     │      │
 │ │  │  │      owner  group
 │ │  │  └── other:  r--  read only                 = 4
 │ │  └───── group:  r-x  read + execute            = 4+1 = 5
 │ └──────── owner:  rwx  read + write + execute    = 4+2+1 = 7
 └────────── type:   - file, d directory, l symlink, c/b device, s socket, p pipe

                                       octal: 754
```

The same three letters mean different things on a directory:

| Bit | On a file | On a directory |
|---|---|---|
| `r` (4) | Read contents | List names inside (`ls`) |
| `w` (2) | Change contents | Create, delete, rename entries inside |
| `x` (1) | Run as a program | Enter it (`cd`) and reach files inside by name |

Deleting a file needs `w` on the **directory**, not on the file. A read-only file in your own
folder can still be deleted.

## Commands

### Who am I

| Command | What it does |
|---|---|
| `whoami` | Your user name. |
| `id` | UID, GID, and all groups. `id alice` for another user. |
| `groups` | Your group names only. |
| `getent passwd alice` | Look up a user (works with LDAP too). `getent group docker` for a group. |
| `cat /etc/passwd` | `name:x:UID:GID:comment:home:shell`, one line per user. World-readable. |
| `cat /etc/group` | `group:x:GID:member1,member2`. |
| `sudo cat /etc/shadow` | Password hashes and aging. Readable by root and group `shadow` only. |
| `who` / `w` | Who is logged in, and what they run. |

### Change permissions and owners

| Command | What it does |
|---|---|
| `chmod u+x f` | Add execute for the owner. Classes `u g o a`, operators `+ - =`. |
| `chmod go-w f` | Remove write from group and other. |
| `chmod u=rw,go=r f` | Set exactly. Same as `chmod 644 f`. |
| `chmod 755 dir` | Octal: owner rwx, group r-x, other r-x. |
| `chmod -R u+rwX,go-rwx dir` | Recursive. Capital `X` adds execute only on directories (and files already executable). |
| `chmod --reference=a b` | Copy mode from `a` to `b`. |
| `sudo chown alice f` | Change owner. Only root can give files away. |
| `sudo chown alice:ml f` | Owner and group together. `chown :ml f` group only. |
| `sudo chown -R alice:alice dir` | Recursive. |
| `chgrp ml f` | Change group; allowed if you own the file and are in `ml`. |
| `umask` | Show the mask removed from new files. `umask 027` for this shell only. |
| `stat -c '%A %a %U:%G %n' f` | Symbolic and octal mode with owner. |

### Common octal modes

| Mode | Meaning | Typical use |
|---|---|---|
| `600` | `rw-------` | Private keys, `.env`, tokens |
| `644` | `rw-r--r--` | Normal files |
| `700` | `rwx------` | `~/.ssh`, private dirs |
| `750` | `rwxr-x---` | Home dirs on Ubuntu, shared with a group |
| `755` | `rwxr-xr-x` | Scripts, public dirs |
| `775` / `2775` | group-writable / plus setgid | Shared team folders |
| `1777` | `rwxrwxrwt` | `/tmp` |

### Special bits

| Bit | Octal | Shown as | Effect |
|---|---|---|---|
| setuid | `4000` | `rws` in owner | Program runs as the file's owner. `/usr/bin/passwd` is `4755 root`. |
| setgid on file | `2000` | `rws` in group | Program runs with the file's group. |
| setgid on dir | `2000` | `rws` in group | New files inside inherit the directory's group. Key for shared folders. |
| sticky on dir | `1000` | `rwt` in other | Only a file's owner can delete it, even if the dir is world-writable. `/tmp`. |

`chmod g+s dir`, `chmod +t dir`, `chmod u+s prog`. A capital `S` or `T` means the bit is set but
the underlying `x` is not.

### sudo and switching users

| Command | What it does |
|---|---|
| `sudo cmd` | Run one command as root. Asks for your own password; cached ~15 minutes. |
| `sudo -u alice cmd` | Run as another user. |
| `sudo -i` | Root login shell. `exit` to leave. Use sparingly. |
| `sudo -l` | List what you may run with sudo. |
| `sudo -k` | Forget the cached password now. |
| `sudoedit /etc/x` | Edit a root file with your editor, as yourself, then copy back. |
| `sudo visudo` | Edit `/etc/sudoers` with a syntax check. Never edit it directly. |
| `sudo visudo -f /etc/sudoers.d/ml` | Drop-in file; preferred over editing the main file. |
| `su - alice` | Become alice with her password. `su -` alone wants root's password, which is locked on Ubuntu; use `sudo -i`. |

Ubuntu 26.04 ships `sudo-rs`, a Rust rewrite, as `sudo`. Day-to-day flags are the same; the
classic version is still there as `sudo.ws`.

### Users and groups (all need `sudo`)

| Command | What it does |
|---|---|
| `sudo adduser alice` | Friendly Debian tool: creates user, home, group, asks for a password. |
| `sudo adduser alice docker` | Add an existing user to an existing group. |
| `sudo useradd -m -s /bin/bash bob` | Low-level: `-m` makes home, `-s` sets shell. No password set. |
| `sudo usermod -aG docker alice` | Append group. Without `-a`, `-G` replaces all extra groups. |
| `sudo usermod -s /bin/bash alice` | Change login shell. |
| `sudo passwd alice` | Set a user's password. `passwd` alone changes yours. |
| `sudo passwd -l alice` | Lock the password (key logins may still work). |
| `sudo chage -l alice` | Show password aging. |
| `sudo deluser --remove-home alice` | Remove user and home. `userdel -r` is the low-level form. |
| `sudo addgroup ml` / `sudo groupadd ml` | Create a group. |
| `sudo gpasswd -d alice ml` | Remove a user from a group. |

### ACLs: permissions for more than one user or group

| Command | What it does |
|---|---|
| `getfacl dir` | Show ACL entries. Not installed by default: `sudo apt install acl`. |
| `setfacl -m u:bob:rx dir` | Grant bob read and enter on `dir`. |
| `setfacl -R -m g:ml:rwX dir` | Grant group `ml` on the whole tree. |
| `setfacl -d -m g:ml:rwX dir` | Default ACL: new files inside inherit it. |
| `setfacl -b f` | Remove all ACL entries. |

A `+` at the end of the mode in `ls -l` (`drwxr-x---+`) means an ACL is present.

## Recipes

### Make a script runnable

```bash
chmod +x train.sh && ./train.sh
```

Without `x` you get "Permission denied"; `bash train.sh` works anyway because bash only reads it.

### Lock down SSH keys and secrets

```bash
chmod 700 ~/.ssh && chmod 600 ~/.ssh/id_ed25519 ~/.ssh/config && chmod 644 ~/.ssh/id_ed25519.pub
chmod 600 ~/proj/.env
```

ssh refuses a private key that others can read.

### A shared datasets folder for a team

```bash
sudo addgroup ml
sudo usermod -aG ml alice && sudo usermod -aG ml bob
sudo mkdir -p /srv/datasets && sudo chown root:ml /srv/datasets
sudo chmod 2775 /srv/datasets
```

setgid keeps every new file in group `ml`; members need `umask 002` or an ACL for group write.

### Use docker without sudo

```bash
sudo usermod -aG docker "$USER"
exit               # log out and back in; in WSL run `wsl --shutdown` from PowerShell
```

Group changes apply only to new login sessions. Membership of `docker` is root-equivalent.

### Fix ownership after running something with sudo by mistake

```bash
sudo chown -R "$USER":"$USER" ~/proj ~/.cache/huggingface
```

`sudo pip install` or `sudo python download.py` leaves root-owned files in your home.

### Allow one command without a password

```bash
echo 'alice ALL=(root) NOPASSWD: /usr/bin/nvidia-smi' | sudo tee /etc/sudoers.d/alice-gpu
sudo chmod 440 /etc/sudoers.d/alice-gpu && sudo visudo -c
```

`visudo -c` checks every sudoers file; a syntax error can lock you out of sudo.

### Find world-writable files in a project

```bash
find ~/proj -type f -perm -o+w -ls
```

`-perm -o+w` means "at least the other-write bit is set".

## Gotchas

- `usermod -G docker alice` without `-a` removes alice from every other extra group, including
  `sudo`. Always `-aG`.
- New group membership does not reach your current shell. `id` will not show it until you log in
  again. In WSL, `wsl --shutdown` from PowerShell restarts everything.
- `chmod -R 777` "fixes" errors by removing all protection. Find which class needs which bit.
- `chmod -R 644 dir` removes `x` from directories and makes them unenterable. Use `u=rwX,go=rX`.
- A file can be unreadable because a parent directory lacks `x`. Check each level with
  `namei -l /path/to/file`.
- `sudo cmd > /root/file` fails: the redirection runs in your shell, not as root. Use
  `cmd | sudo tee /root/file`.
- `sudo` runs with a reset environment and a fixed `PATH`; your venv's `python` is not found.
  Call it by full path, or better, do not use sudo for Python work.
- Do not edit `/etc/sudoers` with a plain editor. Use `visudo`, and keep a second root shell
  open while testing changes.
- Ubuntu home directories are `750` (`HOME_MODE` in `/etc/login.defs`), so other users cannot
  read your home even if files inside are `644`.
- WSL note: files under `/mnt/c` show fake modes (often `555` or `777`) and `chmod` silently does
  nothing. Enable real modes with `/etc/wsl.conf`:
  `[automount]` and `options = "metadata,umask=22,fmask=11"`, then `wsl --shutdown`.
- WSL note: ssh refuses keys stored on `/mnt/c` because of those modes. Keep keys in `~/.ssh`.

## Drills

Work in `~/lab/perms`. Start with `mkdir -p ~/lab/perms && cd ~/lab/perms`.

1. Print your user name, UID, primary group, and all groups.
<details><summary>Answer</summary>

```bash
whoami
id
groups
```
</details>

2. Find your own line in `/etc/passwd` and say what your login shell and home are.
<details><summary>Answer</summary>

```bash
getent passwd "$USER"
grep "^$USER:" /etc/passwd | cut -d: -f6,7
```
</details>

3. Create `run.sh` that prints `ok`. Try to run it, then make it executable for you only.
<details><summary>Answer</summary>

```bash
printf '#!/usr/bin/env bash\necho ok\n' > run.sh
./run.sh            # Permission denied
chmod u+x run.sh
./run.sh
```
</details>

4. Show the mode of `run.sh` in symbolic and octal form, then set it to `750` and check again.
<details><summary>Answer</summary>

```bash
stat -c '%A %a %n' run.sh
chmod 750 run.sh
stat -c '%A %a %n' run.sh
```
</details>

5. Check your umask, create a file and a directory, and predict their modes before looking.
<details><summary>Answer</summary>

```bash
umask                 # 0022 -> files 644, dirs 755
touch newfile && mkdir newdir
stat -c '%a %n' newfile newdir
```
</details>

6. In a subshell, set umask `077`, create `secret.txt`, and confirm it is `600`.
<details><summary>Answer</summary>

```bash
( umask 077; touch secret.txt )
stat -c '%a %n' secret.txt
```
</details>

7. Make `ro.txt` read-only for yourself (`400`). Can you write to it? Can you delete it? Why?
<details><summary>Answer</summary>

```bash
echo data > ro.txt && chmod 400 ro.txt
echo more >> ro.txt   # Permission denied
rm -f ro.txt          # works: deletion needs w on the directory, not the file
```
</details>

8. Create `box/inner.txt`. Remove `x` from `box` and try `cat box/inner.txt` and `ls box`.
   Then remove `r` instead of `x` and try both again. Restore `755` at the end.
<details><summary>Answer</summary>

```bash
mkdir -p box && echo hi > box/inner.txt
chmod u-x box; ls box; cat box/inner.txt    # names may list, cat fails
chmod u+x,u-r box; ls box; cat box/inner.txt  # ls fails, cat works by exact name
chmod 755 box
```
</details>

9. Make a tree `t/a/b` with a few files, then in one command give the owner full access, group
   read and enter, and other nothing, with directories still enterable.
<details><summary>Answer</summary>

```bash
mkdir -p t/a/b && touch t/x t/a/y t/a/b/z
chmod -R u=rwX,g=rX,o= t
find t -exec stat -c '%A %n' {} +
```
</details>

10. Make `drop/` behave like `/tmp` (world-writable with sticky bit) and confirm the `t` in the mode.
<details><summary>Answer</summary>

```bash
mkdir drop && chmod 1777 drop
ls -ld drop /tmp
```
</details>

11. Set the setgid bit on `shared/`, create a file inside, and compare its group with the folder.
    (Without a second group the groups match anyway; note the `s` in the mode.)
<details><summary>Answer</summary>

```bash
mkdir shared && chmod 2775 shared
touch shared/f
ls -ld shared; ls -l shared/f
```
</details>

12. Find every setuid program in `/usr/bin` and look at `passwd`'s mode.
<details><summary>Answer</summary>

```bash
find /usr/bin -perm -4000 -type f
stat -c '%A %a %U %n' /usr/bin/passwd
```
</details>

13. List what sudo allows you to run, then make sudo forget your cached password.
<details><summary>Answer</summary>

```bash
sudo -l
sudo -k
```
</details>

14. Needs sudo. Create user `labuser` and group `labgrp`, add the user to the group, check with
    `id`, then remove both.
<details><summary>Answer</summary>

```bash
sudo addgroup labgrp
sudo adduser --disabled-password --comment '' labuser
sudo usermod -aG labgrp labuser
id labuser
sudo deluser --remove-home labuser
sudo delgroup labgrp
```
</details>

15. Needs `sudo apt install acl`. Give user `nobody` read access to `box/` with an ACL, view it,
    spot the `+` in `ls -ld`, then remove it.
<details><summary>Answer</summary>

```bash
setfacl -m u:nobody:rx box
getfacl box
ls -ld box
setfacl -b box
```
</details>

## Next

→ [04 · Processes & system](04-processes-system.md)
