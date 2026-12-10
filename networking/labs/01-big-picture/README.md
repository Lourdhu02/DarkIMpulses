# 01 · The journey of a URL

You'll capture one HTTPS request and label every packet: DNS, TCP handshake, TLS, encrypted HTTP, close.

## Before you start

- Lab 00 done: tcpdump, dig and Wireshark work.
- sudo: yes, for `tcpdump`.
- Time: about 60 minutes.

## Steps

1. Make a folder and start the capture in tab 1.

   ```bash
   mkdir -p ~/netlab/01 && cd ~/netlab/01
   sudo tcpdump -i any -Z "$USER" -w url.pcap 'port 53 or port 443'
   ```

   Look for: `listening on any`.

2. In tab 2, make the request with verbose output and save that output. Then stop tab 1 with Ctrl+C.

   ```bash
   cd ~/netlab/01
   curl -v https://example.com -o /dev/null 2> curl-v.txt
   cat curl-v.txt
   ```

   Look for: the lines `* Connected to example.com (<ip>) port 443`, `* SSL connection using TLSv1.3`, `ALPN: server accepted h2` and `< HTTP/2 200`.

3. Get a quick text overview before opening Wireshark.

   ```bash
   tcpdump -nn -r url.pcap | head -30
   ```

   Look for: `A?` and `AAAA?` queries for `example.com.`, then `Flags [S]`, `Flags [S.]`, `Flags [.]` to port 443.

4. Open `url.pcap` in Wireshark. Add a column for the time since the previous displayed packet:
   Edit > Preferences > Appearance > Columns, add type "Delta time displayed". Then label each phase
   with these filters.

   ```bash
   # Wireshark display filters, one at a time
   dns
   tcp.flags.syn == 1
   tls.handshake
   tls.record.content_type == 23
   tcp.flags.fin == 1 || tcp.flags.reset == 1
   ```

   Look for: `dns` gives the query and answer; `tcp.flags.syn == 1` gives SYN and SYN-ACK; `tls.handshake` shows `Client Hello` and `Server Hello` (TLS 1.3 hides the rest inside encrypted records); content type 23 is "Application Data", which is the encrypted HTTP request and response; the last filter shows how the connection ends.

5. Write the labels down. For each packet number, note what it is.

   ```bash
   cat > ~/netlab/01/labels.txt <<'EOF'
   pkt  what
   1    DNS query A example.com
   2    DNS response
   ...  SYN
   ...  SYN-ACK
   ...  ACK
   ...  TLS ClientHello
   ...  TLS ServerHello + encrypted handshake
   ...  TLS client Finished
   ...  Application Data (HTTP/2 request, encrypted)
   ...  Application Data (HTTP/2 response, encrypted)
   ...  FIN or close_notify
   EOF
   ```

   Look for: every packet in the capture has a label, including the bare ACKs.

6. Measure the round-trip time (RTT) to the server with ping.

   ```bash
   ping -c 10 example.com
   ```

   Look for: the last line, `rtt min/avg/max/mdev = ...`. Note the avg. If every ping times out, the server drops ICMP; try `ping -c 10 1.1.1.1` and use the step 7 number instead.

7. Measure the same RTT in Wireshark from the TCP handshake. Filter `tcp.flags.syn == 1` and compare
   the timestamps of SYN and SYN-ACK. Then check the value Wireshark calculates for you.

   ```bash
   # Wireshark display filters
   tcp.flags.syn == 1
   tcp.analysis.initial_rtt
   tcp.analysis.ack_rtt
   ```

   Look for: the `iRTT` field under `[SEQ/ACK analysis]` in the third handshake packet (`tcp.analysis.initial_rtt`). It should be close to the ping avg.

8. Count the round trips before the first byte of the response. Use curl's own timers.

   ```bash
   curl -s -o /dev/null -w 'dns=%{time_namelookup} tcp=%{time_connect} tls=%{time_appconnect} ttfb=%{time_starttransfer} total=%{time_total}\n' https://example.com
   ```

   Look for: `tcp - dns` is about one RTT, `tls - tcp` is about one RTT (TLS 1.3), and `ttfb - tls` is about one more RTT plus server time.

9. Look at the layers of one packet. Click the ClientHello and expand each line in the middle pane.

   ```bash
   # Wireshark display filter
   tls.handshake.type == 1
   ```

   Look for: the stack from outside to inside: `Linux cooked capture v2`, `Internet Protocol Version 4`, `Transmission Control Protocol`, `Transport Layer Security`. Note the address at each layer: IP addresses, ports, and the hostname in `server_name`.

10. Draw the journey on paper or in `notes/`: browser cache, DNS, TCP, TLS, HTTP, server, response.
    Put the RTT count on each arrow.

    ```bash
    # nothing to run
    ```

    Look for: your drawing shows about 3 round trips before the first response byte on a new connection (DNS, TCP, TLS), then the request and response.

## Questions

Write the answers in `notes/01-big-picture.md`.

1. What happens when you type a URL and press Enter? Answer in 3 minutes, with the drawing.
2. Why can you see the hostname `example.com` in the capture even though the traffic is HTTPS?
3. Your ping RTT and the handshake iRTT are close but not equal. Why might they differ?
4. Which phases cost a full round trip each, and which could be skipped on a second visit?
5. Name the address used at each layer for this request.
6. Why is the HTTP request shown as "Application Data" instead of `GET /`?
7. What did DNS cost here, and why might it cost nothing the second time?

<details>
<summary>Answers</summary>

1. The browser checks its caches, then resolves the name with DNS (UDP to the resolver). It opens a TCP connection (SYN, SYN-ACK, ACK: one RTT), runs the TLS 1.3 handshake (one RTT), sends the HTTP request inside TLS, the server answers, and the browser parses the HTML and fetches the other resources, often reusing the same connection.
2. Two places leak it: the DNS query is plain text, and the TLS ClientHello carries the name in the SNI extension so that the server can choose the right certificate.
3. ICMP and TCP can be handled differently by the network and the server (rate limits, different paths, a CDN edge that answers TCP but treats ICMP at lower priority). Ping also averages ten samples, the handshake is a single sample.
4. DNS, TCP and TLS each cost about one RTT. A second visit can skip DNS (cached), reuse the TCP+TLS connection (keep-alive), or use TLS resumption; HTTP/3 merges transport and TLS into one round trip.
5. Link: MAC addresses (here hidden by the "cooked" capture on `any`). Network: source and destination IP. Transport: source port (random, high) and destination port 443. Application: the hostname `example.com` in DNS, SNI and the HTTP `:authority`.
6. Everything after the handshake is encrypted. Wireshark sees only TLS records of type 23 and their lengths, not the content.
7. One RTT to the resolver, plus whatever the resolver needs upstream. After that, the answer is cached for its TTL in the resolver and possibly in the OS, so later lookups return in under a millisecond.

</details>

## Clean up

```bash
rm -rf ~/netlab/01
```
