# 01 · Files & folders

Move around the filesystem, create, copy, link, find, and archive files without a file manager.

## Mental model

Linux has one tree. Everything hangs off `/`, the root. Disks, USB sticks, and the Windows drive
under WSL are not separate letters; each is **mounted** onto some folder in that one tree.

```mermaid
flowchart TD
  R["/"] --> home["/home (your files)"]
  R --> etc["/etc (config)"]
  R --> var["/var (logs, caches, data that grows)"]
  R --> usr["/usr (installed programs)"]
  R --> tmp["/tmp (scratch, cleared on boot)"]
  R --> opt["/opt (self-contained apps)"]
  R --> mnt["/mnt (manual mounts)"]
  mnt --> c["/mnt/c (Windows C: in WSL)"]
  home --> me["/home/you = ~"]
```

| Folder | What lives there |
|---|---|
| `/home/<user>` | Your files. `~` is shorthand for it. |
| `/root` | Home of the root user. |
| `/etc` | System-wide config, plain text: `/etc/hosts`, `/etc/fstab`, `/etc/ssh/`. |
| `/var` | Data that changes: `/var/log`, `/var/lib/docker`, `/var/cache/apt`. |
| `/usr` | Programs and libraries from packages: `/usr/bin`, `/usr/lib`, `/usr/share`. |
| `/usr/local` | Things you build or install by hand, outside apt. |
| `/opt` | Vendor bundles, e.g. `/opt/nvidia`, some CUDA or conda installs. |
| `/tmp` | Scratch space. Anyone can write. Assume it is wiped on reboot. |
| `/mnt`, `/media` | Mount points for extra disks. In WSL, `/mnt/c` is your C: drive. |
| `/dev`, `/proc`, `/sys` | Virtual: devices, processes, kernel state. Not real files on disk. |

A **path** names a spot in the tree. Absolute paths start with `/` and mean the same thing from
anywhere. Relative paths start from the current directory.

```text
/home/you/lab/files/          <- you are here (pwd)

  data/train.csv               relative: data/train.csv
  ./data/train.csv             same thing, explicit
  ../notes.md                  one level up: /home/you/lab/notes.md
  ~/lab/files/data/train.csv   absolute via ~
  /home/you/lab/files/data/train.csv   fully absolute
```

- `.` is the current directory, `..` is its parent, `~` is your home, `-` (for `cd`) is the
  previous directory.
- Names are case-sensitive. `Data` and `data` are two folders.
- A file whose name starts with `.` is hidden from plain `ls`. Config files (`.bashrc`) use this.
- A directory is just a file that lists names → inode numbers. The inode holds the data, owner,
  and permissions. Hard links are extra names for the same inode; symlinks are tiny files that
  hold a path.

## Commands

### Where am I, what is here

| Command | What it does |
|---|---|
| `pwd` | Print the current directory. |
| `cd dir` | Change directory. `cd` alone or `cd ~` goes home, `cd -` goes back, `cd ..` goes up. |
| `ls` | List names. `ls -l` long form, `ls -a` include hidden, `ls -h` human sizes. |
| `ls -lah` | The everyday combo. |
| `ls -lt` / `ls -ltr` | Sort by modification time, newest first / oldest first. |
| `ls -lS` | Sort by size, largest first. |
| `ls -d */` | List only directories here. `-d` shows a directory itself, not its contents. |
| `ls -i` | Show inode numbers (useful for hard links). |
| `ls -R` | Recurse into subdirectories. |
| `tree -L 2` | Draw the tree two levels deep. Not installed: `sudo apt install tree`. |
| `file x` | Guess the type from content: `file model.bin` → data, ELF, gzip, text. |
| `stat x` | Size, inode, links, permissions, timestamps. `stat -c '%s %n' x` for just size and name. |

### Create, copy, move, delete

| Command | What it does |
|---|---|
| `mkdir dir` | Make a directory. `mkdir -p a/b/c` makes parents and does not fail if it exists. |
| `touch f` | Create an empty file, or update the timestamp of an existing one. |
| `cp src dst` | Copy a file. `cp -i` asks before overwriting. `cp -v` prints each copy. |
| `cp -r src/ dst/` | Copy a directory tree. |
| `cp -a src/ dst/` | Archive copy: recursive, keeps permissions, times, symlinks. Prefer this for trees. |
| `mv a b` | Rename or move. Same filesystem: instant. Across filesystems: copy then delete. |
| `mv -i a b` | Ask before overwriting. `mv -n` never overwrites. |
| `rm f` | Delete a file. No trash, no undo. |
| `rm -i f` / `rm -I *` | Ask per file / ask once when removing more than three files. |
| `rm -r dir` | Delete a directory tree. `rm -rf` also skips prompts and errors. |
| `rmdir dir` | Remove a directory only if it is empty. A safe check. |

### Links

| Command | What it does |
|---|---|
| `ln -s target linkname` | Symbolic link: a pointer to a path. Can cross filesystems, can point to dirs. |
| `ln -sr target linkname` | Symlink with a path made relative to the link's location. Survives moving the pair. |
| `ln target linkname` | Hard link: a second name for the same inode. Same filesystem only, files only. |
| `readlink -f link` | Resolve a link chain to the final absolute path. |

### Find files

| Command | What it does |
|---|---|
| `find . -name '*.csv'` | By name, case-sensitive. `-iname` ignores case. Quote the pattern. |
| `find . -type f` / `-type d` / `-type l` | Only files / directories / symlinks. |
| `find . -size +1G` | Larger than 1 GiB. `-size -10k` smaller than 10 KiB. |
| `find . -mtime -1` | Modified in the last 24 hours. `-mmin -30` last 30 minutes. `+7` older than 7 days. |
| `find . -maxdepth 1` | Do not descend further than one level. |
| `find . -name '*.pyc' -exec rm {} +` | Run a command on the matches, batched. `\;` instead of `+` runs once per file. |
| `find . -name '*.tmp' -delete` | Delete matches. Run without `-delete` first and read the list. |
| `find . -empty` | Empty files and directories. |
| `find . -newer ref.txt` | Modified more recently than `ref.txt`. |
| `locate name` | Search a prebuilt index, instant. `sudo apt install plocate`, then `sudo updatedb`. |

### Wildcards and braces (the shell expands these before the command runs)

| Pattern | Matches |
|---|---|
| `*` | Any run of characters, not including a leading `.`. `*.csv` |
| `?` | Exactly one character. `run?.log` |
| `[abc]`, `[0-9]` | One character from the set. `ckpt[0-9].pt` |
| `**` | Any depth, only after `shopt -s globstar`. `ls **/*.py` |
| `{a,b,c}` | Brace expansion, makes words even if no file exists. `mkdir {train,val,test}` |
| `{1..5}`, `{01..10}` | Sequences, with zero padding. `touch shard_{000..009}.bin` |

### Archives and compression

| Command | What it does |
|---|---|
| `tar -czf out.tar.gz dir/` | Create (`c`) gzip (`z`) archive file (`f`). |
| `tar -cJf out.tar.xz dir/` | xz: smaller, slower. |
| `tar --zstd -cf out.tar.zst dir/` | zstd: fast and small, good for checkpoints. Needs `sudo apt install zstd`. |
| `tar -tf out.tar.gz` | List contents without extracting. |
| `tar -xf out.tar.gz -C dest/` | Extract into `dest/`. tar detects the compression on extract. |
| `gzip f` / `gunzip f.gz` | Compress / decompress a single file in place. `gzip -k` keeps the original. |
| `zstd f` / `unzstd f.zst` | Same idea with zstd. `zstd -T0` uses all cores. |
| `zip -r out.zip dir/` | Zip, for Windows users. `sudo apt install zip unzip`. |
| `unzip -l x.zip` / `unzip x.zip -d dest/` | List / extract a zip. |

### Path pieces

| Command | What it does |
|---|---|
| `basename /data/run1/model.pt` | `model.pt`. `basename -s .pt …` strips the suffix too. |
| `dirname /data/run1/model.pt` | `/data/run1`. |
| `realpath file` | Absolute path, with symlinks and `..` resolved. |
| `realpath --relative-to=a b` | Path to `b` as seen from `a`. |

## Recipes

### Set up a project skeleton

```bash
mkdir -p ~/lab/proj/{data/{raw,processed},models,notebooks,scripts,logs}
```

Brace expansion builds all paths in one line; `-p` creates parents.

### Find the biggest files under a directory

```bash
find ~/lab -type f -size +100M -exec ls -lh {} + | sort -k5 -h | tail -20
```

Lists files over 100 MiB, sorted by the size column, largest at the bottom.

### Find checkpoints older than 14 days, then delete them

```bash
find ~/lab/proj/models -name '*.pt' -mtime +14            # look first
find ~/lab/proj/models -name '*.pt' -mtime +14 -delete    # then act
```

Always run the same `find` without `-delete` first; the list is your dry run.

### Copy a dataset preserving everything

```bash
cp -a ~/lab/proj/data/raw/ ~/lab/proj/data/raw.bak/
```

`-a` keeps timestamps, permissions, and symlinks; use `rsync -a` for large or remote copies (file 09).

### Point a stable name at the latest checkpoint

```bash
ln -sfn checkpoints/step_12000 ~/lab/proj/models/latest
```

`-f` replaces the old link, `-n` treats an existing link to a directory as a file, not a folder to enter.

### Pack and unpack a run for transfer

```bash
tar -czf run42.tar.gz -C ~/lab/proj logs models/latest
tar -tzf run42.tar.gz | head
mkdir -p /tmp/unpack && tar -xzf run42.tar.gz -C /tmp/unpack
```

`-C` changes directory before archiving, so paths inside the archive stay short.

### Bulk rename extensions

```bash
for f in *.jpeg; do mv -n -- "$f" "${f%.jpeg}.jpg"; done
```

`${f%.jpeg}` strips the suffix; `--` protects against names starting with `-`.

### Find all Python files that mention a string

```bash
find . -name '*.py' -not -path './.venv/*' -exec grep -l 'torch.compile' {} +
```

`-not -path` skips the virtualenv; `grep -l` prints only matching file names.

## Gotchas

- `rm` has no trash. Type `ls` with the same glob before `rm` with it. Never run `rm -rf $DIR/`
  with a variable that might be empty; that becomes `rm -rf /`. Use `rm -rf -- "${DIR:?}/"`.
- An unquoted `*` in `find . -name *.csv` is expanded by the shell first if a `.csv` exists in
  the current folder. Always quote: `find . -name '*.csv'`.
- `cp -r` without `-a` resets timestamps and ownership. Tools that compare times then think
  everything changed.
- Trailing slash matters for `rsync` and sometimes for symlinks: `ls -l link` shows the link,
  `ls -l link/` shows the target's contents.
- A symlink with a relative target is resolved from the link's folder, not from where you ran
  `ln`. Use `ln -sr` to get it right.
- Hard links cannot cross filesystems or point to directories. Editing either name changes both.
  Deleting one name leaves the data until the last name is gone.
- Spaces in names break loops and `xargs`. Quote `"$f"`, and use `find -print0 | xargs -0`.
- `find -delete` placed before the tests (`find . -delete -name x`) deletes everything. Put it last.
- `mv` across filesystems (e.g. `/mnt/c` to `~`) is a slow copy; if it is interrupted you can
  end up with half in each place.
- `/tmp` may be cleared on reboot. Do not keep anything there you want tomorrow.
- WSL note: `/mnt/c` is the Windows drive through a network-style bridge. Listing and many small
  files there are slow; keep code and datasets under `~`.
- WSL note: Ubuntu 26.04 ships Rust-based `uutils` for many core tools (`ls`, `mkdir`, `du`...).
  Common flags match GNU; if a rare flag fails, check `ls --help`.

## Drills

Work in `~/lab/files`. Start with `mkdir -p ~/lab/files && cd ~/lab/files`.

1. Print where you are, go to `/etc`, then come back with one short command.
<details><summary>Answer</summary>

```bash
pwd
cd /etc
cd -
```
</details>

2. Create `data/raw`, `data/clean`, and `out` in one command.
<details><summary>Answer</summary>

```bash
mkdir -p data/{raw,clean} out
```
</details>

3. Create ten empty files `data/raw/part_00.csv` to `part_09.csv`, then list them by name.
<details><summary>Answer</summary>

```bash
touch data/raw/part_{00..09}.csv
ls data/raw
```
</details>

4. List everything in `~/lab/files`, including hidden files, long form, human sizes, newest first.
<details><summary>Answer</summary>

```bash
touch .hidden
ls -laht
```
</details>

5. Copy `data/raw` to `data/raw.bak` keeping timestamps. Check with `stat` that the
   modification time of one file matches.
<details><summary>Answer</summary>

```bash
cp -a data/raw data/raw.bak
stat -c '%y %n' data/raw/part_00.csv data/raw.bak/part_00.csv
```
</details>

6. Rename every `.csv` in `data/raw.bak` to `.txt`.
<details><summary>Answer</summary>

```bash
cd data/raw.bak
for f in *.csv; do mv -- "$f" "${f%.csv}.txt"; done
ls
cd ~/lab/files
```
</details>

7. Make a 5 MB file and a 50 KB file, then use `find` to list only files larger than 1 MB.
<details><summary>Answer</summary>

```bash
head -c 5M /dev/zero > big.bin
head -c 50K /dev/zero > small.bin
find . -type f -size +1M
```
</details>

8. Create `notes.txt`, a hard link `notes.hard`, and a symlink `notes.sym`. Show inode numbers
   and link counts. Delete `notes.txt`; which of the two still works?
<details><summary>Answer</summary>

```bash
echo hello > notes.txt
ln notes.txt notes.hard
ln -s notes.txt notes.sym
ls -li notes.*
rm notes.txt
cat notes.hard   # works: same inode, data still there
cat notes.sym    # fails: points to a name that is gone
```
</details>

9. Find all files under `~/lab/files` modified in the last 10 minutes, at most two levels deep.
<details><summary>Answer</summary>

```bash
find ~/lab/files -maxdepth 2 -type f -mmin -10
```
</details>

10. Use `file` on `big.bin`, `/bin/ls`, and a gzip of `notes.hard`. Compare with the extensions.
<details><summary>Answer</summary>

```bash
gzip -k notes.hard
file big.bin /bin/ls notes.hard.gz
```
</details>

11. Archive `data/` as `data.tar.gz`, list its contents, then extract it into `restore/`.
<details><summary>Answer</summary>

```bash
tar -czf data.tar.gz data
tar -tzf data.tar.gz | head
mkdir -p restore && tar -xzf data.tar.gz -C restore
ls restore/data
```
</details>

12. For the path `~/lab/files/data/raw/part_03.csv`, print the file name without `.csv`, the
    folder, and the absolute path.
<details><summary>Answer</summary>

```bash
p=~/lab/files/data/raw/part_03.csv
basename -s .csv "$p"
dirname "$p"
realpath "$p"
```
</details>

13. Delete every `.txt` under `data/raw.bak` with `find`, but print the list first.
<details><summary>Answer</summary>

```bash
find data/raw.bak -name '*.txt'
find data/raw.bak -name '*.txt' -delete
rmdir data/raw.bak    # succeeds only because it is now empty
```
</details>

14. Make a directory `ckpt/step_{100,200,300}` and a symlink `latest` that points to the highest
    step, using a relative target. Move both `ckpt` and `latest` into `out/` and check the link
    still resolves.
<details><summary>Answer</summary>

```bash
mkdir -p ckpt/step_{100,200,300}
ln -sr ckpt/step_300 latest
mv ckpt latest out/
readlink -f out/latest
```
</details>

## Next

→ [02 · Text processing](02-text-processing.md)
