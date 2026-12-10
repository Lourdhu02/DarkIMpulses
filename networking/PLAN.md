# Networking · From packets to production

Goal: explain any networking interview question from first principles, see it happen on the
wire, build the protocols in Python, and run real model servers on the network with confidence.

Pace: 1 hour a day. Horizon: about 5 months. Lab: Ubuntu 26.04 in WSL.
Command reference: [bash/06 · Networking](../bash/06-networking.md).

## The three rules

1. **See it on the wire.** Every concept gets a capture: run it, record it with `tcpdump`, open it in Wireshark.
2. **Build it in Python.** If you can write it with raw sockets, you understand it.
3. **Explain it out loud.** Each topic ends with a 2-minute answer you can draw on a whiteboard.

```mermaid
flowchart LR
  A[Read the idea] --> B[Capture it]
  B --> C[Build it in Python]
  C --> D[Explain and draw it]
  D --> E[Re-explain on a schedule]
```

## The map

Top-down, like the textbook: start from what you use, then dig down to the wire.

```text
 you type a URL
      │
 ┌────▼─────────────┐  HTTP/1.1 · HTTP/2 · HTTP/3 · DNS · WebSocket · gRPC     Phase 2
 │  Application     │
 ├──────────────────┤  TLS 1.3 · certificates · chain of trust                  Phase 3
 │  Security        │
 ├──────────────────┤  TCP · UDP · QUIC · ports · sockets · congestion          Phase 4
 │  Transport       │
 ├──────────────────┤  IPv4 · IPv6 · subnets · routing · NAT · ICMP             Phase 5
 │  Network         │
 ├──────────────────┤  Ethernet · MAC · ARP · switches · VLAN                   Phase 6
 │  Link            │
 └────┬─────────────┘
      ▼  bits on a wire or radio
```

Phase 7 puts it all together on a real model server. Phase 8 is interview mode.

## Folder layout

```text
networking/
  PLAN.md
  questions.md          the interview question bank, with your review dates
  labs/
    01-capture/          lab notes + small .pcap files
    05-netns/
  build/
    http_server.py
    dns_query.py
  notes/
    <topic>.md           in your own words, with your own diagrams
```

Captures (`*.pcap`, `*.pcapng`) and private keys (`*.key`, `*.pem`) are in `.gitignore`. They stay on your disk and never reach GitHub.

## The daily hour

| Minutes | Block |
|---|---|
| 0–10 | Explain one old question out loud from `questions.md`, no notes. Mark it pass or fail |
| 10–25 | Read: one section of the source for this phase |
| 25–55 | Lab or build |
| 55–60 | One paragraph and one diagram in `notes/`. Add new interview questions to `questions.md` |

Old questions come back after 1, 3, 7, 14, 30 and 60 days, the same schedule as DSA.

## Phase 0 · Setup (3 days)

- In WSL: `sudo apt install tcpdump bind9-dnsutils traceroute mtr-tiny netcat-openbsd iproute2 openssl nginx`
- On Windows: install Wireshark. Open WSL captures straight from `\\wsl$\Ubuntu\home\<you>\...`
- First capture: `sudo tcpdump -i any -w first.pcap port 80`, run `curl http://example.com` in another
  tab, stop the capture, and open the file in Wireshark. Find the DNS query, the TCP handshake and the HTTP request.

Done when: you can capture any command's traffic and find its packets in Wireshark.

## Phase 1 · The big picture (1 week)

- Layers and encapsulation: headers wrapped inside headers
- Addresses at each layer: MAC, IP, port, hostname
- Latency: propagation, transmission, queuing, processing. Throughput vs latency. Round-trip time (RTT)
- **The journey of a URL**, end to end: browser cache, DNS, TCP, TLS, HTTP, server, response, render

**Lab:** capture `curl -v https://example.com` and label every packet: DNS, SYN, SYN-ACK, ACK, TLS, HTTP.
**Explain:** "What happens when you type a URL and press Enter?" in 3 minutes, with a drawing.

## Phase 2 · Application layer (3 weeks)

- HTTP/1.1: methods, status codes, headers, keep-alive, idempotency, caching (`Cache-Control`, `ETag`)
- Cookies, sessions, CORS, REST vs RPC
- HTTP/2: binary framing, multiplexing, head-of-line blocking at the HTTP layer
- HTTP/3 and QUIC: why they moved to UDP, 0-RTT, connection migration
- DNS: records (A, AAAA, CNAME, MX, TXT, NS), recursive vs authoritative, TTL, caching, `dig +trace`
- Streaming: WebSocket, Server-Sent Events (how LLM token streaming reaches a browser)

**Labs:** speak HTTP by hand with `nc example.com 80`. Follow a DNS lookup from the root with `dig +trace`.
**Build:**
1. `http_server.py`: an HTTP/1.1 server on raw sockets. It serves files, returns 404, and supports keep-alive.
2. `dns_query.py`: build a DNS query packet by hand with `struct`, send it over UDP, and parse the answer.

## Phase 3 · TLS and security (1.5 weeks)

- Symmetric vs asymmetric crypto, and why both are used
- Certificates, the chain of trust, certificate authorities (CAs), SAN, expiry
- The TLS 1.3 handshake: 1 RTT, and resumption with 0-RTT
- mTLS, HSTS, and Let's Encrypt with ACME at the concept level

**Labs:** `openssl s_client -connect example.com:443 -showcerts`. Make a self-signed certificate and serve it with nginx.
Capture a TLS 1.3 handshake and find the ClientHello and the SNI.
**Explain:** "How does HTTPS keep data secret, and how does the browser know the server is real?"

## Phase 4 · Transport layer (3 weeks)

- UDP vs TCP: when each fits
- Ports and sockets: `bind`, `listen`, `accept`, `connect`; the backlog
- TCP: the 3-way handshake, the 4-way close, the state machine (`ss -tan`), TIME_WAIT
- Reliability: sequence numbers, ACKs, retransmission, flow control (the window)
- Congestion control: slow start, CUBIC vs BBR (`sysctl net.ipv4.tcp_congestion_control`)
- Nagle's algorithm and `TCP_NODELAY`, keep-alive, half-open connections

**Labs:** watch the TCP states change with `ss -tan` while a server runs. Add delay and loss with
`tc qdisc add dev lo root netem delay 100ms loss 5%` and watch the retransmissions in Wireshark.
(In WSL, netem needs the `sch_netem` kernel module. Check it with `sudo modprobe sch_netem`.)
**Build:**
1. `chat_server.py`: a multi-client TCP chat, first with threads, then with `selectors`, then with `asyncio`.
2. `udp_reliable.py`: reliable delivery over UDP with sequence numbers, ACKs and timeouts.
3. `port_scanner.py`: scan only `127.0.0.1` and your own namespaces.

## Phase 5 · Network layer (3 weeks)

- IPv4 header, TTL, fragmentation, MTU
- **Subnetting and CIDR**: network address, broadcast, usable hosts, splitting a /24. Drill it until it's instant
- Routing tables, the default gateway, longest-prefix match
- NAT and port forwarding (and why your WSL and home router both use it)
- ICMP, ping, traceroute and how TTL makes it work
- IPv6: addressing, SLAAC, why NAT isn't needed

**Labs:** in network namespaces (all need sudo):
1. Two namespaces joined by a veth pair: ping between them and capture it.
2. Three namespaces on a bridge.
3. A router namespace between two subnets, with `ip route` and IP forwarding.
4. NAT out to the internet with `nftables` masquerade.

**Build:** `subnet.py`, a CIDR calculator written without the `ipaddress` module, then checked
against it. Then `traceroute.py` with raw sockets (needs sudo).

## Phase 6 · Link layer (1 week)

- Ethernet frames, MAC addresses, switches and how they learn addresses
- ARP: `ip neigh`, then capture an ARP request and reply
- VLANs and Wi-Fi at the concept level; collisions vs a modern switched network

**Lab:** watch `bridge fdb show` fill up while namespaces ping each other.

## Phase 7 · Production: serving models (3 weeks)

- Reverse proxies and load balancers: L4 vs L7, round robin, least connections, health checks
- nginx: `proxy_pass`, TLS termination, timeouts, `client_max_body_size`, buffering off for streaming
- Docker networking: bridge, host, port publishing, container DNS
- SSH tunnels to a remote Jupyter or TensorBoard (`ssh -L`), firewalls (`ufw`), opening only what you need
- CDNs and caching, rate limiting, retries with backoff
- gRPC at the concept level, and why model servers use it

**Capstone:** a FastAPI model endpoint behind nginx with TLS and streamed responses, running in
Docker. Load-test it with `wrk` or `hey`, then capture and explain one full request.

## Phase 8 · Interview mode (ongoing)

`questions.md` grows through every phase. The core set to master:

- What happens when you type a URL? (go deep on any layer on request)
- TCP vs UDP, and why HTTP/3 uses UDP
- The 3-way handshake and the 4-way close, and why TIME_WAIT exists
- How DNS resolution works, and what TTL does
- How HTTPS works, and what a certificate proves
- HTTP methods, status codes, idempotency; PUT vs PATCH; 301 vs 302 vs 307
- Cookies vs tokens, CORS, what a preflight is
- L4 vs L7 load balancing; sticky sessions
- Subnet math: how many hosts in a /26? Is 10.0.5.7 in 10.0.4.0/23?
- NAT, and why IPv6 doesn't need it
- Latency vs bandwidth, and how to make a page load faster

Once a week: 3 random questions, answered out loud and on paper, with a timer.

## Sources

| Source | Use for |
|---|---|
| Kurose & Ross, *Computer Networking: A Top-Down Approach* (9th ed.) | Main text, phases 1–6 |
| Kurose & Ross Wireshark labs (free, gaia.cs.umass.edu/kurose_ross/wireshark.php) | Labs for HTTP, DNS, TCP, UDP, IP |
| *Beej's Guide to Network Programming* (free, beej.us/guide/bgnet) | Sockets for the build tasks |
| *High Performance Browser Networking*, Ilya Grigorik (free, hpbn.co) | TCP, TLS, HTTP/2 and latency, phases 2–4 |
| RFC 9293 (TCP), RFC 8446 (TLS 1.3), RFC 9000 (QUIC), RFC 9114 (HTTP/3), RFC 1035 (DNS) | Final authority when sources disagree |

## Progress

- [ ] Phase 0: tools + first capture
- [ ] Phase 1: the URL journey, labelled capture
- [ ] Phase 2: `http_server.py`, `dns_query.py`
- [ ] Phase 3: self-signed TLS on nginx, handshake capture
- [ ] Phase 4: chat server (3 versions), `udp_reliable.py`
- [ ] Phase 5: 4 namespace labs, `subnet.py`, `traceroute.py`
- [ ] Phase 6: ARP and the bridge FDB
- [ ] Phase 7: model server capstone
- [ ] Phase 8: 30 questions passed at the +14 day review
