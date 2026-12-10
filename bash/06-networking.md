# 06 · Networking

Find out what address a machine has, what is listening, whether a host is reachable, and talk
HTTP to it from the terminal.

## Mental model

Every network request walks down the same stack. When `curl https://huggingface.co` hangs, the
question is always: which layer failed?

```mermaid
flowchart LR
  A["curl https://host/path"] --> B["DNS: name to IP"]
  B --> C["TCP: connect to IP:443"]
  C --> D["TLS: certificate and encryption"]
  D --> E["HTTP: request and response"]
  B -. fails .-> F[could not resolve host]
  C -. fails .-> G[connection refused or timed out]
  D -. fails .-> H[certificate problem]
  E -. fails .-> I[4xx or 5xx status]
```

- An **IP address** names a machine (an interface, really). A port names a program on it.
  A connection is the pair `IP:port` on each side.
- `127.0.0.1` (`localhost`, `::1` in IPv6) is the loopback: only programs on the same machine can
  reach it. A server bound to `127.0.0.1:8000` is private to the box.
- `0.0.0.0` in a listen address means "every interface". A server bound to `0.0.0.0:8000` is
  reachable from the network, if no firewall stops it. Jupyter and dev servers default to
  `127.0.0.1` for this reason.
- Ports below 1024 need root to bind. Common ones: 22 ssh, 53 dns, 80 http, 443 https,
  5432 postgres, 6006 tensorboard, 8888 jupyter.
- Refused means the host answered but nothing listens on that port. Timed out usually means a
  firewall dropped the packets, or the host is down.

```text
  your machine                                        remote server
 +-----------------------------+                     +---------------------------+
 | curl  172.19.196.67:51734  -+---- TCP ----------->+- 203.0.113.10:443  nginx   |
 |                             |                     |  127.0.0.1:8000   uvicorn  |
 | lo    127.0.0.1             |                     |  (not reachable from you)  |
 | eth0  172.19.196.67/20      |                     |  0.0.0.0:22       sshd     |
 +-----------------------------+                     +---------------------------+
   source port is random                              listen address decides who can reach it
```

## Commands

### Addresses, links and routes (iproute2)

`ip` replaces the legacy `ifconfig` and `route` (package `net-tools`, not installed by default).

| Command | What it does |
|---|---|
| `ip addr` / `ip a` | All interfaces and their addresses |
| `ip -br a` | Brief one-line-per-interface view |
| `ip -4 addr show eth0` | IPv4 addresses on one interface |
| `ip link` | Interfaces, state (UP/DOWN), MAC, MTU |
| `ip -s link show eth0` | Packet and error counters |
| `ip route` | Routing table; `default via` is the gateway |
| `ip route get 1.1.1.1` | Which interface and source IP a packet would use |
| `ip neigh` | ARP / neighbour table (who is on the local network) |
| `hostname -I` | All addresses of this host, space separated |
| `hostname` | Host name |

### Who is listening

`ss` replaces the legacy `netstat`.

| Command | What it does |
|---|---|
| `ss -tulpn` | TCP + UDP, listening, with process, numeric ports |
| `sudo ss -tulpn` | Same, but shows processes of all users |
| `ss -tn` | Established TCP connections |
| `ss -tlnp 'sport = :8000'` | Filter by local port |
| `ss -s` | Summary counts |

Flags: `-t` tcp, `-u` udp, `-l` listening, `-p` process, `-n` numeric (no name lookups).

### Reachability and path

| Command | What it does |
|---|---|
| `ping -c 4 1.1.1.1` | Four ICMP echo requests; shows loss and latency |
| `ping -c 2 -W 1 host` | Wait at most 1 s per reply |
| `tracepath host` | Hops to a host, no root needed (`sudo apt install iputils-tracepath`) |
| `traceroute host` | Classic hop listing (`sudo apt install traceroute`) |
| `mtr -rwc 10 host` | Live ping per hop, report mode (`sudo apt install mtr-tiny`) |

Many cloud hosts block ICMP. A failed `ping` does not prove a host is down; test the real port.

### DNS

`dig` and `nslookup` come from `bind9-dnsutils`: `sudo apt install bind9-dnsutils`.

| Command | What it does |
|---|---|
| `getent hosts github.com` | Resolve the way programs do (honours `/etc/hosts`) |
| `dig github.com` | Full DNS answer, A records |
| `dig +short github.com AAAA` | Just the IPv6 addresses |
| `dig @1.1.1.1 github.com` | Ask a specific DNS server |
| `dig -x 8.8.8.8` | Reverse lookup |
| `nslookup github.com` | Older, simpler lookup |
| `resolvectl status` | Which DNS servers systemd-resolved uses |
| `resolvectl query github.com` | Resolve through systemd-resolved |
| `cat /etc/resolv.conf` | The resolver file programs read |
| `cat /etc/hosts` | Static name overrides, checked before DNS |

### HTTP clients

| Command | What it does |
|---|---|
| `curl URL` | GET, body to stdout |
| `curl -I URL` | HEAD request: headers only |
| `curl -i URL` | Headers and body |
| `curl -L URL` | Follow redirects |
| `curl -o out.bin URL` / `-O` | Save to a name / to the remote file name |
| `curl -fsS URL` | Fail on HTTP errors, quiet, but still show errors |
| `curl -X DELETE URL` | Set the method |
| `curl -H "Authorization: Bearer $T" URL` | Add a header |
| `curl -d 'a=1&b=2' URL` | POST form data |
| `curl --json '{"a":1}' URL` | POST JSON, sets both content headers |
| `curl -v URL` | Show the DNS, TCP, TLS and HTTP conversation |
| `curl -w '%{http_code}\n' -o /dev/null -s URL` | Print only the status code |
| `curl -C - -O URL` | Resume a download |
| `wget URL` | Download to a file |
| `wget -c URL` | Continue a partial download |
| `wget -q --show-progress -O f URL` | Quiet with a progress bar, to a chosen name |
| `wget -i urls.txt` | Download every URL in a file |

### Raw sockets and quick servers

Ubuntu ships the OpenBSD `nc`.

| Command | What it does |
|---|---|
| `nc -zv host 5432` | Is the TCP port open? |
| `nc -zv -w 3 host 20-25` | Scan a small range, 3 s timeout |
| `nc -l 9000` | Listen on port 9000, print what arrives |
| `nc localhost 9000` | Connect and type into the socket |
| `python3 -m http.server 8000` | Serve the current folder on all interfaces |
| `python3 -m http.server 8000 --bind 127.0.0.1 --directory out` | Local only, another folder |

## Recipes

### Is my model server actually listening, and where

```bash
ss -tlnp | grep -E ':8000|:8888'
# 127.0.0.1:8000  -> only this machine; 0.0.0.0:8000 or *:8000 -> every interface
```

If it shows `127.0.0.1`, remote clients cannot reach it; use an SSH tunnel (file 09) or bind wider.

### Test a database port before blaming the code

```bash
nc -zv -w 3 db.internal 5432 && echo reachable
```

Refused: service down or wrong port. Timeout: firewall or security group.

### Call a JSON API

```bash
curl -fsS --json '{"prompt": "hello", "max_tokens": 16}' \
  -H "Authorization: Bearer $API_KEY" \
  http://127.0.0.1:8000/v1/completions | python3 -m json.tool
```

`--json` sets the method to POST and both `Content-Type` and `Accept` to JSON.
The long form is `-X POST -H 'Content-Type: application/json' -d '...'`.

### See where the time goes

```bash
curl -s -o /dev/null -w 'dns %{time_namelookup}  tcp %{time_connect}  tls %{time_appconnect}  first-byte %{time_starttransfer}  total %{time_total}\n' https://huggingface.co
```

Each value is seconds since start. A large jump between two shows which layer is slow.

### Download a large checkpoint and resume it

```bash
wget -c -q --show-progress -O model.safetensors "$URL"
# connection drops? run the same line again; -c continues from the partial file
```

### Health check in a script

```bash
code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://127.0.0.1:8000/health)
[[ $code == 200 ]] || echo "unhealthy: $code"
```

### Share a folder of results for a minute

```bash
cd ~/runs/eval-42 && python3 -m http.server 8000 --bind 127.0.0.1
```

Bind to `127.0.0.1` and reach it through an SSH tunnel; never serve a home folder on `0.0.0.0`.

### Override a name for testing

```bash
echo '127.0.0.1  api.local' | sudo tee -a /etc/hosts
getent hosts api.local
```

`/etc/hosts` wins over DNS for most programs; remove the line when done.

### Find the gateway and the interface used for the internet

```bash
ip route get 1.1.1.1
# 1.1.1.1 via 172.19.192.1 dev eth0 src 172.19.196.67
```

## Gotchas

- `ifconfig` and `netstat` are not installed by default. Learn `ip` and `ss`; the old output
  in blog posts maps across directly.
- `ss -p` shows only your own processes without `sudo`. An empty process column is not an error.
- A server on `127.0.0.1` is invisible from other machines. "It works with curl on the box but not
  from my laptop" is almost always the bind address or a firewall.
- `ping` failing proves little; ICMP is often blocked. Test the port with `nc -zv` or `curl`.
- `dig` asks DNS directly and ignores `/etc/hosts`. Use `getent hosts` to see what programs see.
- `curl` exits 0 on a 404 or 500. Add `-f` (or `--fail-with-body`) in scripts.
- `-H 'Authorization: Bearer $T'` in single quotes sends the literal text `$T`.
- `curl -I` sends HEAD. Some APIs answer HEAD differently from GET; use `-i` to see both.
- `wget -c` on a file that changed on the server produces a corrupt mix. Check a checksum.
- WSL note: by default WSL2 uses NAT. The distro has its own `172.x` address; Windows can still
  reach servers in WSL at `localhost` because of localhost forwarding. Other LAN machines cannot,
  without extra port forwarding. With `networkingMode=mirrored` under `[wsl2]` in
  `%UserProfile%\.wslconfig` (Windows 11 22H2+), WSL shares the Windows interfaces and `localhost`
  works both ways. From WSL in NAT mode, Windows services are at the default gateway address.
- WSL note: `/etc/resolv.conf` is generated by WSL (nameserver `10.255.255.254` with DNS
  tunnelling), so `resolvectl` may report little. On a real server it is the main DNS tool.

## Drills

Work in `~/lab/net`. Drills 1–8 need no sudo and no internet except where noted.

1. Show your interfaces in brief form and print only the IPv4 address of `eth0`.

<details><summary>Answer</summary>

```bash
mkdir -p ~/lab/net && cd ~/lab/net
ip -br a
ip -4 -br addr show eth0 | awk '{print $3}'
```
</details>

2. Find the default gateway and the source IP used to reach `8.8.8.8`.

<details><summary>Answer</summary>

```bash
ip route | grep default
ip route get 8.8.8.8
```
</details>

3. List every listening TCP and UDP socket with numeric ports. Count the TCP ones.

<details><summary>Answer</summary>

```bash
ss -tulpn
ss -tln | tail -n +2 | wc -l
```
</details>

4. Serve `~/lab/net` on `127.0.0.1:8000` in the background, confirm it with `ss`, fetch the
   listing with `curl`, then stop the server.

<details><summary>Answer</summary>

```bash
cd ~/lab/net && echo hello > hi.txt
python3 -m http.server 8000 --bind 127.0.0.1 &
sleep 1
ss -tlnp 'sport = :8000'
curl -s http://127.0.0.1:8000/hi.txt
kill %1
```
</details>

5. With the server from drill 4 running again, print only the status code for `/hi.txt` and for
   `/missing`. Then show that `curl` exits 0 on the 404 but `curl -f` does not.

<details><summary>Answer</summary>

```bash
python3 -m http.server 8000 --bind 127.0.0.1 & sleep 1
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8000/hi.txt
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8000/missing
curl -s -o /dev/null http://127.0.0.1:8000/missing; echo "exit $?"
curl -sf -o /dev/null http://127.0.0.1:8000/missing; echo "exit $?"
kill %1
```
</details>

6. Use `nc` to see the raw HTTP request that `curl --json` sends. Listen in one terminal,
   send from another.

<details><summary>Answer</summary>

```bash
# terminal 1
nc -l 9000
# terminal 2
curl --max-time 2 --json '{"x": 1}' http://127.0.0.1:9000/predict
# terminal 1 shows: POST /predict, Content-Type and Accept headers, then the body
```
</details>

7. Check whether ports 8000 and 9999 are open on localhost with `nc`, while a server runs on 8000.

<details><summary>Answer</summary>

```bash
python3 -m http.server 8000 --bind 127.0.0.1 & sleep 1
nc -zv 127.0.0.1 8000
nc -zv -w 2 127.0.0.1 9999   # refused
kill %1
```
</details>

8. Resolve `github.com` with `getent`, and compare with what `/etc/resolv.conf` says your
   resolver is. Needs internet.

<details><summary>Answer</summary>

```bash
getent hosts github.com
grep nameserver /etc/resolv.conf
```
</details>

9. Time a request to `https://www.google.com` and print DNS, connect, TLS and total times.
   Needs internet.

<details><summary>Answer</summary>

```bash
curl -s -o /dev/null \
  -w 'dns %{time_namelookup}\ntcp %{time_connect}\ntls %{time_appconnect}\ntotal %{time_total}\n' \
  https://www.google.com
```
</details>

10. Follow redirects for `http://github.com` and show only the response header lines that start
    with `HTTP` or `location`. Needs internet.

<details><summary>Answer</summary>

```bash
curl -sIL http://github.com | grep -iE '^(HTTP|location)'
```
</details>

11. Download a file with `wget`, interrupt it with Ctrl-C halfway, then resume it. Needs internet.

<details><summary>Answer</summary>

```bash
cd ~/lab/net
URL='paste a large file link here, e.g. an ISO from releases.ubuntu.com'
wget -O big.part "$URL"
# press Ctrl-C partway, then:
wget -c -O big.part "$URL"
ls -lh big.part && rm -f big.part
```
</details>

12. Install DNS tools (needs sudo), then compare `dig +short` against two resolvers and trace
    the path to `1.1.1.1`.

<details><summary>Answer</summary>

```bash
sudo apt install bind9-dnsutils iputils-tracepath
dig +short huggingface.co
dig +short @1.1.1.1 huggingface.co
tracepath -n 1.1.1.1
```
</details>

## Next

→ [07 · Packages](07-packages.md)
