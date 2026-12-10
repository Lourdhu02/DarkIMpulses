# 08 · Shell scripting

Write bash scripts that are safe to run twice, fail loudly, handle any file name, and take
arguments like a real tool.

## Mental model

A script is the commands you would type, saved in a file, plus a few rules about how bash turns
each line into words before running it. Almost every scripting bug is an expansion surprise.

```mermaid
flowchart TD
  A["line: cp $src ~/out/*.txt"] --> B[brace expansion]
  B --> C["tilde, variables, $(( )), $( )"]
  C --> D["word splitting on spaces (unquoted results only)"]
  D --> E["globbing: *.txt becomes file names (unquoted only)"]
  E --> F[quote removal]
  F --> G[run the command with its list of words]
```

- Quotes stop steps D and E. `"$var"` is always one word, whatever it contains. Unquoted `$var`
  is split on spaces and globbed. Quote every expansion unless you want splitting.
- Every command returns an **exit code**: 0 is success, 1–255 is failure. `if`, `&&`, `||` and
  `while` all branch on exit codes, not on output.
- Variables are global and untyped strings unless you say otherwise (`local`, `declare -i`,
  `declare -a`, `declare -A`).
- `[[ ... ]]` is bash syntax for tests; `[ ... ]` is an old command named `[`. In bash scripts
  use `[[ ]]`.

```text
 file="my run.log"

 rm $file         ->  rm  my  run.log          two words: wrong files
 rm "$file"       ->  rm  "my run.log"         one word: right file

 exit codes
 0        success
 1        general failure (grep: no match)
 2        misuse (bad option)
 126      found but not executable
 127      command not found
 128+N    killed by signal N  (130 = Ctrl-C, 137 = SIGKILL, 141 = SIGPIPE)
```

## Commands

### Running a script

| Command | What it does |
|---|---|
| `#!/usr/bin/env bash` | Shebang, first line: run with the first `bash` on `PATH` |
| `chmod +x run.sh` | Make it executable |
| `./run.sh` | Run it in a new process |
| `bash run.sh` | Run it without the execute bit |
| `source env.sh` / `. env.sh` | Run in the current shell (keeps its variables, `cd`) |
| `bash -x run.sh` | Trace each command as it runs |
| `shellcheck run.sh` | Static analysis (`sudo apt install shellcheck`) |

### Safety switches

| Command | What it does |
|---|---|
| `set -e` | Exit when a command fails (with exceptions, see Gotchas) |
| `set -u` | Using an unset variable is an error |
| `set -o pipefail` | A pipeline fails if any part fails, not only the last |
| `trap cleanup EXIT` | Run `cleanup` however the script ends |
| `trap 'echo "line $LINENO"' ERR` | Run on a failing command |

### Variables and expansion

| Command | What it does |
|---|---|
| `name=value` | Assign; no spaces around `=` |
| `"$name"` / `"${name}_v2"` | Use; braces separate it from following text |
| `today=$(date +%F)` | Command substitution |
| `n=$(( n + 1 ))` / `(( n++ ))` | Integer arithmetic |
| `export CUDA_VISIBLE_DEVICES=0` | Pass to child processes |
| `${var:-default}` | Value, or `default` if unset or empty |
| `${var:=default}` | Same, and assign it |
| `${var:?message}` | Exit with `message` if unset or empty |
| `${#var}` | Length |
| `${var:0:8}` | Substring: offset 0, length 8 |
| `${path##*/}` | Strip longest `*/` from the front: basename |
| `${path%/*}` | Strip shortest `/*` from the end: dirname |
| `${file%.*}` / `${file##*.}` | Drop extension / only extension |
| `${s/old/new}` / `${s//old/new}` | Replace first / all |
| `${s^^}` / `${s,,}` | Upper / lower case |

### Tests

| Command | What it does |
|---|---|
| `[[ -f $f ]]` / `[[ -d $d ]]` / `[[ -e $p ]]` | File / folder / anything exists |
| `[[ -z $s ]]` / `[[ -n $s ]]` | Empty / non-empty string |
| `[[ $a == $b ]]` / `[[ $a != $b ]]` | String compare (right side unquoted is a glob) |
| `[[ $f == *.csv ]]` | Glob match |
| `[[ $s =~ ^[0-9]+$ ]]` | Regex match; groups in `BASH_REMATCH` |
| `(( n > 10 ))` | Numeric compare |

### Arguments

| Command | What it does |
|---|---|
| `$0` | Script name |
| `$1` `$2` ... | Positional arguments |
| `$#` | Number of arguments |
| `"$@"` | All arguments, each one word; almost always what you want |
| `shift` / `shift 2` | Drop the first one / two arguments |
| `$?` | Exit code of the last command |
| `getopts "o:vh" opt` | Parse short options; `OPTARG` holds the value |

### Arrays

| Command | What it does |
|---|---|
| `arr=(a "b c" d)` | Indexed array |
| `"${arr[@]}"` / `${#arr[@]}` | All elements / count |
| `arr+=(e)` | Append |
| `"${arr[0]}"` / `"${arr[-1]}"` | First / last |
| `declare -A gpu=([a100]=80 [t4]=16)` | Associative array |
| `"${!gpu[@]}"` | Keys |
| `mapfile -t lines < list.txt` | Read a file into an array, one line each |

## Recipes

### Loop over lines safely

```bash
while IFS= read -r line; do
  printf 'got: %s\n' "$line"
done < urls.txt
```

`IFS=` keeps leading spaces, `-r` keeps backslashes. Never `for line in $(cat file)`.

### Loop over files, including odd names

```bash
shopt -s nullglob
for f in data/*.csv; do
  echo "rows in $f: $(wc -l < "$f")"
done
```

`nullglob` makes the loop run zero times when nothing matches, instead of once with `data/*.csv`.

### Branch on a value with case

```bash
case "$1" in
  train|fit) echo "training" ;;
  eval)      echo "evaluating" ;;
  *.yaml)    echo "config file $1" ;;
  *)         echo "unknown: $1" >&2; exit 2 ;;
esac
```

### Retry a flaky command

```bash
for attempt in 1 2 3 4 5; do
  curl -fsS -o data.zip "$URL" && break
  echo "attempt $attempt failed, retrying" >&2
  sleep $(( attempt * 2 ))
done
```

### Temp folder that always gets removed

```bash
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
tar -xzf dataset.tgz -C "$tmp"
```

The `EXIT` trap also runs on errors under `set -e` and on Ctrl-C.

### Here-docs: literal or expanded

```bash
cat > config.yaml <<EOF
run: $RUN_NAME
lr: ${LR:-3e-4}
EOF
cat > job.sh <<'EOF'
echo "$HOME is expanded when job.sh runs, not now"
EOF
```

Quoting the delimiter (`'EOF'`) turns expansion off.

### A template script

```bash
#!/usr/bin/env bash
# train-sweep.sh: run a training command for several learning rates.
set -euo pipefail

usage() {
  cat <<EOF
Usage: ${0##*/} [-o outdir] [-n] lr [lr ...]
  -o DIR   output folder (default: ./out)
  -n       dry run: print commands only
  -h       help
EOF
}

log() { printf '%s [%s] %s\n' "$(date +%T)" "${0##*/}" "$*" >&2; }
die() { log "error: $*"; exit 1; }

outdir=./out
dry=0
while getopts "o:nh" opt; do
  case $opt in
    o) outdir=$OPTARG ;;
    n) dry=1 ;;
    h) usage; exit 0 ;;
    *) usage >&2; exit 2 ;;
  esac
done
shift $(( OPTIND - 1 ))
(( $# > 0 )) || { usage >&2; exit 2; }

command -v python3 >/dev/null || die "python3 not found"
mkdir -p "$outdir"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

run() {
  local lr=$1
  local dest="$outdir/lr-$lr"
  local cmd=(python3 -c "print('training with lr=$lr')")
  if (( dry )); then
    log "would run: ${cmd[*]} > $dest.log"
  else
    log "lr=$lr"
    "${cmd[@]}" > "$dest.log"
  fi
}

for lr in "$@"; do
  [[ $lr =~ ^[0-9.e-]+$ ]] || die "not a number: $lr"
  run "$lr"
done
log "done, results in $outdir"
```

Logs go to stderr so stdout stays clean for data. Commands live in arrays so arguments with spaces
survive.

## Gotchas

- Unquoted variables break on spaces and expand globs. Quote: `"$f"`, `"$@"`, `"$(cmd)"`.
- `var = 1` runs a command named `var`. No spaces around `=`.
- `set -e` does not fire inside `if` conditions, on the left of `&&` or `||`, after `!`, or in
  any function called from those places. Do not rely on it alone; check what matters.
- `local out=$(cmd)` hides the exit code of `cmd` (it returns the status of `local`). Write
  `local out; out=$(cmd)`.
- `(( n++ ))` when `n` is 0 returns status 1, which kills a `set -e` script. Use
  `n=$(( n + 1 ))`.
- `grep` with no match exits 1. In a `set -e` script use `grep ... || true` when no match is fine.
- With `pipefail`, `producer | head -1` can fail because the producer is killed by SIGPIPE (141).
- With `set -u`, `$1` is an error when there are no arguments. Use `${1:-}` to test it.
- `[ $a == $b ]` breaks when a variable is empty. `[[ ]]` does not split, so it is safe.
- `echo` treats `-n` and `-e` in data as options. Use `printf '%s\n' "$x"` for arbitrary text.
- A pipe into `while` runs the loop in a subshell; variables set inside are lost after it. Feed
  the loop with `< file` or `< <(cmd)` instead.
- Windows line endings give `/usr/bin/env: 'bash\r': No such file or directory`. Fix with
  `sed -i 's/\r$//' run.sh`.
- WSL note: scripts on `/mnt/c` may lack the execute bit or have CRLF endings. Keep scripts in the
  Linux home (`~`).

## Drills

Work in `~/lab/script`. Install `shellcheck` first if you can (`sudo apt install shellcheck`);
drill 12 needs it.

1. Write `hello.sh` that prints `hello, NAME` where NAME is the first argument, or `world` if none.
   Make it executable and run it with and without an argument.

<details><summary>Answer</summary>

```bash
mkdir -p ~/lab/script && cd ~/lab/script
cat > hello.sh <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
echo "hello, ${1:-world}"
EOF
chmod +x hello.sh
./hello.sh; ./hello.sh Ada
```
</details>

2. Create a file named `my run.log`. Show that `rm $f` fails and `rm "$f"` works.

<details><summary>Answer</summary>

```bash
cd ~/lab/script
touch "my run.log"; f="my run.log"
rm $f          # rm: cannot remove 'my', 'run.log'
rm "$f" && ls
```
</details>

3. Given `p=/data/runs/exp-7/model.final.ckpt`, print the folder, the file name, the name without
   the last extension, and the last extension, using only parameter expansion.

<details><summary>Answer</summary>

```bash
p=/data/runs/exp-7/model.final.ckpt
echo "${p%/*}"; f=${p##*/}; echo "$f"; echo "${f%.*}"; echo "${f##*.}"
```
</details>

4. Write `count.sh` that prints how many arguments it got and each one on its own line, numbered.
   Test it with `./count.sh a "b c" d`.

<details><summary>Answer</summary>

```bash
cat > count.sh <<'EOF'
#!/usr/bin/env bash
echo "$# args"
i=1
for a in "$@"; do printf '%d: %s\n' "$i" "$a"; i=$(( i + 1 )); done
EOF
chmod +x count.sh && ./count.sh a "b c" d
```
</details>

5. Create five files `a.csv` to `e.csv` with different line counts. Loop over them and print only
   those with more than 3 lines.

<details><summary>Answer</summary>

```bash
cd ~/lab/script
for x in a b c d e; do seq "$(( RANDOM % 8 + 1 ))" > "$x.csv"; done
for f in *.csv; do
  n=$(wc -l < "$f")
  (( n > 3 )) && echo "$f $n"
done
```
</details>

6. Read `urls.txt` (make it with 3 lines, one starting with spaces) line by line and print each
   with its length, preserving the spaces.

<details><summary>Answer</summary>

```bash
printf 'https://a.example\n   https://b.example\nhttps://c.example\n' > urls.txt
while IFS= read -r line; do printf '%2d [%s]\n' "${#line}" "$line"; done < urls.txt
```
</details>

7. Store GPU memory sizes in an associative array (`a100=80 h100=80 t4=16 l4=24`) and print the
   names with at least 24 GB, sorted.

<details><summary>Answer</summary>

```bash
declare -A mem=([a100]=80 [h100]=80 [t4]=16 [l4]=24)
for g in "${!mem[@]}"; do (( mem[$g] >= 24 )) && echo "$g"; done | sort
```
</details>

8. Show the `set -e` trap with `(( ))`: a script that sets `n=0`, runs `(( n++ ))`, then echoes
   `after`. Run it, then fix it.

<details><summary>Answer</summary>

```bash
printf '#!/usr/bin/env bash\nset -e\nn=0\n(( n++ ))\necho after\n' > inc.sh
bash inc.sh; echo "exit $?"          # no "after", exit 1
sed -i 's/(( n++ ))/n=$(( n + 1 ))/' inc.sh
bash inc.sh
```
</details>

9. Show that a variable set inside `cmd | while read` is lost, and fix it with process substitution.

<details><summary>Answer</summary>

```bash
n=0; seq 5 | while read -r x; do n=$x; done; echo "pipe: $n"      # 0
n=0; while read -r x; do n=$x; done < <(seq 5); echo "procsub: $n" # 5
```
</details>

10. Write `work.sh` that creates a temp folder, prints its path, then sleeps 30 s. A trap must
    remove the folder on exit. Run it, press Ctrl-C, check the folder is gone.

<details><summary>Answer</summary>

```bash
cat > work.sh <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
tmp=$(mktemp -d)
trap 'echo "cleaning $tmp"; rm -rf "$tmp"' EXIT
echo "$tmp"
sleep 30
EOF
chmod +x work.sh && ./work.sh   # Ctrl-C, then: ls -d /tmp/tmp.* to check
```
</details>

11. Add `getopts` to a script `opts.sh` that accepts `-v` (verbose flag) and `-o FILE`, then
    prints the settings and the remaining arguments.

<details><summary>Answer</summary>

```bash
cat > opts.sh <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
verbose=0 out=-
while getopts "vo:" opt; do
  case $opt in v) verbose=1 ;; o) out=$OPTARG ;; *) exit 2 ;; esac
done
shift $(( OPTIND - 1 ))
echo "verbose=$verbose out=$out rest=$*"
EOF
chmod +x opts.sh && ./opts.sh -v -o r.txt x y
```
</details>

12. Save the template script above as `sweep.sh`, run it with `-n 1e-3 3e-4`, then without `-n`.
    Run `shellcheck` on it and on a deliberately broken copy with `$f` unquoted.

<details><summary>Answer</summary>

```bash
cd ~/lab/script
# paste the template into sweep.sh, then:
chmod +x sweep.sh
./sweep.sh -n 1e-3 3e-4
./sweep.sh -o out 1e-3 3e-4 && cat out/*.log
shellcheck sweep.sh
printf '#!/usr/bin/env bash\nf="a b"\nrm $f\n' > bad.sh && shellcheck bad.sh   # SC2086
```
</details>

## Next

→ [09 · SSH & remote work](09-ssh-remote.md)
