# 13 · GPU & CUDA

Read the GPU stack's versions, watch and query GPUs, pick devices, and clean up after OOM errors.

## Mental model

A PyTorch call on a GPU passes through a stack of layers. Each has its own version, and most
"CUDA doesn't work" problems are a mismatch between two of them.

```mermaid
flowchart TD
  HW[GPU hardware] --> DRV[NVIDIA driver: kernel module + libcuda]
  DRV --> RT[CUDA runtime libraries: cudart, cuBLAS]
  RT --> DNN[cuDNN, NCCL]
  DNN --> PT[PyTorch / JAX / vLLM]
  TK[CUDA toolkit: nvcc, headers] -.only to compile.-> RT
  PT --> YOU[your training script]
```

Three versions to keep apart:

- **Driver version.** Installed once per machine. It sets the *highest* CUDA version the
  machine can run. `nvidia-smi` prints it in the header, with "CUDA Version" next to it. That
  CUDA number is the maximum the driver supports, not something installed.
- **CUDA runtime version.** The libraries your program actually uses. PyTorch wheels from pip
  bundle their own runtime, cuBLAS, cuDNN and NCCL. `torch.version.cuda` shows it.
- **Toolkit version.** `nvcc` and headers, only needed to compile CUDA code (custom kernels,
  some `pip install` builds like flash-attn). `nvcc --version` shows it. Often not installed.

Rule of thumb: runtime version must be less than or equal to what the driver supports. A newer
driver runs older CUDA; an old driver cannot run a newer runtime.

```text
nvidia-smi header (real output varies by driver)

+-----------------------------------------------------------------------------------------+
| NVIDIA-SMI 580.xx           Driver Version: 580.xx         CUDA Version: 13.0           |
+-----------------------------------------+------------------------+----------------------+
| GPU  Name                 Persistence-M | Bus-Id          Disp.A | Volatile Uncorr. ECC |
| Fan  Temp   Perf          Pwr:Usage/Cap |           Memory-Usage | GPU-Util  Compute M. |
|   0  NVIDIA RTX ...               Off   |   00000000:01:00.0 Off |                  N/A |
|  0%   44C    P8          18W /  115W    |      0MiB /  8151MiB   |      0%      Default |
+-----------------------------------------+------------------------+----------------------+
        ▲ driver installed           ▲ max CUDA this driver can run      ▲ busy now?
```

Newer drivers, and WSL, may label these fields `KMD Version` and `CUDA UMD Version`. Same idea.

WSL note: the NVIDIA driver is installed on **Windows only**. WSL maps it in as `libcuda.so` and
`nvidia-smi` under `/usr/lib/wsl/lib`. Never install a Linux NVIDIA driver (`nvidia-driver-*`,
`cuda-drivers`, `nvidia-open`) inside WSL; it overwrites the mapped driver. If you need `nvcc`,
install only a toolkit package (`cuda-toolkit`, or `cuda-toolkit-X-Y` for an older version)
from NVIDIA's repo. NVIDIA's CUDA on WSL guide says the separate WSL-Ubuntu repo is deprecated
from CUDA 13.4 on; check docs.nvidia.com/cuda/wsl-user-guide before installing.

On a real Ubuntu server: `sudo ubuntu-drivers install` picks and installs the recommended
driver from Ubuntu's archive. Reboot, then `nvidia-smi`.

## Commands

### Driver and versions

| Command | What it does |
|---|---|
| `nvidia-smi` | Summary: driver, max CUDA, per-GPU memory, utilisation, processes |
| `nvidia-smi -L` | List GPUs with UUIDs |
| `nvidia-smi -q` | Full report; `-q -d MEMORY,TEMPERATURE` for sections |
| `nvcc --version` | Toolkit version (only if a toolkit is installed; `/usr/local/cuda/bin`) |
| `cat /proc/driver/nvidia/version` | Kernel module version (real server, not WSL) |
| `ubuntu-drivers devices` | Detected GPU and recommended driver: `sudo apt install ubuntu-drivers-common` |
| `sudo ubuntu-drivers install` | Install the recommended driver (real server only) |
| `sudo ubuntu-drivers install --gpgpu` | Server/compute driver variant, no desktop parts |

### Queries and watching

| Command | What it does |
|---|---|
| `nvidia-smi --help-query-gpu` | All field names for `--query-gpu` |
| `nvidia-smi --query-gpu=index,name,memory.used,memory.total --format=csv` | Pick fields, CSV out |
| `nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits` | Bare numbers for scripts |
| `nvidia-smi --query-compute-apps=pid,process_name,used_memory --format=csv` | Processes using GPU memory |
| `nvidia-smi -l 1` | Repeat the report every second; `-lms 500` for milliseconds |
| `nvidia-smi dmon` | One line per second per GPU: power, temp, SM %, mem % |
| `nvidia-smi dmon -c 10 -s pucm` | Ten samples, chosen metric groups |
| `nvidia-smi pmon` | Per-process SM and memory use |
| `nvidia-smi topo -m` | How GPUs connect: NVLink, PCIe switch, CPU affinity |
| `nvtop` | htop for GPUs: `sudo apt install nvtop` |

### Choosing and freeing GPUs

| Command | What it does |
|---|---|
| `CUDA_VISIBLE_DEVICES=1 python train.py` | The program sees only GPU 1, as `cuda:0` |
| `CUDA_VISIBLE_DEVICES=0,2 python train.py` | Two GPUs, renumbered 0 and 1 |
| `CUDA_VISIBLE_DEVICES= python train.py` | Hide all GPUs (force CPU) |
| `CUDA_DEVICE_ORDER=PCI_BUS_ID` | Make CUDA numbering match `nvidia-smi` |
| `torchrun --nproc_per_node=2 train.py` | One process per GPU for DDP training |
| `kill <pid>` / `kill -9 <pid>` | Stop a stray process holding GPU memory |
| `sudo fuser -v /dev/nvidia*` | Who has the GPU device files open (real server) |

### From Python (PyTorch)

| Command | What it does |
|---|---|
| `python -c 'import torch; print(torch.cuda.is_available())'` | Can PyTorch use a GPU |
| `torch.cuda.device_count()` | Visible GPUs |
| `torch.cuda.get_device_name(0)` | Name of GPU 0 |
| `torch.version.cuda` | CUDA runtime PyTorch was built with |
| `torch.backends.cudnn.version()` | cuDNN version |
| `torch.cuda.mem_get_info()` | Free and total bytes on the current GPU |
| `torch.cuda.memory_summary()` | Allocator report: allocated vs reserved |
| `torch.cuda.empty_cache()` | Return cached blocks to the driver (not your tensors) |

## Recipes

### Is the stack healthy

```bash
nvidia-smi --query-gpu=name,driver_version,memory.total --format=csv
python -c 'import torch; print(torch.__version__, torch.version.cuda,
torch.cuda.is_available(), torch.cuda.device_count())'
```

Driver sees the GPU, PyTorch sees it too. If the first works and the second prints False, the
problem is the Python environment (CPU-only wheel or wrong CUDA build), not the driver.

### Log GPU usage to CSV during a run

```bash
nvidia-smi --query-gpu=timestamp,index,utilization.gpu,memory.used,temperature.gpu,power.draw \
  --format=csv -l 5 > gpu-$(date +%F).csv &
python train.py
kill %1
```

One line per GPU every 5 seconds, ready for pandas.

### Run two experiments on two GPUs

```bash
CUDA_VISIBLE_DEVICES=0 nohup python train.py --lr 1e-4 > run0.log 2>&1 &
CUDA_VISIBLE_DEVICES=1 nohup python train.py --lr 3e-4 > run1.log 2>&1 &
nvidia-smi --query-compute-apps=pid,used_memory --format=csv
```

Each job sees one GPU as `cuda:0`. No code changes needed.

### Find and kill a process holding GPU memory

```bash
nvidia-smi --query-compute-apps=pid,process_name,used_memory --format=csv,noheader
ps -o pid,user,etime,cmd -p 12345     # confirm what it is
kill 12345                             # then kill -9 if it ignores SIGTERM
```

Usually a dead notebook kernel or a DataLoader worker left behind. Check before you kill.

### Debug a CUDA out-of-memory error

```bash
nvidia-smi                       # anything else using the card?
python - <<'EOF'
import torch
free, total = torch.cuda.mem_get_info()
print(f"free {free/2**30:.1f} GiB of {total/2**30:.1f} GiB")
EOF
PYTORCH_CUDA_ALLOC_CONF=expandable_segments:True python train.py --batch-size 8
```

Check for other users first, then shrink the batch, use mixed precision or gradient
accumulation. The allocator setting reduces fragmentation (newer PyTorch also reads
`PYTORCH_ALLOC_CONF`).

### Check GPU interconnect before multi-GPU training

```bash
nvidia-smi topo -m
nvidia-smi -L
```

`NV#` between two GPUs means NVLink; `PHB`/`SYS` means traffic crosses the CPU. Pair jobs
on GPUs with the fastest link. Not supported in WSL.

### Install a driver on a real Ubuntu server

```bash
sudo apt install ubuntu-drivers-common
ubuntu-drivers devices
sudo ubuntu-drivers install --gpgpu
sudo reboot
nvidia-smi
```

Ubuntu's own packaged driver, signed for Secure Boot. Never do this inside WSL.

## Gotchas

- "CUDA Version" in `nvidia-smi` is the driver's maximum, not an installed toolkit. Seeing
  13.0 there and 12.8 in `torch.version.cuda` is normal and fine.
- You do not need the CUDA toolkit to run PyTorch from pip. You need it only to compile.
- `nvcc` missing after installing the toolkit: add `/usr/local/cuda/bin` to `PATH`.
- `torch.cuda.is_available()` False with a working `nvidia-smi` usually means a CPU-only wheel.
  Reinstall from the index URL shown at pytorch.org for your CUDA version.
- `CUDA_VISIBLE_DEVICES` must be set before CUDA is initialised. Setting it in Python after
  `import torch` and the first CUDA call has no effect.
- CUDA numbers GPUs fastest-first by default, `nvidia-smi` by PCI bus. Set
  `CUDA_DEVICE_ORDER=PCI_BUS_ID` on mixed-GPU machines so the numbers agree.
- `nvidia-smi` memory includes PyTorch's cache. `torch.cuda.memory_allocated()` is what your
  tensors use; `memory_reserved()` is what the allocator holds.
- Killing the parent of a DataLoader can leave worker processes holding GPU memory. Check
  `nvidia-smi` and `pgrep -af python` after a crash.
- `nvidia-smi -l 1` in a tight loop on many GPUs adds load. Use `-l 5` or `dmon` for logging.
- WSL note: `topo -m`, per-process listings (`--query-compute-apps`, `pmon`) and settings such as
  persistence or ECC mode may be unsupported or empty. `/dev/nvidia*` does not exist; WSL uses
  `/dev/dxg`. Use Windows Task Manager to see which process holds GPU memory.
- WSL note: `nvidia-smi` may not be on root's `PATH`. Call `/usr/lib/wsl/lib/nvidia-smi`.

## Drills

Work in `~/lab/gpu`. Drills 1-4 run without a GPU. Drills 5-13 need an NVIDIA GPU and driver
(WSL with a Windows driver counts); 10-12 also need PyTorch. Only drill 13 needs sudo.

```bash
mkdir -p ~/lab/gpu && cd ~/lab/gpu
```

1. Find out whether `nvidia-smi` and `nvcc` exist on this machine and where they are.

<details><summary>Answer</summary>

```bash
type nvidia-smi nvcc
ls /usr/lib/wsl/lib 2>/dev/null | head      # WSL only
ls -d /usr/local/cuda* 2>/dev/null
```
</details>

2. Without a GPU: write a script `show.py` that prints `CUDA_VISIBLE_DEVICES`. Run it with
   `0`, with `1,3`, with an empty value, and unset.

<details><summary>Answer</summary>

```bash
printf 'import os\nprint(repr(os.environ.get("CUDA_VISIBLE_DEVICES")))\n' > show.py
CUDA_VISIBLE_DEVICES=0 python3 show.py
CUDA_VISIBLE_DEVICES=1,3 python3 show.py
CUDA_VISIBLE_DEVICES= python3 show.py
python3 show.py
```
</details>

3. Without a GPU: given this fake CSV, print GPUs whose memory use is above 50 percent.

```bash
printf '0, 7000, 8151\n1, 200, 8151\n2, 6100, 8151\n' > fake.csv
```

<details><summary>Answer</summary>

```bash
awk -F', *' '$2/$3 > 0.5 {printf "GPU %s %.0f%%\n", $1, 100*$2/$3}' fake.csv
```
</details>

4. Without a GPU: write `gpucheck.sh` that prints "no NVIDIA driver" and exits 1 if
   `nvidia-smi` is missing or fails, else prints the GPU count.

<details><summary>Answer</summary>

```bash
cat > gpucheck.sh <<'EOF'
#!/usr/bin/env bash
if ! command -v nvidia-smi >/dev/null || ! nvidia-smi -L >/dev/null 2>&1; then
  echo "no NVIDIA driver"; exit 1
fi
echo "GPUs: $(nvidia-smi -L | wc -l)"
EOF
chmod +x gpucheck.sh && ./gpucheck.sh
```
</details>

5. (GPU) Read the header of `nvidia-smi`. Write down the driver version and the max CUDA.

<details><summary>Answer</summary>

```bash
nvidia-smi | head -4
nvidia-smi --query-gpu=driver_version --format=csv,noheader
```
</details>

6. (GPU) Print name, total memory and temperature as CSV without header or units.

<details><summary>Answer</summary>

```bash
nvidia-smi --query-gpu=name,memory.total,temperature.gpu --format=csv,noheader,nounits
```
</details>

7. (GPU) Find three more field names in the query help and use them.

<details><summary>Answer</summary>

```bash
nvidia-smi --help-query-gpu | grep -E '^"' | head -40
nvidia-smi --query-gpu=power.draw,clocks.sm,pstate --format=csv
```
</details>

8. (GPU) Take 5 samples with `dmon`, then 5 with `pmon`. What does each line mean?

<details><summary>Answer</summary>

```bash
nvidia-smi dmon -c 5      # per GPU: power, temps, sm%, mem%, clocks
nvidia-smi pmon -c 5      # per process: pid, sm%, mem% (may be empty on WSL)
```
</details>

9. (GPU) Log utilisation and memory every 2 seconds to `gpu.csv` for 20 seconds.

<details><summary>Answer</summary>

```bash
timeout 20 nvidia-smi --query-gpu=timestamp,utilization.gpu,memory.used \
  --format=csv -l 2 > gpu.csv
wc -l gpu.csv; head -3 gpu.csv
```
</details>

10. (GPU + PyTorch) Print availability, device name, PyTorch's CUDA version and free memory.
    Needs torch in a venv (file 14).

<details><summary>Answer</summary>

```bash
python - <<'EOF'
import torch
print(torch.cuda.is_available(), torch.version.cuda)
if torch.cuda.is_available():
    print(torch.cuda.get_device_name(0))
    f, t = torch.cuda.mem_get_info()
    print(f"{f/2**30:.1f} / {t/2**30:.1f} GiB free")
EOF
```
</details>

11. (GPU + PyTorch) Allocate a 2 GiB tensor, compare `nvidia-smi` before and after, then free it
    and empty the cache.

<details><summary>Answer</summary>

```bash
python - <<'EOF'
import torch, subprocess
q = ["nvidia-smi", "--query-gpu=memory.used", "--format=csv,noheader"]
print("before", subprocess.run(q, capture_output=True, text=True).stdout.strip())
x = torch.empty(2 * 2**30, dtype=torch.uint8, device="cuda")
print("after alloc", subprocess.run(q, capture_output=True, text=True).stdout.strip())
del x; torch.cuda.empty_cache()
print("after free", subprocess.run(q, capture_output=True, text=True).stdout.strip())
EOF
```
</details>

12. (GPU + PyTorch) Hide all GPUs with `CUDA_VISIBLE_DEVICES` and confirm PyTorch sees none.

<details><summary>Answer</summary>

```bash
CUDA_VISIBLE_DEVICES= python -c 'import torch; print(torch.cuda.device_count())'   # 0
```
</details>

13. (GPU, real server, sudo) List recommended drivers and show the GPU topology.

<details><summary>Answer</summary>

```bash
sudo apt install ubuntu-drivers-common nvtop
ubuntu-drivers devices
nvidia-smi topo -m
nvtop
```
</details>

## Next

→ [14 · Python environments](14-python-envs.md)
