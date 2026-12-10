# 00 · Setup and first capture

You'll install the tools, record the packets of one `curl` command, and find them in Wireshark.

## Before you start

- WSL: Ubuntu 26.04 LTS. Windows: Wireshark (installed in step 3).
- Packages: `tcpdump bind9-dnsutils traceroute mtr-tiny netcat-openbsd iproute2 openssl nginx`.
  All of them exist in the 26.04 archive; `netcat-openbsd`, `iproute2` and `openssl` are usually installed already.
- sudo: yes, for `apt` and `tcpdump`.
- Time: about 45 minutes.

Every lab keeps its files in `~/netlab/<lab number>`. Captures use `-Z "$USER"` so that the file
belongs to you: by default tcpdump drops privileges to its own user, which cannot write into your
home directory (it is mode 750 on Ubuntu).

## Steps

1. Check what is already there, then install the rest.

   ```bash
   apt-cache policy tcpdump bind9-dnsutils traceroute mtr-tiny netcat-openbsd iproute2 openssl nginx
   sudo apt update
   sudo apt install tcpdump bind9-dnsutils traceroute mtr-tiny netcat-openbsd iproute2 openssl nginx
   ```

   Look for: `Installed:` followed by a version number (not `(none)`) for all eight packages when you run `apt-cache policy` again.

2. nginx starts itself after install (systemd is on in this WSL). Stop and disable it until lab 03 so it does not hold port 80.

   ```bash
   systemctl status nginx --no-pager | head -3
   sudo systemctl disable --now nginx
   ```

   Look for: `Active: inactive (dead)` when you run the status command again.

3. On Windows, install Wireshark from wireshark.org (the Windows x64 installer). Npcap is not needed
   for this course, because all captures are made in WSL and only opened in Wireshark.

   ```bash
   mkdir -p ~/netlab/00 && cd ~/netlab/00
   explorer.exe .
   ```

   Look for: a Windows Explorer window whose address bar shows `\\wsl.localhost\Ubuntu\home\<you>\netlab\00` (the same folder as `\\wsl$\Ubuntu\home\<you>\netlab\00`). Pin it to Quick access.

4. Look at your interfaces and your DNS server. WSL answers DNS on `10.255.255.254`, an address on
   `lo`, so DNS queries never leave on `eth0`. That is why the captures use `-i any`.

   ```bash
   ip -br addr
   ip route
   cat /etc/resolv.conf | grep nameserver
   ```

   Look for: `eth0` with a `172.x.x.x` address, the `default via` gateway, and `nameserver 10.255.255.254`.

5. First capture. Start tcpdump in one terminal tab and leave it running.

   ```bash
   cd ~/netlab/00
   sudo tcpdump -i any -Z "$USER" -w first.pcap 'port 80 or port 53'
   ```

   Look for: `tcpdump: listening on any, link-type LINUX_SLL2`.

6. In a second tab, make the request. Then go back to the first tab and press Ctrl+C.

   ```bash
   curl http://example.com -o /dev/null
   ```

   Look for: in the first tab, `N packets captured` with N around 10 to 20.

7. Read the capture in the terminal before opening Wireshark.

   ```bash
   tcpdump -nn -r ~/netlab/00/first.pcap | head -20
   ```

   Look for: `A? example.com.` (the DNS query), then `Flags [S]`, `Flags [S.]`, `Flags [.]` (the handshake), then a line with `HTTP: GET / HTTP/1.1`.

8. Open `first.pcap` in Wireshark (double-click it in the Explorer window from step 3). Type each
   display filter in the bar at the top and press Enter.

   ```bash
   # display filters to try in Wireshark, one at a time
   dns
   tcp.flags.syn == 1
   tcp.flags.syn == 1 && tcp.flags.ack == 0
   http
   http.request.method == "GET"
   tcp.stream == 0
   ```

   Look for: with `dns`, a query and a response for `example.com`; with `tcp.flags.syn == 1`, exactly two packets (SYN and SYN-ACK); with `http`, the `GET /` and the `HTTP/1.1 200 OK`.

9. Follow the whole conversation as text: right-click the `GET` packet, then Follow > TCP Stream.

   ```bash
   # nothing to run; this step is in Wireshark
   ```

   Look for: the request in red and the response in blue, with the `Host: example.com` header and the HTML body.

10. Learn the capture filter vs display filter difference with one more capture, this time only of DNS.

    ```bash
    sudo -v
    sudo timeout 5 tcpdump -i any -nn 'udp port 53' &
    sleep 1; dig example.com +short
    wait
    ```

    Look for: an `A? example.com.` query to `10.255.255.254.53` and a reply listing the same addresses `dig` printed, both on `lo`. A packet may show twice on `lo` (once `Out`, once `In`); that is the loopback seen from both sides, not a retransmission.

## Questions

Write the answers in `notes/00-setup.md` in your own words.

1. What is the difference between a capture filter (`port 80`) and a display filter (`http`)?
2. Why does the capture use `-i any` instead of `-i eth0` in this WSL setup?
3. Why is `-Z "$USER"` needed when writing a capture into your home directory?
4. In `first.pcap`, how many packets does the TCP handshake take, and which flags does each carry?
5. Which packet carries the HTTP request, and which TCP flags does it have?
6. How many packets close the connection, and who sends the first FIN?

<details>
<summary>Answers</summary>

1. A capture filter (BPF syntax, given to tcpdump) decides which packets are saved at all; anything it drops is gone. A display filter (Wireshark syntax) only hides packets in the view; the file still holds them.
2. WSL's DNS resolver lives at `10.255.255.254` on the loopback interface, so DNS queries go over `lo`, while the HTTP traffic goes over `eth0`. `-i any` records both.
3. tcpdump opens the output file after dropping root privileges to the `tcpdump` user. That user cannot write into a home directory with mode 750. `-Z "$USER"` makes it drop to you instead, so the write works and the file is yours.
4. Three: SYN (client), SYN-ACK (server), ACK (client).
5. The first packet after the handshake from the client with `PSH, ACK` and a payload starting with `GET / HTTP/1.1`.
6. Usually four segments (FIN, ACK, FIN, ACK), often merged into three because one side sends FIN and ACK together. With curl, the client typically closes first after reading the response; check the source port of the first FIN to see.

</details>

## Clean up

Keep the tools installed; the later labs need them. Remove only the capture if you want the space back.

```bash
rm -f ~/netlab/00/first.pcap
```
