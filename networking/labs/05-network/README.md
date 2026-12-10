# 05 · Network namespaces: links, bridges, routers, NAT

You'll build small networks inside one Linux machine: two hosts on a cable, three hosts on a switch, two subnets joined by a router, and NAT out to the internet.

## Before you start

- Lab 00 done (`ip`, `tcpdump`, `traceroute` installed).
- Extra package for part D: `nftables`. It is in the 26.04 archive but not installed by default.

  ```bash
  apt-cache policy nftables
  sudo apt install nftables
  ```

- sudo: yes, for almost every command. Namespaces, links and routes need root.
- Time: two or three sessions of an hour. Each part ends with its own clean up, so you can stop between parts.
- Addresses: only `10.0.x.x` lab ranges. Your WSL `eth0` uses `172.x.x.x`; nothing here touches it except the NAT rule in part D.
- Names: `ip -n NAME ...` is short for `ip netns exec NAME ip ...`.

```text
A  ns1 [veth1 10.0.0.1] ===== [veth2 10.0.0.2] ns2

B  h1 10.0.3.11 --+
   h2 10.0.3.12 --+-- br0 (inside namespace sw)
   h3 10.0.3.13 --+

C  a 10.0.1.10 ---- 10.0.1.1 [r1] 10.0.2.1 ---- b 10.0.2.10

D  a, b --- r1 10.0.254.2 ---- 10.0.254.1 host --masquerade--> eth0 --> Windows --> internet
```

## Steps

### Part A: two namespaces and a veth pair

1. Create two namespaces and a virtual cable (a veth pair), and put one end in each.

   ```bash
   mkdir -p ~/netlab/05
   sudo ip netns add ns1
   sudo ip netns add ns2
   sudo ip link add veth1 type veth peer name veth2
   sudo ip link set veth1 netns ns1
   sudo ip link set veth2 netns ns2
   ip netns list
   ```

   Look for: `ns2` and `ns1` in the list, and `veth1`/`veth2` no longer listed by `ip link` in your own namespace.

2. Give each end an address and bring the links up.

   ```bash
   sudo ip -n ns1 addr add 10.0.0.1/24 dev veth1
   sudo ip -n ns2 addr add 10.0.0.2/24 dev veth2
   sudo ip -n ns1 link set lo up
   sudo ip -n ns2 link set lo up
   sudo ip -n ns1 link set veth1 up
   sudo ip -n ns2 link set veth2 up
   sudo ip -n ns1 -br addr
   sudo ip -n ns1 route
   ```

   Look for: `veth1@if... UP 10.0.0.1/24` and one route, `10.0.0.0/24 dev veth1 proto kernel scope link src 10.0.0.1`. That route was added for you when the address was set.

3. Ping across, and confirm the namespace sees nothing else.

   ```bash
   sudo ip netns exec ns1 ping -c 3 10.0.0.2
   sudo ip netns exec ns1 ping -c 1 1.1.1.1
   ```

   Look for: 3 replies with times under 0.1 ms, then `connect: Network is unreachable` for `1.1.1.1` because `ns1` has no default route.

4. Capture inside `ns2` while `ns1` pings.

   ```bash
   sudo ip netns exec ns2 tcpdump -i veth2 -nn -Z "$USER" -w ~/netlab/05/veth.pcap &
   sleep 1
   sudo ip netns exec ns1 ping -c 3 10.0.0.2
   sudo pkill -INT tcpdump; wait
   tcpdump -nn -e -r ~/netlab/05/veth.pcap
   ```

   Look for: ARP `Request who-has 10.0.0.2 tell 10.0.0.1` and its `Reply`, then three `ICMP echo request` / `echo reply` pairs. `-e` shows the MAC addresses. In Wireshark, filter `icmp` and open the IPv4 header: `Time to Live: 64`.

5. Clean up part A.

   ```bash
   sudo ip netns del ns1
   sudo ip netns del ns2
   ip netns list
   ```

   Look for: an empty list. Deleting a namespace destroys the veth end inside it, and the other end goes with it.

### Part B: three namespaces on a bridge

6. Create a switch namespace with a bridge, then three hosts, each with one cable to the switch.

   ```bash
   sudo ip netns add sw
   sudo ip -n sw link add br0 type bridge
   sudo ip -n sw link set br0 up
   for i in 1 2 3; do
     sudo ip netns add h$i
     sudo ip link add h$i-eth0 type veth peer name sw-p$i
     sudo ip link set h$i-eth0 netns h$i
     sudo ip link set sw-p$i netns sw
     sudo ip -n sw link set sw-p$i master br0
     sudo ip -n sw link set sw-p$i up
     sudo ip -n h$i addr add 10.0.3.1$i/24 dev h$i-eth0
     sudo ip -n h$i link set lo up
     sudo ip -n h$i link set h$i-eth0 up
   done
   sudo ip netns exec sw bridge link show
   ```

   Look for: three lines `sw-p1`, `sw-p2`, `sw-p3`, each with `master br0 state forwarding`. (Right after `up` they can show `learning` for a moment; run it again.)

7. Ping every host from every other host.

   ```bash
   for s in 1 2 3; do for d in 1 2 3; do
     [ $s = $d ] && continue
     sudo ip netns exec h$s ping -c 1 -W 1 10.0.3.1$d > /dev/null && echo "h$s -> h$d ok" || echo "h$s -> h$d FAIL"
   done; done
   ```

   Look for: six `ok` lines. The bridge has no IP address; it forwards frames by MAC address only.

8. Watch the bridge flood and then switch. Capture on `h3` while `h1` pings `h2`.

   ```bash
   sudo ip -n h1 neigh flush all
   sudo ip netns exec h3 tcpdump -i h3-eth0 -nn -e &
   sleep 1
   sudo ip netns exec h1 ping -c 3 10.0.3.12
   sleep 2; sudo pkill -INT tcpdump; wait
   ```

   Look for: `h3` sees the ARP request (broadcast to `ff:ff:ff:ff:ff:ff`) but none of the ICMP packets between `h1` and `h2` (ignore IPv6 multicast lines starting with `33:33:`). Lab 06 goes deeper into why.

9. Clean up part B.

   ```bash
   for n in h1 h2 h3 sw; do sudo ip netns del $n; done
   ip netns list
   ```

   Look for: an empty list.

### Part C: a router between two subnets

10. Create two hosts and a router, and wire them up.

    ```bash
    for n in a b r1; do sudo ip netns add $n; sudo ip -n $n link set lo up; done
    sudo ip link add a-eth0 type veth peer name r1-a
    sudo ip link add b-eth0 type veth peer name r1-b
    sudo ip link set a-eth0 netns a
    sudo ip link set b-eth0 netns b
    sudo ip link set r1-a netns r1
    sudo ip link set r1-b netns r1
    sudo ip -n a  addr add 10.0.1.10/24 dev a-eth0
    sudo ip -n r1 addr add 10.0.1.1/24  dev r1-a
    sudo ip -n b  addr add 10.0.2.10/24 dev b-eth0
    sudo ip -n r1 addr add 10.0.2.1/24  dev r1-b
    sudo ip -n a  link set a-eth0 up
    sudo ip -n b  link set b-eth0 up
    sudo ip -n r1 link set r1-a up
    sudo ip -n r1 link set r1-b up
    sudo ip -n r1 route
    ```

    Look for: two connected routes on the router, `10.0.1.0/24 dev r1-a` and `10.0.2.0/24 dev r1-b`.

11. Try to reach `b` from `a` before adding routes.

    ```bash
    sudo ip netns exec a ping -c 1 -W 1 10.0.2.10
    ```

    Look for: `connect: Network is unreachable`. `a` has no route to `10.0.2.0/24`.

12. Give each host a default gateway: the router's address on its own subnet.

    ```bash
    sudo ip -n a route add default via 10.0.1.1
    sudo ip -n b route add default via 10.0.2.1
    sudo ip -n a route
    sudo ip netns exec a ping -c 1 -W 1 10.0.2.1
    sudo ip netns exec a ping -c 2 -W 1 10.0.2.10
    ```

    Look for: `default via 10.0.1.1 dev a-eth0`; the ping to `10.0.2.1` works (it is an address of the router itself), but the ping to `10.0.2.10` gets no reply.

13. Check forwarding on the router, then turn it on. This setting belongs to `r1` only; your WSL host is not changed.

    ```bash
    sudo ip netns exec r1 sysctl net.ipv4.ip_forward
    sudo ip netns exec r1 sysctl -w net.ipv4.ip_forward=1
    sudo ip netns exec a ping -c 3 10.0.2.10
    ```

    Look for: `net.ipv4.ip_forward = 0` first, then three replies with `ttl=63`, one less than 64, because the router decremented it.

14. See the hop with traceroute, and capture both sides of the router.

    ```bash
    sudo ip netns exec a traceroute -n 10.0.2.10
    sudo ip netns exec r1 tcpdump -i any -nn -c 4 icmp &
    sleep 1; sudo ip netns exec a ping -c 1 10.0.2.10; wait
    ```

    Look for: traceroute shows `1 10.0.1.1` then `2 10.0.2.10`. tcpdump shows the same echo request twice, once `In` on `r1-a` and once `Out` on `r1-b`, and the reply the other way.

15. Look at longest-prefix match: ask the router which route it would use.

    ```bash
    sudo ip -n r1 route get 10.0.2.10
    sudo ip -n a route get 10.0.2.10
    sudo ip -n a route get 10.0.1.99
    ```

    Look for: `10.0.2.10 dev r1-b` on the router; `via 10.0.1.1` from `a` for the remote subnet but a direct `dev a-eth0` (no `via`) for its own subnet.

Keep part C running if you go on to part D now. Otherwise clean it up with the commands at the end of this file.

### Part D: NAT out to the internet with nftables

16. Connect the router to your WSL host with one more veth pair, and send unknown traffic from the router to the host.

    ```bash
    sudo ip link add up-host type veth peer name up-r1
    sudo ip link set up-r1 netns r1
    sudo ip addr add 10.0.254.1/24 dev up-host
    sudo ip link set up-host up
    sudo ip -n r1 addr add 10.0.254.2/24 dev up-r1
    sudo ip -n r1 link set up-r1 up
    sudo ip -n r1 route add default via 10.0.254.1
    ```

    Look for: `ping -c 1 10.0.254.2` from your normal shell gets a reply.

17. Tell the host how to reach the lab subnets, and save the current forwarding setting so you can restore it.

    ```bash
    sudo ip route add 10.0.1.0/24 via 10.0.254.2
    sudo ip route add 10.0.2.0/24 via 10.0.254.2
    sysctl -n net.ipv4.ip_forward | tee ~/netlab/05/ip_forward.orig
    ```

    Look for: the saved value, usually `0`. You will put it back in the clean up.

18. Try to reach the internet from `a` before NAT.

    ```bash
    sudo ip netns exec a ping -c 2 -W 2 1.1.1.1
    ```

    Look for: no replies. Packets from `10.0.1.10` cannot be answered: nothing outside knows that address.

19. Turn on forwarding in the host and add a masquerade rule for the lab ranges.

    ```bash
    wan=$(ip route show default | awk '{print $5}'); echo "$wan"
    sudo sysctl -w net.ipv4.ip_forward=1
    sudo nft add table ip labnat
    sudo nft add chain ip labnat postrouting '{ type nat hook postrouting priority srcnat; policy accept; }'
    sudo nft add rule ip labnat postrouting ip saddr 10.0.0.0/16 oifname "$wan" counter masquerade
    sudo nft list table ip labnat
    ```

    Look for: `eth0` from the `echo`, and the rule printed back as `ip saddr 10.0.0.0/16 oifname "eth0" counter packets 0 bytes 0 masquerade`.

20. Ping out again, and watch the source address change on the way.

    ```bash
    sudo ip netns exec a ping -c 3 1.1.1.1
    sudo nft list table ip labnat | grep counter
    ```

    Look for: replies with `ttl=` about 50 to 60, and the counter no longer at 0 (it counts new connections, not every packet).

21. Capture the same ping on both sides of the NAT at once.

    ```bash
    sudo tcpdump -i any -nn -c 4 'icmp and host 1.1.1.1' &
    sleep 1; sudo ip netns exec a ping -c 1 1.1.1.1; wait
    ```

    Look for: the request `In` on `up-host` from `10.0.1.10`, then `Out` on `eth0` from your `172.x.x.x` address; the reply comes back to `172.x.x.x` and is rewritten to `10.0.1.10`. Windows then does a second NAT that you cannot see from here.

22. Give the namespace a DNS server and fetch a page. `ip netns exec` uses `/etc/netns/<name>/resolv.conf` instead of `/etc/resolv.conf`; WSL's own resolver at `10.255.255.254` is on the host's `lo` and cannot be reached from `a`.

    ```bash
    sudo mkdir -p /etc/netns/a
    echo 'nameserver 1.1.1.1' | sudo tee /etc/netns/a/resolv.conf
    sudo ip netns exec a curl -sI http://example.com | head -1
    ```

    Look for: `HTTP/1.1 200 OK`. If the ping in step 20 failed, run `sudo nft list ruleset` and look for a `forward` chain with `policy drop` from another tool (for example a firewall or Docker); it would block forwarded packets.

## Questions

Write the answers in `notes/05-network.md`.

1. What does a network namespace isolate, and what does a veth pair act like?
2. In part A, why did `1.1.1.1` give "Network is unreachable" instead of a timeout?
3. Why did pinging `10.0.2.1` work before forwarding was on, but `10.0.2.10` did not?
4. Why was the TTL 63 in part C, and how does traceroute use TTL?
5. What does longest-prefix match decide in step 15?
6. In part D, which address does `1.1.1.1` see, and how does the reply find its way back to `a`?
7. How many NATs does a packet from `a` cross before reaching the internet?
8. Subnet check: how many usable hosts in `10.0.1.0/24`? Is `10.0.5.7` in `10.0.4.0/23`?

<details>
<summary>Answers</summary>

1. Its own interfaces, addresses, routing table, ARP table, firewall rules, sockets and sysctls under `net.`. A veth pair is a virtual cable: a frame sent into one end comes out of the other.
2. The kernel looked up the route first, found none (no default route), and refused to send at all. A timeout would mean the packet left but nothing answered.
3. `10.0.2.1` is an address of `r1` itself, so `r1` answers it locally, whatever the interface. `10.0.2.10` is another host; reaching it needs `r1` to forward between interfaces, which was off.
4. Each router decrements TTL by one; the host starts at 64, `r1` made it 63. Traceroute sends packets with TTL 1, 2, 3...; each router where TTL hits 0 sends back an ICMP "time exceeded", which reveals its address.
5. Among all routes that contain the destination, the one with the longest prefix wins. In `a`, `10.0.1.0/24` (24 bits) beats the default `0.0.0.0/0` (0 bits) for `10.0.1.99`; for `10.0.2.10` only the default matches.
6. It sees your WSL `eth0` address (after Windows, your public IP). The host's conntrack table remembers the mapping from the outgoing packet, so the reply addressed to `eth0` is rewritten back to `10.0.1.10` and routed to `r1` via `10.0.254.2`.
7. Two in this setup: the host masquerade (10.0.x to 172.x) and Windows' NAT for WSL (172.x to your LAN address), and usually a third at your home router.
8. 254 (256 minus network and broadcast). Yes: `10.0.4.0/23` covers `10.0.4.0` to `10.0.5.255`.

</details>

## Clean up

Run all of it even if you stopped early; errors about things that do not exist are fine.

```bash
for n in ns1 ns2 h1 h2 h3 sw a b r1; do sudo ip netns del $n 2>/dev/null; done
sudo ip link del up-host 2>/dev/null
sudo ip route del 10.0.1.0/24 2>/dev/null
sudo ip route del 10.0.2.0/24 2>/dev/null
sudo nft delete table ip labnat 2>/dev/null
[ -f ~/netlab/05/ip_forward.orig ] && sudo sysctl -w net.ipv4.ip_forward="$(cat ~/netlab/05/ip_forward.orig)"
sudo rm -rf /etc/netns/a
ip netns list; ip -br link; ip route; sudo nft list ruleset
rm -rf ~/netlab/05
```

Look for: no namespaces, no `up-host` link, no `10.0.x.x` routes, an empty ruleset, and `sysctl net.ipv4.ip_forward` back to its saved value.
