# 02 · HTTP and DNS by hand

You'll type HTTP requests yourself, compare HTTP/1.1 with HTTP/2, and follow a DNS lookup from the root servers down.

## Before you start

- Lab 00 done. Uses `nc` (netcat-openbsd), `curl`, `dig` (bind9-dnsutils).
- sudo: only for the optional capture in step 6.
- Time: 60 to 90 minutes; split it over two days if needed.
- HTTP/3: the Ubuntu 26.04 `curl` (8.18) is built without HTTP/3. Step 7 shows how to check;
  if `HTTP3` is missing from `Features:`, read the step and skip the command.

## Steps

1. Send a minimal HTTP/1.1 request by hand. `printf` writes the exact bytes, including `\r\n`.

   ```bash
   mkdir -p ~/netlab/02 && cd ~/netlab/02
   printf 'GET / HTTP/1.1\r\nHost: example.com\r\nConnection: close\r\n\r\n' | nc example.com 80
   ```

   Look for: the status line `HTTP/1.1 200 OK`, the headers, a blank line, then the HTML.

2. Remove the `Host` header and see the server refuse.

   ```bash
   printf 'GET / HTTP/1.1\r\nConnection: close\r\n\r\n' | nc example.com 80 | head -5
   ```

   Look for: `400 Bad Request`. HTTP/1.1 requires `Host`, because one IP address serves many sites.

3. Ask only for the headers with `HEAD`.

   ```bash
   printf 'HEAD / HTTP/1.1\r\nHost: example.com\r\nConnection: close\r\n\r\n' | nc example.com 80
   ```

   Look for: the same headers as step 1, such as `Content-Type` and `Last-Modified`, then nothing after the blank line.

4. Keep-alive: send two requests on one TCP connection. Only the second asks to close.

   ```bash
   printf 'HEAD / HTTP/1.1\r\nHost: example.com\r\n\r\nHEAD / HTTP/1.1\r\nHost: example.com\r\nConnection: close\r\n\r\n' | nc example.com 80
   ```

   Look for: two `HTTP/1.1 200 OK` status lines in one output, from one connection.

5. Type a request interactively. `-C` sends CRLF line endings when you press Enter. Type the two
   lines below, then press Enter once more on an empty line.

   ```bash
   nc -C example.com 80
   # then type:
   # GET / HTTP/1.1
   # Host: example.com
   ```

   Look for: the response arrives, and the connection stays open (keep-alive). Type a second request, or press Ctrl+C to leave.

6. Optional: capture step 4 and see both requests in one TCP stream.

   ```bash
   sudo tcpdump -i any -Z "$USER" -w keepalive.pcap 'tcp port 80' &
   sleep 1
   printf 'HEAD / HTTP/1.1\r\nHost: example.com\r\n\r\nHEAD / HTTP/1.1\r\nHost: example.com\r\nConnection: close\r\n\r\n' | nc example.com 80 > /dev/null
   sleep 1; sudo pkill -INT tcpdump; wait
   ```

   Look for: in Wireshark with filter `http`, two requests and two responses, all with the same `tcp.stream` number and only one SYN.

7. Compare HTTP versions with curl. Check the build first.

   ```bash
   curl -V | grep -E '^Features'
   curl -sI --http1.1 https://example.com | head -1
   curl -sI --http2 https://example.com | head -1
   curl -v --http2 -o /dev/null https://example.com 2>&1 | grep -E 'ALPN|^> |^< '
   ```

   Look for: `HTTP2` in `Features:` (no `HTTP3` on stock 26.04); the status lines `HTTP/1.1 200` and `HTTP/2 200`; in the verbose output, `ALPN: curl offers h2,http/1.1` and lowercase HTTP/2 header names such as `< content-type:`.

8. HTTP/3, only if `HTTP3` was in `Features:` in step 7.

   ```bash
   curl -sI --http3 https://example.com | head -1
   curl -sI https://example.com | grep -i alt-svc
   ```

   Look for: `HTTP/3 200` (or a redirect status over HTTP/3). Without HTTP/3 support, curl prints an error about the option; the `alt-svc: h3=":443"` header from the second command still shows how a server advertises HTTP/3.

9. Caching headers: send the `Last-Modified` date back as `If-Modified-Since` and see a 304.

   ```bash
   curl -sI https://example.com | grep -iE '^(etag|last-modified|cache-control|age):'
   lm=$(curl -sI https://example.com | grep -i '^last-modified' | cut -d' ' -f2- | tr -d '\r')
   echo "$lm"
   curl -sI -H "If-Modified-Since: $lm" https://example.com | head -1
   ```

   Look for: `HTTP/2 304` on the last line. The first line shows which validators the server sends; if it lists an `etag`, try the same with `-H "If-None-Match: <etag>"`. If the `echo` printed nothing, the server sent no `Last-Modified` today and the 304 will not happen.

10. DNS record types.

    ```bash
    dig +noall +answer example.com A
    dig +noall +answer example.com AAAA
    dig +noall +answer www.github.com CNAME
    dig +noall +answer gmail.com MX
    dig +noall +answer example.com TXT
    dig +noall +answer example.com NS
    dig +noall +answer example.com SOA
    ```

    Look for: the five columns of each answer line: name, TTL, class `IN`, type, data. The MX lines have a preference number before the host.

11. Follow a lookup from the root.

    ```bash
    dig +trace example.com
    ```

    Look for: four blocks: the root (`.`) NS list, the `com.` NS list from a root server (`a.root-servers.net` etc.), the `example.com.` NS list from a `gtld-servers.net` server, and finally the `A` record from the domain's own name server. Each block ends with `Received ... from <server>`. If it times out, your network blocks direct DNS to the root servers; run it again later on another network.

12. Watch a TTL count down in a cache. Ask the same public resolver three times, 10 seconds apart.

    ```bash
    for i in 1 2 3; do dig +noall +answer @1.1.1.1 example.com A; sleep 10; done
    ```

    Look for: the TTL (second column) drops by about 10 each time. It can jump back up if a different server behind the anycast address answers.

13. Compare with the authoritative server, which has no cache and always gives the full TTL.

    ```bash
    ns=$(dig +short example.com NS | head -1)
    dig +noall +answer +norecurse @"$ns" example.com A
    ```

    Look for: the same TTL every time you run it, and the `aa` (authoritative answer) flag if you drop `+noall +answer`.

14. Optional, streaming. Server-Sent Events are a long HTTP response, sent line by line. A
    WebSocket starts as an HTTP request that switches protocol with status 101.

    ```bash
    curl -sN https://stream.wikimedia.org/v2/stream/recentchange | head -6
    curl -si --http1.1 -m 3 \
      -H 'Connection: Upgrade' -H 'Upgrade: websocket' \
      -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==' \
      https://echo.websocket.org/ | head -6
    ```

    Look for: SSE lines starting with `event:`, `id:` and `data:`; for the WebSocket, `HTTP/1.1 101 Switching Protocols` and a `sec-websocket-accept` header. These are public services; if one is down, skip it. Lab 07 builds an SSE endpoint of your own.

## Questions

Write the answers in `notes/02-application.md`.

1. Why does HTTP/1.1 require the `Host` header?
2. What does keep-alive save, and what does it not solve?
3. What is the difference between `GET` and `HEAD`, and why are both safe and idempotent?
4. How does HTTP/2 send many requests on one connection, and what head-of-line blocking remains?
5. Why did HTTP/3 move to UDP?
6. Explain the `dig +trace` output: who is asked at each step, and what do they answer?
7. What does TTL control, and what is the trade-off between a short and a long TTL?
8. When does a server answer 304, and what does it save? How do `ETag` and `Last-Modified` differ?

<details>
<summary>Answers</summary>

1. Many sites share one IP address (virtual hosting). The IP and port tell the server where the connection arrived, not which site was meant; `Host` does.
2. It saves the TCP (and TLS) handshake for every request after the first. It does not allow parallel requests on one connection: in HTTP/1.1 the responses come back in order, so one slow response blocks the ones behind it.
3. `HEAD` returns the same headers as `GET` but no body. Both only read; doing them once or ten times leaves the server in the same state, so they are safe and idempotent and can be retried freely.
4. It splits each request and response into binary frames tagged with a stream ID and interleaves them on one connection. HTTP-level head-of-line blocking is gone, but TCP still delivers bytes in order, so one lost packet stalls every stream.
5. To fix TCP head-of-line blocking (QUIC streams are independent), to combine the transport and TLS handshakes into one round trip (0-RTT on resumption), to survive a change of IP address (connection IDs), and because a new protocol over UDP can be deployed without changing kernels and middleboxes.
6. dig asks a root server, which refers it to the `com.` servers; a `com.` server refers it to the `example.com.` name servers; one of those gives the final answer with the `aa` flag. Every step except the last is a referral.
7. How long a resolver may cache the answer. Short TTL: changes (failover, migration) spread fast, but more queries and more latency. Long TTL: fewer queries, faster lookups, but a wrong or old record lingers.
8. When the client sends `If-None-Match` or `If-Modified-Since` and the resource is unchanged. It saves the body bytes, not the round trip. `ETag` is an opaque version tag compared exactly; `Last-Modified` is a date with one-second resolution, so it can miss two changes in the same second.

</details>

## Clean up

Nothing runs in the background after this lab. Remove the files:

```bash
rm -rf ~/netlab/02
```
