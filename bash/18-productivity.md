# 18 · Productivity

Shape bash into a fast, personal workspace: startup files, aliases, history, key bindings, modern search tools, and versioned dotfiles.

## Mental model

Bash reads different startup files depending on how it starts. Get this wrong and an alias works
in one terminal but not in tmux, or a `PATH` change applies only after a re-login.

```mermaid
flowchart TD
  A[bash starts] --> B{"Login shell?<br/>ssh, wsl, bash -l, tmux pane"}
  B -- yes --> C["/etc/profile"]
  C --> D["first found of ~/.bash_profile, ~/.bash_login, ~/.profile"]
  D --> E["Ubuntu's ~/.profile sources ~/.bashrc"]
  B -- no --> F{Interactive?}
  F -- yes: new terminal tab, bash --> G["/etc/bash.bashrc then ~/.bashrc"]
  F -- no: scripts, cron --> H["no startup files, only BASH_ENV"]
  E --> I["~/.bashrc sources ~/.bash_aliases"]
  G --> I
```

The practical rule on Ubuntu:

- **`~/.profile`**: environment for the whole login (`PATH`, `EDITOR`, `CUDA_HOME`). Read once.
- **`~/.bashrc`**: everything interactive (aliases, functions, prompt, history, key bindings).
- **`~/.bash_aliases`**: Ubuntu's `.bashrc` already sources it; a clean place for your additions.
- Do not create `~/.bash_profile` casually: if it exists, bash skips `~/.profile` entirely.

Scripts do not read `~/.bashrc`. An alias you rely on in a script will not exist there; use a function
in the script or the full command.

Readline, the line editor inside bash, has emacs-style keys. Learning eight of them saves more time
than any plugin.

```text
        Alt+B      Ctrl+A                Ctrl+E      Alt+F
          ←──        |←────────────────────→|        ──→
   python train.py --lr 3e-4 --epochs 10 --batch 32
                     ^ cursor
   Ctrl+W  delete word left of cursor      Ctrl+U  delete to start of line
   Alt+D   delete word right of cursor     Ctrl+K  delete to end of line
   Ctrl+Y  paste what you just deleted     Ctrl+L  clear screen, keep the line
   Ctrl+R  search history backwards        Alt+.   insert last argument of previous command
   Ctrl+X Ctrl+E  edit the line in $EDITOR, run on save
```

WSL note: Windows Terminal may grab some `Alt` and `Ctrl` combos; check its Actions settings if a key does nothing.

## Commands

### Startup and configuration

| Command | What it does |
|---|---|
| `source ~/.bashrc` | Re-read config in the current shell (`. ~/.bashrc` is the same) |
| `shopt login_shell` | Shows whether this shell is a login shell |
| `alias` / `alias ll='ls -alF'` | List aliases / define one |
| `unalias NAME` | Remove an alias |
| `\cmd` or `command cmd` | Run the real command, bypassing an alias: `\ls` |
| `type NAME` | Alias, function, builtin, or file: `type ll` |
| `declare -f NAME` | Print a function's definition |
| `bind -P` | List readline functions and their keys |

### History

| Command | What it does |
|---|---|
| `history 20` | Last 20 commands with numbers |
| `Ctrl+R` | Reverse search; `Ctrl+R` again for older match, `Enter` run, `Ctrl+G` cancel |
| `!!` | Previous command: `sudo !!` |
| `!$` | Last argument of the previous command line: `mkdir -p runs/a`, then `cd !$` on the next line |
| `!n` / `!prefix` | Run history number n / last command starting with prefix: `!py` |
| `^old^new` | Re-run previous command with a substitution |
| `HISTSIZE` / `HISTFILESIZE` | Lines kept in memory / in `~/.bash_history` (Ubuntu: 1000 / 2000) |
| `HISTCONTROL=ignoreboth` | Skip duplicates and lines starting with a space (Ubuntu default) |
| `HISTTIMEFORMAT='%F %T '` | Show timestamps in `history` |
| `history -a` | Append this session's new lines to the file now |

### Completion and help

| Command | What it does |
|---|---|
| `Tab` / `Tab Tab` | Complete / list candidates (commands, paths, git branches, apt packages) |
| `man CMD` | Manual page; `/word` to search, `n` next, `q` quit |
| `man -k WORD` / `apropos WORD` | Search man page descriptions: `apropos partition` |
| `CMD --help \| less` | Quick flag reference |
| `tldr CMD` | Example-first cheat sheet (package `tealdeer`; run `tldr --update` once) |

### Modern tools (none installed by default)

`sudo apt install fzf ripgrep fd-find bat zoxide eza tealdeer`

All are in the Ubuntu 26.04 archive. Two install under different names because of older
packages that claimed the short names: `fd` is `fdfind`, `bat` is `batcat`.

| Command | What it does |
|---|---|
| `rg PATTERN` | Recursive search, respects `.gitignore`, skips hidden/binary: `rg -n "lr_scheduler"` |
| `rg -t py PAT` / `rg -g '!data/' PAT` | Only Python files / exclude a glob |
| `rg -l PAT` / `rg -i PAT` / `rg --hidden PAT` | Filenames only / ignore case / include dotfiles |
| `fdfind NAME` | Find files by name (regex), respects `.gitignore`: `fdfind config` |
| `fdfind -e py` / `fdfind -H -t f env` | By extension / include hidden, files only |
| `batcat FILE` | `cat` with syntax highlighting and line numbers: `batcat train.py` |
| `batcat -p -l yaml FILE` | Plain (no decorations), force language |
| `fzf` | Fuzzy-pick from stdin: `nvim "$(fdfind -e py \| fzf)"` |
| `Ctrl+R` / `Ctrl+T` / `Alt+C` | With fzf key bindings: fuzzy history / insert file path / cd into dir |
| `z NAME` | zoxide: jump to the most used dir matching NAME: `z llm` |
| `zi NAME` | zoxide with an fzf picker |
| `eza -l --git` | `ls -l` with git status column |
| `eza --tree --level=2` | Directory tree |

## Recipes

### Aliases in ~/.bash_aliases

```bash
cat >> ~/.bash_aliases <<'EOF'
alias ll='ls -alFh'
alias ..='cd ..'
alias gs='git status -sb'
alias gl='git log --oneline --graph --all -20'
alias fd='fdfind'
alias bat='batcat'
alias gpu='nvidia-smi --query-gpu=index,utilization.gpu,memory.used,memory.total --format=csv'
alias venv='source .venv/bin/activate'
EOF
source ~/.bash_aliases
```

Aliases are for fixed text; anything taking arguments in the middle needs a function.

### Functions worth having

```bash
cat >> ~/.bash_aliases <<'EOF'
mkcd() { mkdir -p -- "$1" && cd -- "$1"; }
# newest file in a dir, e.g. latest checkpoint
latest() { ls -t -- "${1:-.}" | head -n 1; }
# follow a log, surviving rotation
tf() { tail -n 50 -F -- "$1"; }
EOF
```

Functions run in the current shell, so `mkcd` can change your directory; a script cannot.

### Bigger, shared, timestamped history

```bash
cat >> ~/.bashrc <<'EOF'
HISTSIZE=100000
HISTFILESIZE=200000
HISTCONTROL=ignoreboth:erasedups
HISTTIMEFORMAT='%F %T '
PROMPT_COMMAND="history -a${PROMPT_COMMAND:+; $PROMPT_COMMAND}"
EOF
```

`history -a` after each prompt means tmux panes and SSH sessions do not lose each other's commands.

### Enable fzf key bindings on Ubuntu

```bash
sudo apt install fzf
cat /usr/share/doc/fzf/README.Debian           # how Debian/Ubuntu packages them
cat >> ~/.bashrc <<'EOF'
[ -f /usr/share/doc/fzf/examples/key-bindings.bash ] && . /usr/share/doc/fzf/examples/key-bindings.bash
[ -f /usr/share/doc/fzf/examples/completion.bash ] && . /usr/share/doc/fzf/examples/completion.bash
export FZF_DEFAULT_COMMAND='fdfind --type f --hidden --exclude .git'
export FZF_CTRL_T_COMMAND="$FZF_DEFAULT_COMMAND"
EOF
```

The package does not enable bindings by itself. `eval "$(fzf --bash)"` is the upstream way since fzf 0.48 and also works.

### Search a codebase fast

```bash
rg -n "def forward" -t py
rg -l "wandb" | xargs -r batcat -p --paging=never | head -50
fdfind -e yaml configs | fzf --preview 'batcat --color=always {}'
```

`rg` and `fdfind` skip `.venv` and `data/` when they are in `.gitignore`, which is most of the speed.

### Jump around with zoxide

```bash
sudo apt install zoxide
echo 'eval "$(zoxide init bash)"' >> ~/.bashrc
source ~/.bashrc
cd ~/projects/tiny-llm; cd ~; z tiny        # jumps back
```

zoxide learns from every `cd`; after a day you rarely type full paths.

### Dotfiles in a git repo with symlinks

```bash
mkdir -p ~/dotfiles && cd ~/dotfiles && git init -b main
for f in .bashrc .bash_aliases .tmux.conf .gitconfig; do
  [ -f ~/"$f" ] && [ ! -L ~/"$f" ] && mv ~/"$f" ~/dotfiles/"${f#.}"
  ln -sfn ~/dotfiles/"${f#.}" ~/"$f"
done
git add . && git commit -m "Initial dotfiles"
```

On a new server: clone the repo and rerun the `ln -sfn` loop. Keep secrets out of it.

### A starter ~/.bashrc block

```bash
cat >> ~/.bashrc <<'EOF'
# ---- personal ----
export EDITOR=nvim VISUAL=nvim
shopt -s globstar autocd cdspell
PS1='\[\e[2m\]\t\[\e[0m\] \u@\h:\w$(__git_ps1 " (%s)" 2>/dev/null)\n\$ '
command -v zoxide >/dev/null && eval "$(zoxide init bash)"
[ -f /usr/share/doc/fzf/examples/key-bindings.bash ] && . /usr/share/doc/fzf/examples/key-bindings.bash
[ -f ~/.bashrc.local ] && . ~/.bashrc.local     # per-machine settings, not in git
EOF
```

`globstar` makes `**/*.py` recursive; `__git_ps1` comes from git's bash completion and shows the branch.

## Gotchas

- Editing `~/.bashrc` changes nothing in open shells until you `source ~/.bashrc` or open a new one.
- Creating `~/.bash_profile` makes bash ignore `~/.profile`, so `~/.bashrc` stops loading in login
  shells (SSH, tmux panes). If you must have one, make it `. ~/.profile`.
- `PATH` set in `~/.bashrc` is not seen by cron, systemd units, or `ssh host cmd`. Put it in
  `~/.profile` and use absolute paths in jobs.
- `alias rm='rm -i'` trains you to rely on a prompt that is absent on every other machine.
- An alias named like a real command (`fd`, `bat`) hides it; on Ubuntu that is the point, but be
  aware that scripts will still need `fdfind` and `batcat`.
- Commands starting with a space are not saved with `ignoreboth`. Use that for lines containing tokens.
- `!` inside double quotes triggers history expansion: `echo "done!"` may fail. Use single quotes.
- A syntax error in `~/.bashrc` can make every new shell print errors; test with `bash -n ~/.bashrc`.
- `ln -s` to a dotfile with a relative target breaks when the link is read from another dir. Use
  absolute paths (`~/dotfiles/...` expands to one).

## Drills

Sandbox: `mkdir -p ~/lab/productivity && cd ~/lab/productivity`. Config drills use a fake home
(`~/lab/productivity/home`) so your real dotfiles stay untouched. Tool drills need
`sudo apt install fzf ripgrep fd-find bat zoxide eza tealdeer`.

1. Is your current shell a login shell? Which startup files exist in your real home?
<details><summary>Answer</summary>

```bash
shopt login_shell
ls -la ~ | grep -E '\.(profile|bashrc|bash_profile|bash_login|bash_aliases)$'
```
</details>

2. Start a fresh shell with a fake home and a minimal `.bashrc` that defines `alias hi='echo hi'`.
   Prove the alias exists there and not in your current shell.
<details><summary>Answer</summary>

```bash
mkdir -p home && echo "alias hi='echo hi'" > home/.bashrc
HOME=$PWD/home bash -i -c 'hi; type hi'
type hi
```
</details>

3. Show that a script does not see aliases defined in your `.bashrc`.
<details><summary>Answer</summary>

```bash
printf '#!/usr/bin/env bash\nll\n' > noalias.sh && chmod +x noalias.sh
./noalias.sh            # ll: command not found
```
</details>

4. Write a function `mkcd` in the current shell, use it to create and enter `a/b/c`, then print its definition.
<details><summary>Answer</summary>

```bash
mkcd() { mkdir -p -- "$1" && cd -- "$1"; }
mkcd ~/lab/productivity/a/b/c && pwd
declare -f mkcd
cd ~/lab/productivity
```
</details>

5. Use history shortcuts: run `ls /etc/hostname`, then `cat` the same file with `!$`, then re-run
   with `^cat^wc -c`.
<details><summary>Answer</summary>

```bash
ls /etc/hostname
cat !$
^cat^wc -c
```
</details>

6. Turn on timestamps in history for this shell, find your last 5 `git` commands, then run a command
   with a leading space and confirm it is not recorded.
<details><summary>Answer</summary>

```bash
HISTTIMEFORMAT='%F %T '
history | grep ' git ' | tail -5
 echo secret-ish
history 3
```
</details>

7. Type `echo one two three four`, then without retyping: jump to start, jump to end, delete the
   last word, delete the whole line, paste it back.
<details><summary>Answer</summary>

```bash
# Ctrl+A, Ctrl+E, Ctrl+W, Ctrl+U, Ctrl+Y
```
</details>

8. Create 50 files across folders, then find all `.py` files with `fdfind` and every file containing
   `TODO` with `rg`, excluding a `data/` folder.
<details><summary>Answer</summary>

```bash
mkdir -p proj/{src,data,tests}
for i in $(seq 1 25); do echo "x=$i" > proj/src/m$i.py; echo "TODO $i" > proj/data/d$i.txt; done
echo "# TODO fix" > proj/tests/test_a.py
fdfind -e py . proj | wc -l
rg -l TODO proj -g '!data/'
```
</details>

9. Pick a Python file with `fzf` and open it in `batcat` with line numbers.
<details><summary>Answer</summary>

```bash
batcat -n "$(fdfind -e py . proj | fzf)"
```
</details>

10. Enable fzf key bindings in the current shell only, then use `Ctrl+R` and `Ctrl+T`.
<details><summary>Answer</summary>

```bash
. /usr/share/doc/fzf/examples/key-bindings.bash
# Ctrl+R: fuzzy history   Ctrl+T: insert a file path
```
</details>

11. Initialize zoxide in this shell, visit `proj/src` and `proj/tests` a few times, then jump with `z`.
<details><summary>Answer</summary>

```bash
eval "$(zoxide init bash)"
cd proj/src; cd ~; cd ~/lab/productivity/proj/tests; cd ~
z src && pwd
zoxide query -l | head
```
</details>

12. Find man pages about "partition" with `apropos`, then read the `tldr` page for `tar`.
<details><summary>Answer</summary>

```bash
apropos partition | head
tldr --update && tldr tar
```
</details>

13. In the fake home, build a dotfiles repo: move `home/.bashrc` into `home/dotfiles/bashrc`, symlink
    it back, commit, and verify the link.
<details><summary>Answer</summary>

```bash
H=$PWD/home
mkdir -p "$H/dotfiles" && git -C "$H/dotfiles" init -b main
mv "$H/.bashrc" "$H/dotfiles/bashrc"
ln -sfn "$H/dotfiles/bashrc" "$H/.bashrc"
git -C "$H/dotfiles" add . && git -C "$H/dotfiles" -c user.name=Lab -c user.email=lab@example.com commit -m "bashrc"
ls -l "$H/.bashrc"; HOME=$H bash -i -c 'type hi'
```
</details>

## Next

→ [Back to the map](README.md)
