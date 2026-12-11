# 04 · TCP states, loss and congestion

You'll watch TCP connections move through their states, find TIME_WAIT, then add delay and loss to loopback and watch TCP recover.

## Before you start

- Lab 00 done. Uses `python3`, `ss`, `tc` (iproute2), `curl`, `nc`, `tcpdump`.
- sudo: yes, for `tc`, `modprobe` and `tcpdump`.
- Time: about 75 minutes.
- Three terminal tabs: tab 1 runs the server, tab 2 runs clients, tab 3 watches `ss`.
- netem: on the stock WSL2 kernel (6.18) `sch_netem` ships as a loadable module. Step 7 checks
  yours and sends you down branch A (netem works) or branch B (no netem).

## Steps

1. Tab 1: start a small HTTP server on loopback, with a 5 MB file to download later.

   ```bash
   mkdir -p ~/netlab/04/www && cd ~/netlab/04
   head -c 5M /dev/urandom > www/big.bin
   python3 -m http.server 8000 --bind 127.0.0.1 --directory www
   ```

   Look for: `Serving HTTP on 127.0.0.1 port 8000`.

2. Tab 3: watch every socket on port 8000, refreshed twice a second.

   ```bash
   watch -n 0.5 "ss -tan '( sport = :8000 or dport = :8000 )'"
   ```

   Look for: one line, `LISTEN 0 5 127.0.0.1:8000 0.0.0.0:*`. The `5` in the third column is the accept backlog.

3. Tab 2: open a connection and keep it idle.

   ```bash
   nc 127.0.0.1 8000
   ```

   Look for: in tab 3, two `ESTAB` lines: `127.0.0.1:<high port> -> 127.0.0.1:8000` (the client) and `127.0.0.1:8000 -> 127.0.0.1:<same high port>` (the server side). One connection, two sockets.

4. Tab 2: press Ctrl+C to close `nc`. The client closes first.

   ```bash
   # Ctrl+C in the nc tab
   ```

   Look for: a `TIME-WAIT` line whose local address is the client's high port. Whoever sends the first FIN ends up in TIME_WAIT.

5. Tab 2: now let the server close first. `http.server` speaks HTTP/1.0 and closes after each response.

   ```bash
   curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8000/
   ```

   Look for: `200`, then a `TIME-WAIT` line whose local address is `127.0.0.1:8000`. This time the server holds TIME_WAIT.

6. Make many short connections and see TIME_WAIT pile up, with its timer.

   ```bash
   for i in $(seq 50); do curl -s -o /dev/null http://127.0.0.1:8000/; done
   ss -tan state time-wait '( sport = :8000 )' | wc -l
   ss -tano state time-wait '( sport = :8000 )' | head -3
   ```

   Look for: about 50 lines, each with `timer:(timewait,<N>sec,0)` counting down from 60 seconds. Run the last command again a minute later and they are gone.

7. Capture one connection to see the 3-way handshake and the close.

   ```bash
   sudo -v
   sudo timeout 3 tcpdump -i lo -nn 'tcp port 8000' &
   sleep 1; curl -s -o /dev/null http://127.0.0.1:8000/; wait
   ```

   Look for: `[S]`, `[S.]`, `[.]` (open), the request and response with `[P.]`, then a FIN (`F` in the flags, possibly `[FP.]` with the last data) from `127.0.0.1.8000` first, the client's ACK, the client's `[F.]`, and a last `[.]`.

8. Check whether netem is available. This only reads.

   ```bash
   modinfo sch_netem 2>&1 | head -3
   lsmod | grep -E '^sch_netem' || echo "not loaded yet"
   ```

   Look for: `filename: .../kernel/net/sched/sch_netem.ko` means you can follow branch A. `Module sch_netem not found` means branch B.

### Branch A: netem is available

9. Load the module and add 100 ms of delay to every packet on `lo`. Each packet crosses `lo` once,
   so a round trip gets 200 ms.

   ```bash
   sudo modprobe sch_netem
   sudo tc qdisc add dev lo root netem delay 100ms
   tc qdisc show dev lo
   ping -c 4 127.0.0.1
   ```

   Look for: `qdisc netem 8001: root ... delay 100ms` and ping times near `200 ms`. Note: WSL's DNS server is on `lo` too, so name lookups are slow while this is on.

10. Time a download with delay only, as a baseline.

    ```bash
    curl -s -o /dev/null -w 'time=%{time_total}s speed=%{speed_download}B/s\n' http://127.0.0.1:8000/big.bin
    ```

    Look for: the time; most of it is slow start ramping up over 200 ms round trips.

11. Add 5% loss and capture the same download. Keep only packet headers (`-s 96`) so the file stays small.

    ```bash
    sudo tc qdisc change dev lo root netem delay 100ms loss 5%
    sudo tcpdump -i lo -s 96 -Z "$USER" -w ~/netlab/04/loss.pcap 'tcp port 8000' &
    sleep 1
    curl -s -o /dev/null -w 'time=%{time_total}s speed=%{speed_download}B/s\n' http://127.0.0.1:8000/big.bin
    sudo pkill -INT tcpdump; wait
    ```

    Look for: a longer time than step 10. If it seems stuck, wait: a lost SYN costs a 1-second timeout.

12. Watch congestion control react while a transfer is running. `--limit-rate` keeps it going long enough to look.

    ```bash
    curl -s -o /dev/null --limit-rate 200k http://127.0.0.1:8000/big.bin &
    sleep 3; ss -tin '( dport = :8000 )'; ss -tin '( sport = :8000 )'; wait
    ```

    Look for: on the server socket (`sport = :8000`), `cubic`, `rtt:` near 200 ms, `cwnd:`, `retrans:` and `lost:` counters.

13. Open `loss.pcap` in Wireshark and find the recovery.

    ```bash
    # Wireshark display filters
    tcp.analysis.retransmission
    tcp.analysis.fast_retransmission
    tcp.analysis.duplicate_ack
    tcp.analysis.lost_segment
    ```

    Look for: groups of `[TCP Dup ACK ...]` followed by `[TCP Fast Retransmission]` (loss detected by duplicate ACKs, one RTT), and some `[TCP Retransmission]` after a pause (loss detected by timeout). Then Statistics > TCP Stream Graphs > Stevens: the flat steps are recovery.

14. Remove netem before going on.

    ```bash
    sudo tc qdisc del dev lo root
    tc qdisc show dev lo
    ping -c 2 127.0.0.1
    ```

    Look for: `qdisc noqueue 0: root` and ping times well under 1 ms.

### Branch B: netem is not available

Prerequisite for step 9: `build/udp_reliable.py` (build 4 in [build/SPECS.md](../../build/SPECS.md)).
It is a Phase 4 build that you write yourself, so it may not exist yet when you first reach this
lab. If `ls /mnt/d/AdoptXP/networking/build/udp_reliable.py` says "No such file", skip step 9,
do step 10 and "Both branches" now, and come back to step 9 after the build is done. Nothing
later in this lab depends on it.

9. Skip the `tc` steps. Your `build/udp_reliable.py` has a `--loss PCT` option (each side drops
   that percentage of its own outgoing packets before they reach the socket). Use it to see the
   same ideas at your own layer: run `recv` and `send` as in the spec's example session, once with
   no loss and once with `--loss 5` on both sides, and compare the `retransmissions` and
   `timeouts` counts in the sender's summary line.

   ```bash
   cd /mnt/d/AdoptXP/networking/build
   python3 udp_reliable.py send --help
   ```

   Look for: `--loss PCT` in the help text. The spec requires it; if it is missing, the build is not done yet.

10. Read the congestion control state of a live TCP transfer without netem.

    ```bash
    curl -s -o /dev/null --limit-rate 200k http://127.0.0.1:8000/big.bin &
    sleep 3; ss -tin '( sport = :8000 )'; wait
    ```

    Look for: `cubic`, `rtt:` (tiny on loopback), `cwnd:` and `mss:`.

### Both branches

15. Read which congestion control algorithm the kernel uses, and which ones are loaded.

    ```bash
    sysctl net.ipv4.tcp_congestion_control
    sysctl net.ipv4.tcp_available_congestion_control
    modinfo tcp_bbr 2>&1 | head -2
    ```

    Look for: `cubic` as the current algorithm, `reno cubic` as available, and `tcp_bbr.ko` present as a module that is not loaded. Do not change the setting; reading it is enough for this lab.

16. Stop the server: Ctrl+C in tab 1 and in tab 3.

    ```bash
    # Ctrl+C in tab 1 and tab 3
    ss -tln | grep 8000 || echo "port 8000 free"
    ```

    Look for: `port 8000 free`.

## Questions

Write the answers in `notes/04-transport.md`.

1. Draw the 3-way handshake and the 4-way close with the state of each side after every segment.
2. Why does TIME_WAIT exist, and why does it last 2 × MSL (60 seconds on Linux)?
3. In steps 4 and 5, which side held TIME_WAIT, and why did it switch?
4. A busy proxy runs out of ports because of TIME_WAIT. What are the options?
5. What is the difference between a fast retransmission and a timeout retransmission?
6. Why did 5% loss slow the download so much more than 5%?
7. What does `cwnd` limit, and how is it different from the receive window?
8. CUBIC vs BBR: what signal does each use to decide how fast to send?

<details>
<summary>Answers</summary>

1. Client SYN (client SYN-SENT), server SYN-ACK (server SYN-RECV), client ACK (both ESTABLISHED). Close: A sends FIN (FIN-WAIT-1), B ACKs (B CLOSE-WAIT, A FIN-WAIT-2), B sends FIN (LAST-ACK), A ACKs (A TIME-WAIT, B CLOSED); A goes to CLOSED after the timer.
2. Two reasons: if the last ACK is lost, the other side resends its FIN and the closer must still be there to ACK it; and old delayed segments from this connection must die in the network before the same 4-tuple is reused. Twice the maximum segment lifetime covers one segment out and one back.
3. Step 4: the client (nc) closed first. Step 5: `http.server` uses HTTP/1.0 and closes after the response, so the server sent the first FIN. TIME_WAIT goes to whoever closes first, not to "the client".
4. Reuse connections (keep-alive, connection pools), so fewer close at all; let the other side close first; widen `ip_local_port_range`; enable `net.ipv4.tcp_tw_reuse` for outgoing connections; spread across more destination IPs or ports. Shortening TIME_WAIT itself is not possible on Linux without rebuilding the kernel.
5. Fast retransmission: the sender sees three duplicate ACKs and resends at once, within about one RTT, and halves its window less harshly. Timeout: no ACKs arrive, the retransmission timer (RTO, at least 200 ms and doubling each time) fires, and the window drops to one segment.
6. Every loss cuts the congestion window, and recovery takes round trips at 200 ms each. Throughput of loss-based TCP falls roughly with 1/(RTT × √loss), so loss and long RTT multiply each other's damage.
7. `cwnd` is the sender's guess of how much data the network can hold in flight. The receive window (`rwnd`) is how much the receiver's buffer can take. The sender may have at most min(cwnd, rwnd) unacknowledged bytes.
8. CUBIC treats packet loss as the congestion signal and grows its window along a cubic curve between losses. BBR measures the bottleneck bandwidth and the minimum RTT and paces packets to match, so random loss alone does not make it back off.

</details>

## Clean up

```bash
sudo tc qdisc del dev lo root 2>/dev/null; tc qdisc show dev lo
sudo modprobe -r sch_netem 2>/dev/null
pkill -f 'http.server 8000'
rm -rf ~/netlab/04
```
