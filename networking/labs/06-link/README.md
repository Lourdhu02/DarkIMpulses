# 06 · ARP and how a switch learns

You'll capture an ARP request and reply, watch the neighbour table change state, and watch a bridge fill its forwarding table as hosts talk.

## Before you start

- Lab 05 part B done once, so the topology is familiar. This lab builds it again from scratch.
- sudo: yes, for everything that touches a namespace.
- Time: about 60 minutes.
- Two terminal tabs.

The hosts get fixed MAC addresses so they are easy to read: `h1` = `02:00:00:00:03:11`,
`h2` = `...:12`, `h3` = `...:13`. IPv6 is turned off inside the three hosts so that its
automatic traffic does not teach the bridge anything before you start.

## Steps

1. Build three hosts on a bridge (the same as lab 05 part B, plus fixed MACs and no IPv6).

   ```bash
   mkdir -p ~/netlab/06
   sudo ip netns add sw
   sudo ip -n sw link add br0 type bridge
   sudo ip -n sw link set br0 up
   for i in 1 2 3; do
     sudo ip netns add h$i
     sudo ip netns exec h$i sysctl -qw net.ipv6.conf.all.disable_ipv6=1
     sudo ip netns exec h$i sysctl -qw net.ipv6.conf.default.disable_ipv6=1
     sudo ip link add h$i-eth0 type veth peer name sw-p$i
     sudo ip link set h$i-eth0 netns h$i
     sudo ip link set sw-p$i netns sw
     sudo ip -n h$i link set h$i-eth0 address 02:00:00:00:03:1$i
     sudo ip -n sw link set sw-p$i master br0
     sudo ip -n sw link set sw-p$i up
     sudo ip -n h$i addr add 10.0.3.1$i/24 dev h$i-eth0
     sudo ip -n h$i link set lo up
     sudo ip -n h$i link set h$i-eth0 up
   done
   sudo ip -n h1 -br link
   ```

   Look for: `h1-eth0@if... UP 02:00:00:00:03:11`.

2. Read the bridge's forwarding database (FDB), then empty its learned part.

   ```bash
   sudo bridge -n sw fdb show br br0
   sudo ip -n sw link set br0 type bridge fdb_flush
   sudo bridge -n sw fdb show br br0 | grep -v permanent || echo "no learned entries"
   ```

   Look for: before the flush, only `permanent` entries (the bridge's own port MACs and multicast groups) and maybe a few learned host MACs; after it, `no learned entries`.

3. Read the neighbour (ARP) table of `h1`. It should be empty.

   ```bash
   sudo ip -n h1 neigh show
   ```

   Look for: no output.

4. Tab 2: watch the FDB change live.

   ```bash
   sudo bridge -n sw monitor fdb
   ```

   Look for: nothing yet; it prints a line each time an entry is learned or removed.

5. Tab 1: capture ARP on `h1` while it pings `h2` once.

   ```bash
   sudo ip netns exec h1 tcpdump -i h1-eth0 -nn -e -Z "$USER" -w ~/netlab/06/arp.pcap &
   sleep 1
   sudo ip netns exec h1 ping -c 1 10.0.3.12
   sleep 1; sudo pkill -INT tcpdump; wait
   tcpdump -nn -e -r ~/netlab/06/arp.pcap
   ```

   Look for: `02:00:00:00:03:11 > ff:ff:ff:ff:ff:ff ... ARP ... Request who-has 10.0.3.12 tell 10.0.3.11`, then `02:00:00:00:03:12 > 02:00:00:00:03:11 ... Reply 10.0.3.12 is-at 02:00:00:00:03:12`, then the ICMP pair. In tab 2: `02:00:00:00:03:11 dev sw-p1 master br0` and `02:00:00:00:03:12 dev sw-p2 master br0`.

6. Open `arp.pcap` in Wireshark and read the two ARP packets field by field.

   ```bash
   # Wireshark display filters
   arp
   arp.opcode == 1
   arp.opcode == 2
   eth.dst == ff:ff:ff:ff:ff:ff
   ```

   Look for: in the request, `Opcode: request (1)`, `Target MAC address: 00:00:00:00:00:00` (unknown), Ethernet destination broadcast. In the reply, `Opcode: reply (2)`, sent unicast straight to `h1`. The Ethernet `Type: ARP (0x0806)` vs `IPv4 (0x0800)` for the ICMP frames.

7. See the neighbour entry and its state change over time.

   ```bash
   sudo ip -n h1 neigh show
   sudo ip -n h2 neigh show
   sleep 45; sudo ip -n h1 neigh show
   ```

   Look for: `10.0.3.12 dev h1-eth0 lladdr 02:00:00:00:03:12 REACHABLE` in `h1`, and an entry for `10.0.3.11` in `h2` too (it learned from the request). After about 30 to 45 seconds without traffic, `STALE`. A stale entry is still used; the next packet sends it through `DELAY` and `PROBE` to check it.

8. Read the learned FDB entries. `h3` has not sent anything, so the bridge does not know where it is.

   ```bash
   sudo bridge -n sw fdb show br br0 | grep -v permanent
   ```

   Look for: `...:11 dev sw-p1` and `...:12 dev sw-p2`, no `...:13`.

9. Let `h3` talk, and watch its entry appear in tab 2.

   ```bash
   sudo ip netns exec h3 ping -c 1 10.0.3.11
   sudo bridge -n sw fdb show br br0 | grep -v permanent
   ```

   Look for: a new line `02:00:00:00:03:13 dev sw-p3 master br0` in tab 2 and in the output.

10. Ageing: read how long the bridge keeps a learned entry, then shorten it to 10 seconds and watch entries disappear. `ip link` both prints and accepts this value in hundredths of a second (centiseconds), so `30000` means 300 s and `1000` means 10 s. The sysfs file `/sys/class/net/br0/bridge/ageing_time` (seen from inside the `sw` namespace) uses the same unit and shows the same number. The ip-link(8) man page says "seconds"; ignore that, the value goes to the kernel unchanged as centiseconds. Checked with iproute2 6.19 on the 6.18 WSL kernel.

    ```bash
    sudo ip -n sw -d link show br0 | grep -o 'ageing_time [0-9]*'
    sudo ip -n sw link set br0 type bridge ageing_time 1000
    sudo ip -n sw -d link show br0 | grep -o 'ageing_time [0-9]*'
    ```

    Look for: `ageing_time 30000` (300 seconds) first, then `ageing_time 1000`. Within about 10 to 20 seconds of silence (the entry must be 10 s old, and the bridge only sweeps for old entries every few seconds), tab 2 prints `Deleted 02:00:00:00:03:1x dev sw-px master br0` lines.

11. Show that an unknown destination is flooded. With the FDB empty again, capture on `h3` while `h1` pings `h2`.

    ```bash
    sudo ip -n sw link set br0 type bridge fdb_flush
    sudo ip netns exec h3 tcpdump -i h3-eth0 -nn -e &
    sleep 1
    sudo ip netns exec h1 ping -c 3 10.0.3.12
    sleep 1; sudo pkill -INT tcpdump; wait
    ```

    Look for: `h1` still has `h2`'s MAC in its neighbour table, so it sends the first echo request straight to `02:00:00:00:03:12`. The bridge does not know that MAC any more, so it floods the frame and `h3` sees that one request. After `h2` replies, the bridge has learned both, and `h3` sees nothing more.

12. Stop tab 2 with Ctrl+C.

    ```bash
    # Ctrl+C in tab 2
    ```

    Look for: the prompt back in tab 2.

## Questions

Write the answers in `notes/06-link.md`.

1. What problem does ARP solve, and why is the request broadcast but the reply unicast?
2. Why did `h2` get an entry for `h1` without ever sending its own request?
3. What is the difference between the neighbour table (`ip neigh`) and the bridge FDB (`bridge fdb`)?
4. How does a switch learn which port a MAC address is on? From the source or the destination address?
5. What does a switch do with a frame for a MAC it has not learned yet, and with a broadcast frame?
6. Why do learned entries age out?
7. A host on a LAN pretends to be the gateway by sending fake ARP replies. What is this called, and why does ARP allow it?

<details>
<summary>Answers</summary>

1. A host knows the next hop's IP address but needs its MAC address to build an Ethernet frame. It does not know who has the IP, so it asks everyone (broadcast); the owner knows exactly who asked, so it answers only them.
2. The request carries the sender's IP and MAC. A host that receives a request for its own IP adds or updates the sender in its table, expecting to reply to it soon.
3. The neighbour table is per host and maps IP addresses to MAC addresses (layer 3 to layer 2). The FDB is per bridge and maps MAC addresses to ports (layer 2 to physical port). A bridge does not look at IP at all.
4. From the source MAC of every frame that arrives: "this MAC is behind the port it came in on".
5. Both are flooded out of every port except the one they came in on. Once the destination answers, its source MAC is learned and later frames go only to its port.
6. Hosts move, get unplugged, or change their MAC. Without ageing, the switch would keep sending frames to a port where the host no longer is. Ageing (300 s by default on Linux) bounds how long a wrong entry can live.
7. ARP spoofing (ARP poisoning). ARP has no authentication: hosts accept unsolicited replies and believe the newest one. Defences live in the switch (dynamic ARP inspection, port security) or above it (TLS, so a man in the middle cannot read or change the data).

</details>

## Clean up

```bash
for n in h1 h2 h3 sw; do sudo ip netns del $n 2>/dev/null; done
ip netns list
rm -rf ~/netlab/06
```

Look for: an empty `ip netns list`.
