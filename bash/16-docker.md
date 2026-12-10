# 16 · Docker

Run, build, and clean up containers on Ubuntu, including GPU containers for model training and serving.

## Mental model

- An **image** is a read-only stack of filesystem layers plus metadata (default command, env, ports).
  You build it from a `Dockerfile` or pull it from a registry.
- A **container** is a running (or stopped) instance of an image, with a thin writable layer on top.
  Delete the container and that layer is gone.
- A **volume** is storage managed by Docker that outlives containers. A **bind mount** maps a host
  folder into the container. Put datasets, checkpoints, and databases in one of these.
- A **registry** (Docker Hub, GHCR, a cloud registry) stores images by `name:tag`.

```mermaid
flowchart LR
  DF[Dockerfile] -- docker build --> IMG[Image]
  REG[(Registry)] -- docker pull --> IMG
  IMG -- docker push --> REG
  IMG -- docker run --> C1[Container]
  IMG -- docker run --> C2[Container]
  V[(Volume)] -. mounted .-> C1
  H[Host folder] -. bind mount .-> C2
```

Containers share the host kernel. They are isolated processes, not virtual machines. The GPU is not
virtualized either: the host driver is exposed into the container by the NVIDIA Container Toolkit.

```text
image python-app:1  (read-only layers, cached, shared)
┌────────────────────────────────────────┐
│ COPY . .                 (changes often)│  ← rebuilt every code edit
│ RUN pip install -r ...   (slow)         │  ← cached while requirements.txt is unchanged
│ COPY requirements.txt .                 │
│ WORKDIR /app                            │
│ FROM python:3.12-slim    (base)         │
└────────────────────────────────────────┘
container = image layers + thin writable layer (lost on docker rm)

Rule: put what changes least at the bottom. A changed layer invalidates every layer above it.
```

### Install: pick one

On a Ubuntu server, install **Docker Engine** from Docker's official apt repository (not the
`docker.io` package from Ubuntu, which works but lags behind and conflicts with the official one).

On WSL there are two choices:

- **Docker Desktop** for Windows with WSL integration enabled for your distro. GUI, auto-updates,
  needs a license for larger companies.
- **Docker Engine inside WSL**, installed exactly as on a server. Needs systemd, which is on by
  default in Ubuntu 26.04 on WSL.

This handbook uses Engine inside WSL: what you learn transfers one-to-one to a cloud GPU box.
Do not run both at once; they fight over the `docker` command and socket.

```bash
# official apt repo (docs.docker.com/engine/install/ubuntu; 26.04 "resolute" is supported)
sudo apt update && sudo apt install ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
sudo tee /etc/apt/sources.list.d/docker.sources <<EOF
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF
sudo apt update
sudo apt install docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo docker run hello-world
```

## Commands

### Run and inspect

| Command | What it does |
|---|---|
| `docker run IMAGE` | Create and start a container: `docker run hello-world` |
| `docker run -it --rm IMAGE sh` | Interactive shell, delete on exit: `docker run -it --rm ubuntu bash` |
| `docker run -d --name N IMAGE` | Detached, named: `docker run -d --name web nginx` |
| `-p HOST:CONT` | Publish a port: `docker run -d -p 8080:80 nginx` |
| `-v SRC:DEST` | Volume or bind mount: `-v "$PWD/data":/data` or `-v hfcache:/root/.cache` |
| `-e K=V` / `--env-file F` | Environment variables: `-e HF_TOKEN` (passes host value) |
| `--gpus all` | Expose all GPUs (needs NVIDIA Container Toolkit): `--gpus '"device=0"'` for one |
| `--shm-size=8g` | Bigger `/dev/shm`; PyTorch DataLoader workers need it |
| `docker ps` / `docker ps -a` | Running containers / all including stopped |
| `docker logs -f N` | Follow a container's stdout/stderr: `docker logs -f --tail 100 web` |
| `docker exec -it N bash` | Shell into a running container |
| `docker stop N` / `docker start N` | Stop (SIGTERM, then SIGKILL after 10 s) / start again |
| `docker rm N` / `docker rm -f N` | Remove a stopped container / stop and remove |
| `docker inspect N` | Full JSON: mounts, IP, env: `docker inspect -f '{{.State.Status}}' web` |
| `docker stats` | Live CPU/memory per container |
| `docker cp SRC DEST` | Copy in or out: `docker cp web:/etc/nginx/nginx.conf .` |

### Images and build

| Command | What it does |
|---|---|
| `docker images` | List local images (`docker image ls`) |
| `docker pull NAME:TAG` | Download: `docker pull python:3.12-slim` |
| `docker build -t NAME:TAG .` | Build from `./Dockerfile`: `docker build -t myapp:0.1 .` |
| `docker build --no-cache ...` | Ignore the layer cache |
| `docker tag SRC DEST` | Add a name: `docker tag myapp:0.1 ghcr.io/me/myapp:0.1` |
| `docker login REGISTRY` | Authenticate (prompts; token stored in `~/.docker/config.json`) |
| `docker push NAME:TAG` | Upload to a registry |
| `docker history IMAGE` | Show layers and their sizes |
| `docker rmi IMAGE` | Delete an image |

### Compose (multi-container apps from `compose.yaml`)

| Command | What it does |
|---|---|
| `docker compose up -d` | Build if needed, create and start everything in the background |
| `docker compose up -d --build` | Force rebuild of images first |
| `docker compose ps` | Services in this project |
| `docker compose logs -f SVC` | Follow logs: `docker compose logs -f api` |
| `docker compose exec SVC sh` | Shell into a service |
| `docker compose down` | Stop and remove containers and networks (volumes kept) |
| `docker compose down -v` | Also delete named volumes (data gone) |

### Volumes and cleanup

| Command | What it does |
|---|---|
| `docker volume ls` / `create` / `rm` | Manage named volumes: `docker volume create hfcache` |
| `docker system df` | Disk used by images, containers, volumes, build cache |
| `docker container prune` | Remove all stopped containers |
| `docker image prune` | Remove dangling (untagged) images; `-a` removes all unused images |
| `docker builder prune` | Clear the build cache |
| `docker system prune` | Stopped containers, unused networks, dangling images, build cache |
| `docker system prune -a --volumes` | Everything unused, including volumes. Read the prompt. |

## Recipes

### Let your user run docker (and know what that means)

```bash
sudo usermod -aG docker "$USER"
newgrp docker            # or log out and back in
docker run --rm hello-world
```

Membership in `docker` is **root-equivalent**: `docker run -v /:/host` can edit any file on the host.
Only add users you would give `sudo`. Rootless mode exists if you need a real boundary.

### A small Dockerfile for a Python app

```bash
mkdir -p ~/projects/api && cd ~/projects/api
cat > Dockerfile <<'EOF'
FROM python:3.12-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8000
CMD ["python", "-m", "http.server", "8000"]
EOF
docker build -t api:0.1 .
```

Requirements before code, so editing code does not reinstall packages.

### Keep junk out of the build context

```bash
cat > .dockerignore <<'EOF'
.git
.venv
__pycache__/
*.pt
*.safetensors
data/
.env
EOF
```

Everything in the folder is sent to the builder; a 40 GB `data/` makes every build slow and may
bake secrets from `.env` into the image.

### Run with code mounted, port published, env from file

```bash
docker run -d --name api -p 8000:8000 -v "$PWD":/app --env-file .env api:0.1
docker logs -f api
curl -s localhost:8000 | head
```

The bind mount lets you edit code on the host without rebuilding.

### GPU containers

```bash
# once, per NVIDIA's install guide (docs.nvidia.com/datacenter/cloud-native/container-toolkit)
# add NVIDIA's apt repo, then:
sudo apt install nvidia-container-toolkit
sudo nvidia-ctk runtime configure --runtime=docker
sudo systemctl restart docker
# test
docker run --rm --gpus all ubuntu nvidia-smi
```

The host needs a working NVIDIA driver; the image needs CUDA user libraries (PyTorch images bring
them). WSL note: the Windows NVIDIA driver provides the GPU; never install a Linux driver inside WSL.

### Train in a container with cache and outputs on the host

```bash
docker run --rm -it --gpus all --shm-size=8g \
  -v hfcache:/root/.cache/huggingface \
  -v "$PWD":/work -w /work \
  -e HF_TOKEN \
  pytorch/pytorch:latest python train.py
```

The named volume keeps downloaded models between runs; checkpoints land in your project folder.

### compose.yaml for an app plus a database

```bash
cat > compose.yaml <<'EOF'
services:
  api:
    build: .
    ports: ["8000:8000"]
    env_file: .env
    depends_on: [db]
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: devonly
    volumes: [pgdata:/var/lib/postgresql/data]
volumes:
  pgdata:
EOF
docker compose up -d && docker compose ps
```

Services reach each other by name: the API connects to host `db`, port 5432.

### Find and reclaim disk

```bash
docker system df
docker image prune -a     # unused images; asks first
docker builder prune      # build cache is often the biggest item
```

Check `docker volume ls` before any prune with `--volumes`: that is where data lives.

## Gotchas

- `-p 8080:80` binds on all interfaces and Docker's iptables rules bypass `ufw`. Use
  `-p 127.0.0.1:8080:80` for anything not meant to be public.
- Files written by a container running as root show up root-owned in bind mounts. Use
  `--user "$(id -u):$(id -g)"` or fix ownership afterwards.
- `latest` is just a tag, not "newest". Pin tags (`python:3.12-slim`) for reproducible builds.
- Data written inside the container (not in a volume or bind mount) vanishes with `docker rm`,
  and `--rm` removes it at exit.
- `COPY . .` before `pip install` busts the cache on every code change. Copy requirements first.
- Secrets passed as `ARG` or copied in are stored in image layers. Use `--env-file` at run time.
- `docker compose` (plugin, with a space) is current; `docker-compose` (hyphen) is the old Python tool.
- PyTorch DataLoader crashing with "bus error" in a container: raise `--shm-size` or use `--ipc=host`.
- `--gpus all` failing with "could not select device driver": the toolkit is missing or Docker was
  not restarted after `nvidia-ctk runtime configure`.
- WSL note: with Engine in WSL, start it with `sudo systemctl start docker` if it is not running;
  bind mounts from `/mnt/c/...` are slow, keep projects under `~`.

## Drills

Sandbox: `mkdir -p ~/lab/docker && cd ~/lab/docker`. Needs Docker installed and your user in the
`docker` group (adding it needs `sudo`, see Recipes). Every name below starts with `lab`.

1. Run `hello-world`, then list all containers including stopped ones. Remove the one it left.
<details><summary>Answer</summary>

```bash
docker run hello-world
docker ps -a
docker rm $(docker ps -aq --filter ancestor=hello-world)
```
</details>

2. Open an interactive Ubuntu container that deletes itself on exit. Check its OS release and hostname.
<details><summary>Answer</summary>

```bash
docker run -it --rm ubuntu bash
cat /etc/os-release | head -2; hostname; exit
```
</details>

3. Start nginx detached as `lab-web` on host port 8080, bound to localhost only. Fetch the page.
<details><summary>Answer</summary>

```bash
docker run -d --name lab-web -p 127.0.0.1:8080:80 nginx
curl -s localhost:8080 | grep -i title
```
</details>

4. Follow `lab-web`'s logs while requesting the page twice from another shell. Then exec into it and
   list `/usr/share/nginx/html`.
<details><summary>Answer</summary>

```bash
docker logs -f lab-web          # other shell: curl -s localhost:8080 >/dev/null
docker exec -it lab-web ls /usr/share/nginx/html
```
</details>

5. Serve your own `index.html` from `~/lab/docker/site` with a read-only bind mount.
<details><summary>Answer</summary>

```bash
mkdir -p site && echo '<h1>lab</h1>' > site/index.html
docker rm -f lab-web
docker run -d --name lab-web -p 127.0.0.1:8080:80 -v "$PWD/site":/usr/share/nginx/html:ro nginx
curl -s localhost:8080
```
</details>

6. Show that a container's own files vanish on removal but a named volume `lab-vol` survives.
<details><summary>Answer</summary>

```bash
docker run --name lab-a -v lab-vol:/data alpine sh -c 'echo kept > /data/f; echo lost > /tmp/f'
docker rm lab-a
docker run --rm -v lab-vol:/data alpine cat /data/f
```
</details>

7. Write a Dockerfile in `~/lab/docker/app` for a Python script that prints `sys.version`, using
   `python:3.12-slim` and requirements-first ordering. Build as `lab-app:1` and run it.
<details><summary>Answer</summary>

```bash
mkdir -p app && cd app
echo 'requests' > requirements.txt
echo 'import sys; print(sys.version)' > main.py
printf 'FROM python:3.12-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY . .\nCMD ["python","main.py"]\n' > Dockerfile
docker build -t lab-app:1 . && docker run --rm lab-app:1
```
</details>

8. Edit `main.py` and rebuild. Confirm from the build output that the pip layer was cached.
<details><summary>Answer</summary>

```bash
echo 'print("v2")' >> main.py
docker build -t lab-app:2 .     # pip step shows CACHED
docker history lab-app:2 | head
```
</details>

9. Add a `.dockerignore` excluding a fake 200 MB `data/` folder and compare build context sizes.
<details><summary>Answer</summary>

```bash
mkdir -p data && head -c 200M /dev/zero > data/big.bin
docker build -t lab-app:3 . 2>&1 | grep -i 'transferring context'
echo 'data/' > .dockerignore
docker build -t lab-app:3 . 2>&1 | grep -i 'transferring context'
```
</details>

10. Write a `compose.yaml` in `~/lab/docker/stack` with `web` (nginx, localhost:8081) and `cache`
    (redis). Bring it up, check status, read `cache` logs, bring it down.
<details><summary>Answer</summary>

```bash
mkdir -p ~/lab/docker/stack && cd ~/lab/docker/stack
printf 'services:\n  web:\n    image: nginx\n    ports: ["127.0.0.1:8081:80"]\n  cache:\n    image: redis\n' > compose.yaml
docker compose up -d && docker compose ps
docker compose logs cache | tail -3
docker compose down
```
</details>

11. If you have an NVIDIA GPU and the toolkit: run `nvidia-smi` in a container, then only on GPU 0.
<details><summary>Answer</summary>

```bash
docker run --rm --gpus all ubuntu nvidia-smi
docker run --rm --gpus '"device=0"' ubuntu nvidia-smi -L
```
</details>

12. Clean up only what the lab created, then check disk usage.
<details><summary>Answer</summary>

```bash
docker rm -f lab-web 2>/dev/null
docker rmi lab-app:1 lab-app:2 lab-app:3
docker volume rm lab-vol
docker system df
```
</details>

## Next

→ [17 · Git](17-git.md)
