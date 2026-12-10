# 14 · Python environments

Give every project its own Python and packages, run Jupyter on a remote box, and manage model downloads.

## Mental model

Ubuntu itself is written partly in Python. The system interpreter (`/usr/bin/python3`) and its
packages belong to apt. If you `pip install` into it, you can break apt tools. Since Ubuntu 23.04
pip refuses with `error: externally-managed-environment` (PEP 668). That error is a guard rail,
not a bug.

So every project gets an **environment**: a folder with its own interpreter link and
`site-packages`. Four ways to get one:

```mermaid
flowchart TD
  SYS["System python3 (apt owns it)"] --> VENV["python3 -m venv .venv"]
  SYS --> PIPX["pipx: one venv per CLI tool"]
  UV["uv: fast installer + Python versions"] --> UVENV[".venv per project, uv.lock"]
  UV --> UVPY["uv python install 3.12"]
  CONDA["Miniforge / conda"] --> CENV["named envs with non-Python libs: CUDA, MKL"]
  VENV --> PROJ[your project]
  UVENV --> PROJ
  CENV --> PROJ
```

- **venv** ships with Python (`python3-venv` package). Always available, no extras.
- **uv** is one binary that replaces pip, venv, pip-tools, pipx and pyenv, and is much faster.
  It can also download Python versions Ubuntu does not ship. Good default for new projects.
- **conda** (use **Miniforge**, which defaults to the conda-forge channel) installs non-Python
  binaries too: CUDA libraries, compilers, GDAL. Use it when pip wheels do not cover a library.
- **pipx** installs command-line tools (ruff, black, httpie) each in its own venv, on your PATH.

What a venv is on disk:

```text
myproj/
├── .venv/
│   ├── bin/
│   │   ├── activate          ← source this to put .venv/bin first on PATH
│   │   ├── python -> /usr/bin/python3.14
│   │   └── pip
│   ├── lib/python3.14/site-packages/   ← your packages live here
│   └── pyvenv.cfg            ← home = /usr/bin, version = 3.14.x
├── requirements.txt          ← or pyproject.toml + uv.lock
└── train.py
```

Activation only changes `PATH` (and the prompt). You can skip it and call `.venv/bin/python`
directly, which is what cron jobs and systemd units should do.

For ML, the other big thing is **caches**: pip, uv, conda, Hugging Face and PyTorch all download
gigabytes into `~/.cache`. On a server with a small root disk, point them at a big data disk.

## Commands

### venv and pip

| Command | What it does |
|---|---|
| `python3 -m venv .venv` | Create an environment in `.venv` (needs `python3-venv`) |
| `source .venv/bin/activate` | Use it in this shell |
| `deactivate` | Go back to the system Python |
| `which python` / `python -c 'import sys; print(sys.prefix)'` | Check which env is active |
| `python -m pip install numpy` | Install into the active env (`python -m pip` avoids PATH mix-ups) |
| `pip install -r requirements.txt` | Install a list |
| `pip freeze > requirements.txt` | Save exact installed versions |
| `pip list --outdated` | What could be upgraded |
| `pip show torch` | Version, location, dependencies |
| `pip cache dir` / `pip cache purge` | Where pip caches wheels / empty it |

### pipx (CLI tools)

| Command | What it does |
|---|---|
| `sudo apt install pipx` | Install pipx from Ubuntu |
| `pipx ensurepath` | Add `~/.local/bin` to PATH |
| `pipx install ruff` | Install a tool in its own venv |
| `pipx list` | Installed tools |
| `pipx upgrade-all` | Upgrade them all |

### uv

| Command | What it does |
|---|---|
| `curl -LsSf https://astral.sh/uv/install.sh \| sh` | Official installer into `~/.local/bin` (or `pipx install uv`) |
| `uv self update` | Update a script-installed uv |
| `uv python install 3.12` | Download a managed Python 3.12 |
| `uv python list` | Pythons uv can see or download |
| `uv venv` / `uv venv --python 3.12` | Create `.venv`, optionally with a given Python |
| `uv pip install -r requirements.txt` | pip-compatible install into `.venv`, much faster |
| `uv init myproj` | New project with `pyproject.toml` |
| `uv add torch numpy` | Add dependencies, update `uv.lock`, install |
| `uv remove numpy` | Drop a dependency |
| `uv sync` | Make `.venv` match `uv.lock` exactly (after a `git pull`) |
| `uv run python train.py` | Run inside the project env, syncing first |
| `uv tool install ruff` | Like pipx, managed by uv |
| `uv cache dir` / `uv cache clean` | Cache location / empty it |

### conda (Miniforge)

| Command | What it does |
|---|---|
| `bash Miniforge3-Linux-x86_64.sh -b -p ~/miniforge3` | Install without prompts |
| `~/miniforge3/bin/conda init bash` | Hook conda into `~/.bashrc` |
| `conda create -n ml python=3.12` | New named env |
| `conda activate ml` / `conda deactivate` | Switch in and out |
| `conda install -c conda-forge cudnn` | Install a non-Python library |
| `conda env list` | All envs |
| `conda env export > environment.yml` | Save an env |
| `conda env create -f environment.yml` | Recreate it |
| `conda clean --all` | Delete cached package tarballs |

### Jupyter and Hugging Face

| Command | What it does |
|---|---|
| `jupyter lab --no-browser --ip 127.0.0.1 --port 8888` | Start JupyterLab on the server, local only |
| `ssh -N -L 8888:localhost:8888 user@server` | Tunnel it to your laptop |
| `jupyter server list` | Running servers and their tokens |
| `python -m ipykernel install --user --name proj` | Make a venv selectable as a kernel |
| `pip install -U huggingface_hub` | Gets the `hf` CLI (the old `huggingface-cli` is removed in v1.0) |
| `hf auth login` / `hf auth whoami` | Store and check your token |
| `hf download gpt2` | Download a repo into the cache |
| `hf download gpt2 config.json` | One file |
| `hf download org/model --include "*.safetensors" --local-dir ./model` | Filtered, into a folder |
| `hf download org/data --repo-type dataset --revision v1.1` | A dataset at a tag or branch |
| `hf download org/model --dry-run` | Preview what would be downloaded |
| `hf cache ls` | Cached repos and sizes; `--sort size --limit 10` for the biggest |
| `hf cache rm model/gpt2` | Remove a cached repo |
| `hf cache prune` | Drop unreferenced revisions and partial files |
| `hf env` | Versions, token status, cache paths |

## Recipes

### New project with venv

```bash
mkdir -p ~/proj/clf && cd ~/proj/clf
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -U pip
python -m pip install numpy pandas scikit-learn
python -m pip freeze > requirements.txt
```

Classic setup that works on any Ubuntu with `python3-venv`.

### New project with uv

```bash
uv init ~/proj/llm && cd ~/proj/llm
uv python install 3.12
uv python pin 3.12
uv add transformers accelerate
uv run python -c 'import transformers; print(transformers.__version__)'
```

`pyproject.toml` lists what you asked for; `uv.lock` pins everything. Commit both.

### Install PyTorch with the right CUDA build

```bash
# copy the exact index URL for your CUDA from pytorch.org/get-started
uv pip install torch --index-url https://download.pytorch.org/whl/cu128
python -c 'import torch; print(torch.version.cuda, torch.cuda.is_available())'
```

The wheel brings its own CUDA runtime. It only needs a driver new enough (file 13).

### Jupyter on a remote GPU box

```bash
# server, inside tmux (file 15)
source ~/proj/llm/.venv/bin/activate
jupyter lab --no-browser --ip 127.0.0.1 --port 8888
# laptop
ssh -N -L 8888:localhost:8888 alice@gpu-box
# open http://localhost:8888 and paste the token from the server output
```

Nothing listens on a public port, and the session survives a laptop sleep if run in tmux.

### Download a model to a big disk and resume

```bash
export HF_HOME=/data/hf          # cache moves here
hf download meta-llama/Llama-3.1-8B-Instruct --exclude "original/*" --dry-run   # preview
hf download meta-llama/Llama-3.1-8B-Instruct --exclude "original/*"
# connection dropped? run the same command again: finished files are skipped
hf cache ls
```

Gated models need `hf auth login` and access granted on the model page first.

### Move every cache off a small root disk

```bash
cat >> ~/.bashrc <<'EOF'
export HF_HOME=/data/cache/huggingface
export PIP_CACHE_DIR=/data/cache/pip
export UV_CACHE_DIR=/data/cache/uv
export TORCH_HOME=/data/cache/torch
EOF
source ~/.bashrc
```

Set once per machine. For conda, also set `pkgs_dirs` in `~/.condarc`.

### Reproduce an environment on another machine

```bash
git clone git@github.com:alice/llm.git && cd llm
uv sync              # uv project
# or: python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
# or: conda env create -f environment.yml
```

The lock file plus one command gives the same versions everywhere.

## Gotchas

- `sudo pip install` puts packages where apt expects to own files. Never do it. The
  `--break-system-packages` flag exists; do not use it on a system you care about.
- `externally-managed-environment`: you forgot to activate the venv, or you need `pipx` for a
  tool, or `sudo apt install python3-<name>` for a system-wide library.
- `python3 -m venv` fails with "ensurepip is not available": `sudo apt install python3-venv`.
- `pip` and `python` can point at different envs. Use `python -m pip`, and check `which python`.
- Do not commit `.venv`. Add it to `.gitignore`; commit `requirements.txt` or `uv.lock`.
- A venv records the absolute path of its Python. Moving or renaming the folder breaks it.
  Delete and recreate instead.
- Mixing conda and pip in one env works, but install conda packages first and pip last.
- Do not activate conda's `base` and a venv at the same time. `which python` tells you who won.
- `pip freeze` on a big env includes every transitive dependency. Fine for pinning, noisy to read.
- Hugging Face's `--local-dir` keeps a small `.cache/huggingface` folder inside the target.
  Leave it; it lets later runs skip files already downloaded.
- The `hf` CLI and its commands changed in 2025 (`huggingface-cli` → `hf`, `scan-cache` →
  `hf cache ls`). Old tutorials will not match. Check `hf --help`.
- WSL note: keep envs and caches in the Linux filesystem (`~`), not under `/mnt/c`. Access across
  the Windows boundary is many times slower.

## Drills

Work in `~/lab/pyenv`. Nothing here needs sudo except drill 6. Drills 9-12 need `uv`; 13 needs
network access to huggingface.co.

```bash
mkdir -p ~/lab/pyenv && cd ~/lab/pyenv
```

1. Find the system Python's version and location, and the PEP 668 marker file.

<details><summary>Answer</summary>

```bash
python3 --version; type python3
ls /usr/lib/python3*/EXTERNALLY-MANAGED
```
</details>

2. Try `pip install` outside any venv and read the error. Do not override it.

<details><summary>Answer</summary>

```bash
python3 -m pip install requests      # error: externally-managed-environment
```
</details>

3. Create a venv in `a/.venv`, activate it, and prove `python` now comes from it.

<details><summary>Answer</summary>

```bash
mkdir -p a && cd a
python3 -m venv .venv
source .venv/bin/activate
which python; python -c 'import sys; print(sys.prefix)'
cat .venv/pyvenv.cfg
```
</details>

4. Install `requests` into it, freeze to `requirements.txt`, then deactivate.

<details><summary>Answer</summary>

```bash
python -m pip install requests
python -m pip freeze > requirements.txt
cat requirements.txt
deactivate; cd ..
```
</details>

5. Rebuild the same packages in `b/.venv` from `a/requirements.txt` without activating.

<details><summary>Answer</summary>

```bash
python3 -m venv b/.venv
b/.venv/bin/python -m pip install -r a/requirements.txt
b/.venv/bin/python -c 'import requests; print(requests.__version__)'
```
</details>

6. (sudo) Install pipx and use it to install `ruff`. Where does the binary live?

<details><summary>Answer</summary>

```bash
sudo apt install pipx
pipx ensurepath && source ~/.bashrc
pipx install ruff
type ruff; pipx list
```
</details>

7. Show the size of each venv and of pip's cache.

<details><summary>Answer</summary>

```bash
du -sh a/.venv b/.venv
du -sh "$(python3 -m pip cache dir 2>/dev/null || echo ~/.cache/pip)"
```
</details>

8. Move a venv folder and see what breaks.

<details><summary>Answer</summary>

```bash
mv b b-moved
b-moved/.venv/bin/pip --version   # bad interpreter: old absolute path in the shebang
rm -rf b-moved
```
</details>

9. With uv, create a venv with Python 3.12 (download it if needed) and check its version.

<details><summary>Answer</summary>

```bash
uv python install 3.12
uv venv --python 3.12 c/.venv
c/.venv/bin/python --version
```
</details>

10. Time a `pip install` against a `uv pip install` of the same package in fresh venvs.

<details><summary>Answer</summary>

```bash
python3 -m venv p && time p/bin/pip install -q pandas
uv venv -q u && time VIRTUAL_ENV=$PWD/u uv pip install -q pandas
```
</details>

11. Make a uv project, add `rich`, run a one-liner through it, and look at the lock file.

<details><summary>Answer</summary>

```bash
uv init proj && cd proj
uv add rich
uv run python -c 'from rich import print; print("[bold]ok[/bold]")'
head -20 uv.lock; cd ..
```
</details>

12. Delete `proj/.venv` and get it back exactly from the lock file.

<details><summary>Answer</summary>

```bash
rm -rf proj/.venv
(cd proj && uv sync && uv run python -c 'import rich; print("restored")')
```
</details>

13. Point `HF_HOME` at `~/lab/pyenv/hf`, download only `config.json` of `gpt2`, list the cache,
    then remove it.

<details><summary>Answer</summary>

```bash
export HF_HOME=~/lab/pyenv/hf
uvx hf download gpt2 config.json     # or: pip install huggingface_hub in a venv
uvx hf cache ls
uvx hf cache rm model/gpt2 -y
unset HF_HOME
```
</details>

14. Register venv `a` as a Jupyter kernel named `lab-a`, list kernels, then remove it.

<details><summary>Answer</summary>

```bash
a/.venv/bin/python -m pip install ipykernel
a/.venv/bin/python -m ipykernel install --user --name lab-a
ls ~/.local/share/jupyter/kernels/
rm -rf ~/.local/share/jupyter/kernels/lab-a
```
</details>

## Next

→ [15 · Long-running jobs](15-long-jobs-tmux.md)
