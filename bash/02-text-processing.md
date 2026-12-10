# 02 · Text processing

Slice, filter, count, and rewrite text and logs from the shell by chaining small tools with pipes.

## Mental model

Every process starts with three open streams. Numbers are the file descriptors.

```text
              +-----------------+
 stdin  (0) ->|                 |-> stdout (1)   normal output
              |    command      |
              |                 |-> stderr (2)   errors, progress bars, warnings
              +-----------------+

 keyboard by default                terminal by default
```

- **Redirection** points a stream at a file: `>` overwrite, `>>` append, `<` read from file.
- A **pipe** `|` connects stdout of the left command to stdin of the right one. Both run at the
  same time; data streams through, so pipelines handle files larger than RAM.
- stderr does not go through a pipe unless you merge it with `2>&1`.
- Unix text tools think in **lines**. Many also split lines into **fields** (by whitespace, or by
  a delimiter you choose). Most problems become: filter lines, pick fields, sort, count.

```mermaid
flowchart LR
  F[access.log] --> G[grep: keep lines] --> A[awk/cut: pick field] --> S[sort] --> U[uniq -c: count] --> S2[sort -rn] --> H[head]
```

Pick the smallest tool that fits: `grep` to filter, `cut` for fixed fields, `awk` when you need
conditions or arithmetic, `sed` to edit text in a stream, `jq` for JSON.

## Commands

### Redirection and pipes

| Command | What it does |
|---|---|
| `cmd > out.txt` | stdout to file, overwriting. |
| `cmd >> out.txt` | stdout appended to file. |
| `cmd 2> err.txt` | stderr to file. `2>/dev/null` throws errors away. |
| `cmd > all.txt 2>&1` | Both streams to one file. Order matters: file first, then `2>&1`. |
| `cmd &> all.txt` | Bash shorthand for the line above. `&>>` appends. |
| `cmd < in.txt` | Read stdin from a file. |
| `a \| b` | stdout of `a` into stdin of `b`. `a \|& b` also sends stderr. |
| `cmd \| tee out.txt` | Show on screen and write to file. `tee -a` appends. |
| `set -o noclobber` | Make `>` refuse to overwrite existing files. `>\|` forces it. |

### Looking at files

| Command | What it does |
|---|---|
| `cat f` | Print a file. `cat a b > c` joins files. `cat -n` numbers lines. |
| `less f` | Page through. `/word` search, `n` next, `G` end, `g` start, `F` follow, `q` quit. |
| `head -n 20 f` | First 20 lines. `head -c 1K` first bytes. |
| `tail -n 50 f` | Last 50 lines. `tail -n +2` everything from line 2 (skip a header). |
| `tail -f log` | Follow a growing file. `tail -F` also survives log rotation. |
| `wc -l f` | Count lines. `-w` words, `-c` bytes. |

### Sorting, counting, columns

| Command | What it does |
|---|---|
| `sort f` | Sort lines. `-r` reverse, `-n` numeric, `-h` human sizes (`2K`, `1G`), `-V` versions. |
| `sort -t, -k3,3n f` | Sort by the third comma-separated field, numerically. |
| `sort -u f` | Sort and drop duplicates. |
| `uniq` | Drop adjacent duplicates. Sort first. `-c` count, `-d` only duplicated lines. |
| `cut -d, -f1,3 f` | Fields 1 and 3, comma-delimited. `-c1-10` characters 1 to 10. |
| `tr 'a-z' 'A-Z'` | Translate characters. `tr -d '\r'` strips Windows CRs. `tr -s ' '` squeezes spaces. |
| `paste a b` | Join files line by line, tab-separated. `paste -sd, f` joins all lines with commas. |
| `column -t -s,` | Align CSV into a readable table. |

### grep: filter lines

| Command | What it does |
|---|---|
| `grep word f` | Lines containing `word`. |
| `grep -i` | Ignore case. |
| `grep -n` | Show line numbers. |
| `grep -v` | Invert: lines that do not match. |
| `grep -c` | Count matching lines. |
| `grep -l` / `-L` | Print only names of files that match / do not match. |
| `grep -r word dir/` | Recurse into a directory. `--include='*.py'` limits file types. |
| `grep -E 'a\|b'` | Extended regex: `+ ? \| () {}` work without backslashes. |
| `grep -o` | Print only the matched part, one per line. |
| `grep -w` | Match whole words only. |
| `grep -A 3 -B 1` | 3 lines after and 1 before each match. `-C 2` both sides. |
| `grep -F` | Fixed string, no regex. Faster, safe for dots and brackets. |
| `rg word` | ripgrep: recursive, respects `.gitignore`, fast. `sudo apt install ripgrep`. |

### sed: edit a stream

| Command | What it does |
|---|---|
| `sed 's/old/new/' f` | Replace the first match on each line. Prints to stdout. |
| `sed 's/old/new/g' f` | Replace all matches. Add `I` for case-insensitive: `s/old/new/gI`. |
| `sed 's#/usr/local#/opt#g'` | Any delimiter works; handy for paths. |
| `sed -i.bak 's/a/b/g' f` | Edit in place and keep `f.bak`. Plain `-i` keeps no backup. |
| `sed -n '10,20p' f` | Print only lines 10 to 20. |
| `sed '/^#/d' f` | Delete comment lines. `sed '/^$/d'` deletes empty lines. |
| `sed '1d'` / `sed '$d'` | Delete first / last line. |
| `sed -E 's/([0-9]+)ms/\1 ms/'` | Extended regex with a capture group. |
| `sed -n '/START/,/END/p'` | Print the range between two patterns. |

### awk: fields, conditions, math

| Command | What it does |
|---|---|
| `awk '{print $1, $3}' f` | Fields 1 and 3, split on whitespace. `$0` is the whole line, `$NF` the last field. |
| `awk -F, '{print $2}' f` | Comma as field separator. `-F'\t'` for TSV. |
| `awk '$3 > 100' f` | Lines where field 3 is over 100. A condition alone prints the line. |
| `awk '/ERROR/ {n++} END {print n}'` | Count matching lines. |
| `awk -F, 'NR>1 {s+=$4} END {print s}'` | Sum column 4, skipping the header (`NR` = line number). |
| `awk '{c[$1]++} END {for (k in c) print c[k], k}'` | Count by key, like `sort \| uniq -c`. |
| `awk '{printf "%-10s %8.3f\n", $1, $2}'` | Formatted output. |
| `awk -v t=0.5 '$2 < t'` | Pass a shell value in as variable `t`. |

### Glue and comparison

| Command | What it does |
|---|---|
| `xargs cmd` | Turn stdin lines into arguments for `cmd`. `-n 1` one at a time, `-P 4` four in parallel. |
| `find . -print0 \| xargs -0 cmd` | NUL-separated names, safe for spaces and newlines. |
| `diff a b` | Line differences. `diff -u` unified format (like git). `diff -r dir1 dir2` folders. |
| `cmp a b` | Byte compare; silent if identical. |
| `jq '.key' f.json` | Query JSON. Not installed: `sudo apt install jq`. `jq -r` prints raw strings. |

### Here-docs and here-strings

```bash
cat > config.yaml <<'EOF'
lr: 3e-4
batch_size: 64
EOF
grep -c lr <<< "lr: 3e-4"      # here-string: one line as stdin
```

Quoting `'EOF'` stops `$vars` from expanding inside; leave it unquoted to expand them.

## Recipes

All recipes assume sample files you can make in the drills setup below.

### Top 10 client IPs in a web log

```bash
awk '{print $1}' access.log | sort | uniq -c | sort -rn | head
```

The classic pipeline: pick field, sort, count, sort by count, top N.

### Sum and average a CSV column

```bash
awk -F, 'NR>1 {s+=$3; n++} END {printf "sum=%.2f avg=%.4f\n", s, s/n}' metrics.csv
```

`NR>1` skips the header row.

### Count ERROR lines per hour

```bash
grep ERROR app.log | cut -c1-13 | sort | uniq -c
```

Timestamps like `2026-12-10 14:03:22` → first 13 characters are date plus hour.

### Find and replace across a project, with backups

```bash
grep -rlZ 'old_model_name' --include='*.py' . | xargs -0 sed -i.bak 's/old_model_name/new_model_name/g'
```

`grep -lZ` lists files NUL-separated; `xargs -0` passes them safely to `sed -i`.

### Pull the loss curve out of a training log

```bash
grep -oE 'loss=[0-9.]+' train.log | cut -d= -f2 | tail -n 5
```

`-o` prints only the match, `cut` keeps the number.

### Follow a log and only show warnings and errors

```bash
tail -F app.log | grep --line-buffered -E 'WARN|ERROR'
```

`--line-buffered` makes grep print each line immediately instead of in chunks.

### Read fields from JSON results

```bash
jq -r '.runs[] | "\(.name)\t\(.metrics.acc)"' results.json | sort -t$'\t' -k2,2nr
```

Builds a tab-separated table from JSON, sorted by accuracy.

### Save a command's output and errors separately while watching

```bash
python train.py 2> >(tee err.log >&2) | tee out.log
```

Process substitution `>( )` lets stderr get its own `tee`; both still show on screen.

### Clean a CSV from Windows

```bash
tr -d '\r' < export.csv | sed '1s/^\xEF\xBB\xBF//' > clean.csv
```

Removes CR line endings and a UTF-8 BOM on the first line.

## Gotchas

- `cmd > file 2>&1` and `cmd 2>&1 > file` are different. The second sends errors to the
  terminal. Read redirections left to right.
- `sort f > f` empties `f` before `sort` reads it. Write to a new file, or use `sort -o f f`.
  Same for `sed ... f > f`; use `sed -i`.
- `uniq` only removes adjacent duplicates. Always `sort | uniq`, or `sort -u`.
- `sort` order depends on locale. For byte order, run `LC_ALL=C sort`; it is also much faster.
- `sort -n` on `10K 2M` is wrong; use `sort -h` for human sizes.
- `cut` cannot handle quoted CSV fields with commas inside. Use a CSV-aware tool (Python, `csvkit`,
  `duckdb`) for real CSV.
- `cut -d' '` treats each space as a separator; multiple spaces give empty fields. `awk` splits
  on runs of whitespace.
- `grep` without `-F` treats `.` as "any character". `grep 1.0` matches `100`.
- `sed -i` on a symlink replaces the link with a regular file unless you add `--follow-symlinks`.
- In `awk`, `$1` inside double quotes in the shell gets expanded by bash. Use single quotes
  around awk programs.
- Pipes buffer. When piping a live stream into `grep` and then another tool, add
  `--line-buffered` or use `stdbuf -oL`.
- Python buffers stdout when it is not a terminal; logs piped to `tee` appear late. Run with
  `python -u` or set `PYTHONUNBUFFERED=1`.

## Drills

Setup, once:

```bash
mkdir -p ~/lab/text && cd ~/lab/text
for i in $(seq 1 200); do
  printf '10.0.0.%d - - [10/Dec/2026:14:%02d:00 +0000] "GET /api/v1/predict HTTP/1.1" %d 512\n' \
    $((RANDOM % 8)) $((RANDOM % 60)) $((RANDOM % 5 == 0 ? 500 : 200))
done > access.log
printf 'epoch,step,loss,acc\n' > metrics.csv
for e in 1 2 3 4 5; do printf '%d,%d,%.3f,%.3f\n' $e $((e*100)) "0.$((9-e))" "0.$((4+e))"; done >> metrics.csv
for h in 13 14 15; do for m in 01 22 47; do
  echo "2026-12-10 $h:$m:00 INFO step ok loss=0.$h$m"
  echo "2026-12-10 $h:$m:30 ERROR cuda oom"
done; done > app.log
```

1. Count the lines in each of the three files with a single command.
<details><summary>Answer</summary>

```bash
wc -l access.log metrics.csv app.log
```
</details>

2. Show `metrics.csv` as an aligned table.
<details><summary>Answer</summary>

```bash
column -t -s, metrics.csv
```
</details>

3. Print only the `loss` column of `metrics.csv`, without the header.
<details><summary>Answer</summary>

```bash
tail -n +2 metrics.csv | cut -d, -f3
```
</details>

4. How many requests in `access.log` returned status 500?
<details><summary>Answer</summary>

```bash
grep -c '" 500 ' access.log
awk '$9 == 500' access.log | wc -l     # same, by field
```
</details>

5. List the top 3 IPs by number of requests.
<details><summary>Answer</summary>

```bash
awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -3
```
</details>

6. Count ERROR lines per hour in `app.log`.
<details><summary>Answer</summary>

```bash
grep ERROR app.log | cut -c1-13 | sort | uniq -c
```
</details>

7. Print the average accuracy from `metrics.csv` to three decimals.
<details><summary>Answer</summary>

```bash
awk -F, 'NR>1 {s+=$4; n++} END {printf "%.3f\n", s/n}' metrics.csv
```
</details>

8. Extract every `loss=` value from `app.log` and show the smallest.
<details><summary>Answer</summary>

```bash
grep -oE 'loss=[0-9.]+' app.log | cut -d= -f2 | sort -n | head -1
```
</details>

9. Run `ls app.log nope.txt` so the listing goes to `ok.txt` and the error to `err.txt`.
   Then run it again with both into `all.txt`.
<details><summary>Answer</summary>

```bash
ls app.log nope.txt > ok.txt 2> err.txt
cat ok.txt err.txt
ls app.log nope.txt &> all.txt
```
</details>

10. Show every ERROR line in `app.log` with one line of context before it and line numbers.
<details><summary>Answer</summary>

```bash
grep -n -B 1 ERROR app.log
```
</details>

11. Copy `app.log` to `app2.log`, then replace `cuda oom` with `CUDA out of memory` in place,
    keeping a `.bak`. Show the difference.
<details><summary>Answer</summary>

```bash
cp app.log app2.log
sed -i.bak 's/cuda oom/CUDA out of memory/g' app2.log
diff -u app2.log.bak app2.log | head
```
</details>

12. Create three files `a b.txt`, `c.txt`, `d.txt` with the word `todo` in each. Use
    `find -print0` and `xargs -0` to count `todo` in all of them without breaking on the space.
<details><summary>Answer</summary>

```bash
mkdir -p sp && for n in 'a b' c d; do echo todo > "sp/$n.txt"; done
find sp -name '*.txt' -print0 | xargs -0 grep -c todo
```
</details>

13. Write a small JSON file with a here-doc and print each run name and accuracy with `jq`.
    Needs `sudo apt install jq`.
<details><summary>Answer</summary>

```bash
cat > results.json <<'EOF'
{"runs": [{"name": "base", "metrics": {"acc": 0.81}},
          {"name": "lora", "metrics": {"acc": 0.86}}]}
EOF
jq -r '.runs[] | "\(.name) \(.metrics.acc)"' results.json
```
</details>

14. For each status code in `access.log`, print the count and the percentage of all requests.
<details><summary>Answer</summary>

```bash
awk '{c[$9]++; n++} END {for (k in c) printf "%s %d %.1f%%\n", k, c[k], 100*c[k]/n}' access.log
```
</details>

## Next

→ [03 · Permissions & users](03-permissions-users.md)
