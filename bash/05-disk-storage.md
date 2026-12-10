# 05 · Disk & storage

Find out what disks you have, where space went, how to mount and free it, and where to keep data.

## Mental model

Storage is four layers. Each command in this file talks to one of them.

```mermaid
flowchart LR
  D["Block device<br/>/dev/nvme0n1, /dev/sdb"] --> P["Partition<br/>/dev/nvme0n1p1"]
  P --> F["Filesystem<br/>ext4, xfs, vfat"]
  F --> M["Mount point<br/>/, /data, /mnt/usb"]
  M --> T["Your files<br/>/data/datasets/..."]
```

- A **block device** is a whole disk as the kernel sees it: `/dev/sda` (SATA, SCSI, virtual),
  `/dev/nvme0n1` (NVMe), `/dev/vda` (some VMs). Commands: `lsblk`, `blkid`.
- A **partition** is a slice of that disk: `sda1`, `nvme0n1p1`. Commands: `fdisk`, `parted`.
- A **filesystem** is the format written into a partition (or a whole disk, or a file): it
  decides how names, inodes, and blocks are stored. Commands: `mkfs.ext4`, `blkid`.
- A **mount** attaches a filesystem to a directory in the one tree. Commands: `mount`, `findmnt`,
  `/etc/fstab`. `df` reports per mounted filesystem; `du` walks directories.

A typical cloud GPU server with a separate data disk looks like this:

```text
NAME          SIZE  TYPE  FSTYPE  MOUNTPOINTS
nvme0n1       200G  disk                          <- OS disk
├─nvme0n1p1   199G  part  ext4    /
├─nvme0n1p15  106M  part  vfat    /boot/efi
nvme1n1       3.5T  disk  ext4    /data            <- data disk, no partition table
loop0          64M  loop  squashfs /snap/core22/... <- snap packages, read-only

            df -h /data  -> how full is that filesystem
            du -sh /data/* -> which folders inside use the space
```

Two separate limits can fill a filesystem: **bytes** (`df -h`) and **inodes** (`df -i`). Every
file uses one inode; millions of tiny files can exhaust inodes while bytes are free.

Space a process still holds open is not freed when you `rm` the file. `df` and `du` then
disagree. The space returns when the process exits.

## Commands

### See devices and filesystems

| Command | What it does |
|---|---|
| `lsblk` | Tree of disks, partitions, and mount points. |
| `lsblk -f` | Add filesystem type, label, UUID, free space. |
| `lsblk -o NAME,SIZE,TYPE,FSTYPE,MOUNTPOINTS,MODEL` | Pick columns. `lsblk --list-columns` lists all names. |
| `sudo blkid` | UUID, type, and label of each filesystem. Without sudo the output may be partial. |
| `findmnt` | Every mount as a tree with options. |
| `findmnt -T ~/lab` | Which filesystem a path lives on. |
| `findmnt -t ext4` | Only mounts of one type. |
| `mount \| column -t` | The classic list of mounts. |
| `sudo fdisk -l` | Partition tables of every disk. |

### Space

| Command | What it does |
|---|---|
| `df -h` | Size, used, available per mounted filesystem. |
| `df -hT` | Add filesystem type. `df -h -x tmpfs -x squashfs` hides noise. |
| `df -h .` | Only the filesystem holding the current directory. |
| `df -i` | Inodes used and free. |
| `du -sh dir` | Total for one directory (`-s` summary). |
| `du -sh * \| sort -h` | Size of each item here, smallest to largest. |
| `du -h --max-depth=1 dir \| sort -h` | One level of subfolders. `-d 1` is the short form. |
| `du -xh --max-depth=1 / 2>/dev/null \| sort -h` | Whole root, staying on one filesystem (`-x`). |
| `du -sh --apparent-size f` | Logical size instead of blocks used (differs for sparse files). |
| `ncdu ~` | Interactive browser of disk usage, delete with `d`. `sudo apt install ncdu`. |
| `ls -lhS` | Files in a directory by size. |
| `stat -c '%s %b %B %n' f` | Bytes, allocated blocks, block size. |

### Mount and unmount (need `sudo`)

| Command | What it does |
|---|---|
| `sudo mount /dev/sdb1 /mnt/usb` | Attach a filesystem. The directory must exist. |
| `sudo mount -o ro /dev/sdb1 /mnt/usb` | Read-only. Other options: `noatime`, `nofail`. |
| `sudo mount -o loop disk.img /mnt/img` | Mount a filesystem stored in a file. |
| `sudo umount /mnt/usb` | Detach. Fails with "target is busy" if something uses it. |
| `sudo mount -a` | Mount everything in `/etc/fstab` that is not yet mounted. Use to test edits. |
| `sudo findmnt --verify` | Check `/etc/fstab` for errors before rebooting. |
| `sudo mkfs.ext4 -L data /dev/sdb` | Create a filesystem. Erases the device. |
| `sudo e2label /dev/sdb data` | Set an ext4 label. |

### /etc/fstab: mounts at boot

```text
# <device>                                 <mount>  <type> <options>          <dump> <pass>
UUID=3f1c2a8e-5d7b-4e2a-9a11-0c6c2f7b8d90  /data    ext4   defaults,noatime,nofail  0  2
/swapfile                                  none     swap   sw                 0      0
```

Use `UUID=` from `blkid`, not `/dev/sdb`: device names can change between boots. `nofail`
lets the machine boot if the disk is missing. `pass` 2 means "fsck after the root filesystem".

### Swap

| Command | What it does |
|---|---|
| `swapon --show` | Active swap devices and files. |
| `free -h` | Swap total and used next to RAM. |
| `sudo swapoff -a` / `sudo swapon -a` | Turn all swap off / on (from fstab). |
| `cat /proc/sys/vm/swappiness` | How eagerly the kernel swaps (default 60). |

### Raw copies and test files

| Command | What it does |
|---|---|
| `dd if=/dev/zero of=f bs=1M count=100 status=progress` | Write 100 MiB of zeros. |
| `dd if=disk.iso of=/dev/sdX bs=4M status=progress conv=fsync` | Write an image to a device. Wrong `of=` destroys that disk. |
| `truncate -s 10G f` | Make a sparse file: big apparent size, no blocks used. |
| `fallocate -l 10G f` | Reserve real blocks fast (ext4, xfs). |
| `sync` | Flush pending writes to disk. |

## Recipes

### Where did my disk space go

```bash
df -h -x tmpfs -x squashfs
sudo du -xh --max-depth=1 / 2>/dev/null | sort -h | tail -15
```

Find the full filesystem first, then drill down one level at a time.

### Largest folders in your home and caches

```bash
du -h --max-depth=1 ~ 2>/dev/null | sort -h | tail
du -sh ~/.cache/* 2>/dev/null | sort -h
```

`~/.cache` holds pip, uv, Hugging Face, and torch downloads; it often holds tens of GB.

### Free space safely on an ML box

```bash
sudo apt clean && sudo apt autoremove --purge
sudo journalctl --vacuum-size=500M
pip cache purge; uv cache clean
docker system df && docker system prune      # removes stopped containers, dangling images
```

Each command reports what it freed; read `docker system prune` prompts before saying yes.

### Move the Hugging Face cache to a bigger disk

```bash
mkdir -p /data/hf && mv ~/.cache/huggingface/* /data/hf/
echo 'export HF_HOME=/data/hf' >> ~/.bashrc && source ~/.bashrc
```

`HF_HOME` tells the libraries where to cache models and datasets (file 14).

### Space used but no file to blame

```bash
sudo lsof -nP +L1 | head
```

Lists open files with zero links (deleted); restart that process to release the space.

### Mount a new data disk permanently

```bash
lsblk -f
sudo mkfs.ext4 -L data /dev/nvme1n1           # only on an empty disk
sudo mkdir -p /data
echo "UUID=$(sudo blkid -s UUID -o value /dev/nvme1n1) /data ext4 defaults,noatime,nofail 0 2" | sudo tee -a /etc/fstab
sudo findmnt --verify && sudo mount -a && df -h /data
```

Check `lsblk -f` twice: `mkfs` on the wrong device wipes it.

### Add a swap file

```bash
sudo fallocate -l 8G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

Swap stops the OOM killer firing on short memory spikes; it does not replace RAM.

### Quick disk write speed test

```bash
dd if=/dev/zero of=~/lab/disk/speed.test bs=1M count=1024 oflag=direct status=progress
rm ~/lab/disk/speed.test
```

`oflag=direct` bypasses the page cache, so the number reflects the disk.

## Gotchas

- `dd`, `mkfs`, `fdisk`, and `wipefs` act on whatever device you name with no undo. Read
  `lsblk` right before, and type the device name, do not paste it from old notes.
- `df` and `du` disagree: deleted-but-open files, files hidden under a mount point, or
  reserved blocks (ext4 keeps 5% for root by default).
- `du` on a huge tree is slow and hits every inode. Add `-x` and `--max-depth`, and run it on the
  data disk, not on `/` with network mounts.
- `rm` of a big log that a service still writes to frees nothing. Truncate instead:
  `: > app.log` or `truncate -s 0 app.log`.
- A bad `/etc/fstab` line can stop a server from booting. Always `sudo findmnt --verify` and
  `sudo mount -a` after editing, and use `nofail` for non-root disks.
- Mounting over a non-empty directory hides its files until you unmount. They still use space.
- `umount: target is busy`: some shell or process has its cwd or a file there. Find it with
  `lsof +D /mnt/usb` or `fuser -vm /mnt/usb`, then `cd` away.
- Sparse files look huge in `ls -l` but use little space. Copying them with a tool that is not
  sparse-aware can fill the disk. `cp` handles them; `cp --sparse=always` forces it.
- Inode exhaustion gives "No space left on device" while `df -h` shows space. Check `df -i`,
  and pack millions of small files into tar, Parquet, or WebDataset shards.
- WSL note: your Linux files live in a virtual disk `ext4.vhdx` on the Windows drive. It grows
  as you add data but does not shrink by itself after deletes. On recent WSL,
  `wsl --manage Ubuntu --set-sparse true` (PowerShell) lets it give space back.
- WSL note: `/mnt/c` goes through a 9p file-sharing bridge and is many times slower than `~`
  for small-file IO. Keep datasets, venvs, and git repos in the Linux home, and copy results to
  `/mnt/c` only at the end.
- WSL note: `lsblk` shows virtual disks (`sda`, `sdb`, `sdd`...) and `/etc/fstab` is mostly
  unused; WSL mounts the drives itself.

## Drills

Work in `~/lab/disk`. Start with `mkdir -p ~/lab/disk && cd ~/lab/disk`.

1. List block devices with filesystem type and mount points. Which device holds `/`?
<details><summary>Answer</summary>

```bash
lsblk -f
findmnt -T /
```
</details>

2. Show space on all real filesystems, with types, hiding tmpfs and squashfs.
<details><summary>Answer</summary>

```bash
df -hT -x tmpfs -x squashfs
```
</details>

3. Which filesystem holds `~/lab/disk`, and which holds `/mnt/c` (WSL)? Compare their types.
<details><summary>Answer</summary>

```bash
findmnt -T ~/lab/disk
findmnt -T /mnt/c
```
</details>

4. Build a test tree: `a/` with a 30 MB file, `b/` with a 5 MB file, `c/` with 100 empty files.
   Show the size of each folder, sorted.
<details><summary>Answer</summary>

```bash
mkdir -p a b c
head -c 30M /dev/urandom > a/big.bin
head -c 5M /dev/urandom > b/mid.bin
touch c/f{001..100}
du -sh a b c | sort -h
```
</details>

5. Show one level of subfolders of `~/lab` with sizes, largest last.
<details><summary>Answer</summary>

```bash
du -h --max-depth=1 ~/lab | sort -h
```
</details>

6. Show inode usage for the filesystem holding your home. Create 1000 empty files in `c/` and
   see the `IUsed` count rise.
<details><summary>Answer</summary>

```bash
df -i ~
touch c/x{0001..1000}
df -i ~
```
</details>

7. Create a 2 GB sparse file. Compare `ls -lh`, `du -h`, and `du -h --apparent-size`.
<details><summary>Answer</summary>

```bash
truncate -s 2G sparse.img
ls -lh sparse.img
du -h sparse.img
du -h --apparent-size sparse.img
```
</details>

8. Create a 200 MB file with `dd` showing progress, then one of the same size with
   `fallocate`. Which was faster and why?
<details><summary>Answer</summary>

```bash
time dd if=/dev/zero of=dd.bin bs=1M count=200 status=progress
time fallocate -l 200M fa.bin
ls -lh dd.bin fa.bin    # fallocate only reserves blocks, writes no data
```
</details>

9. Show active swap and the swappiness value.
<details><summary>Answer</summary>

```bash
swapon --show
free -h
cat /proc/sys/vm/swappiness
```
</details>

10. Find the five largest files under `~/lab`.
<details><summary>Answer</summary>

```bash
find ~/lab -type f -printf '%s\t%p\n' | sort -n | tail -5 | numfmt --field=1 --to=iec
```
</details>

11. Measure how much space your caches use, per tool.
<details><summary>Answer</summary>

```bash
du -sh ~/.cache/* 2>/dev/null | sort -h
```
</details>

12. Start `tail -f` on a 50 MB file, delete the file, and show that the space is still held.
    Then stop `tail` and see it freed.
<details><summary>Answer</summary>

```bash
head -c 50M /dev/urandom > held.bin
tail -f held.bin > /dev/null & pid=$!
rm held.bin
df -h . ; lsof -nP +L1 2>/dev/null | grep held.bin
kill $pid
df -h .
```
</details>

13. Needs sudo. Make a 100 MB ext4 filesystem inside a file, mount it on `~/lab/disk/mnt`,
    write a file, check it with `df`, then unmount.
<details><summary>Answer</summary>

```bash
truncate -s 100M fs.img
mkfs.ext4 -q fs.img
mkdir -p mnt
sudo mount -o loop fs.img mnt
sudo chown "$USER": mnt && echo hi > mnt/hello.txt
df -h mnt; findmnt -T mnt
sudo umount mnt
```
</details>

14. WSL only. Time writing 500 small files in `~/lab/disk` and then in a folder on `/mnt/c`.
    Clean up the Windows folder after.
<details><summary>Answer</summary>

```bash
time (mkdir -p small && for i in $(seq 500); do echo $i > small/$i.txt; done)
w=/mnt/c/Users/Public/labtest
time (mkdir -p $w && for i in $(seq 500); do echo $i > $w/$i.txt; done)
rm -r "$w"
```
</details>

## Next

→ [06 · Networking](06-networking.md)
