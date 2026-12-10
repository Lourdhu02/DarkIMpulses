# Build specs

Requirement specs for the programs in phases 2, 4 and 5 of [PLAN.md](../PLAN.md).
Each spec says what the program must do and how you will know it works. It does not say how to
write it. Working that out is the exercise.

## How to work

- One file per program, in `networking/build/`. Run everything inside Ubuntu in WSL.
- Python 3.14, standard library only. Check with `python3 --version`. No `pip install`.
- Read the references for a program before you write it. The RFC sections listed are the
  authority when a tutorial disagrees.
- Build in small steps. Each spec has a "Done when" list. Work through it top to bottom and
  run the test for each item as soon as the code for it exists.
- Keep a second terminal open with `tcpdump` (or Wireshark on Windows) and look at what your
  program actually puts on the wire. Phase rule 1 applies to your own code too.
- Commit after each milestone: a milestone is one ticked group in "Done when", with the
  tests for it passing. Small commits, plain messages, e.g. `http_server: keep-alive with idle timeout`.
- Every program has `--help` (use `argparse`), exits with status 0 on success and non-zero on
  error, and prints errors to stderr as one line starting with `error:`. No Python tracebacks
  for expected failures such as a bad argument, a timeout or a refused connection.
- When the spec gives an example output, match its layout. Addresses, ports, timings and TTLs
  will differ on your machine.

## Progress

- [ ] 1 · `http_server.py` (phase 2)
- [ ] 2 · `dns_query.py` (phase 2)
- [ ] 3 · `chat_server_v1.py`, `chat_server_v2.py`, `chat_server_v3.py` (phase 4)
- [ ] 4 · `udp_reliable.py` (phase 4)
- [ ] 5 · `port_scanner.py` (phase 4)
- [ ] 6 · `subnet.py` and `test_subnet.py` (phase 5)
- [ ] 7 · `traceroute.py` (phase 5)

---

## 1 · http_server.py

Phase 2. Goal: an HTTP/1.1 static file server on raw TCP sockets that `curl` and `nc` accept.

### Interface

```text
python3 http_server.py [--root DIR] [--host ADDR] [--port N] [--idle-timeout SEC]
```

| Option | Default | Meaning |
|---|---|---|
| `--root DIR` | current directory | Directory whose files are served. Must exist, else exit with an error |
| `--host ADDR` | `127.0.0.1` | Address to listen on |
| `--port N` | `8080` | TCP port to listen on |
| `--idle-timeout SEC` | `5` | Seconds a kept-alive connection may sit idle before the server closes it |

### Required behaviour

1. Listen on `--host`:`--port`. On start, print one line: `serving <root> on http://<host>:<port>`.
   If the port is in use, exit with `error: port <port> already in use`.
2. Serve several clients at the same time. One client holding a connection open must not stop
   another client from being served.
3. Read a request: request line, header fields, empty line. Accept lines ending in CRLF; also
   accept a bare LF.
4. Methods: `GET` returns status line, headers and file body. `HEAD` returns exactly the same
   status line and headers as `GET` would, with no body.
5. Any other well-formed method (`POST`, `PUT`, `DELETE`, `OPTIONS`, ...) returns `405 Method Not Allowed`
   with an `Allow: GET, HEAD` header.
6. Versions: `HTTP/1.1` and `HTTP/1.0` are accepted. A well-formed version that is anything
   else (`HTTP/2.0`, `HTTP/3.0`, `HTTP/1.2`) returns `505 HTTP Version Not Supported`.
7. Return `400 Bad Request`, then close the connection, when:
   - the request line does not have exactly three parts, or the version is not of the form `HTTP/x.y`;
   - the request target does not start with `/`;
   - a header line has no colon, or has whitespace between the field name and the colon;
   - an `HTTP/1.1` request has no `Host` header, or more than one;
   - the request line plus headers exceed 8192 bytes.
8. Paths:
   - Percent-decode the path (`/my%20file.txt` is `my file.txt`). Ignore any query string (`?a=1`).
   - A path naming a directory serves `index.html` inside it if it exists, otherwise `404`.
     No directory listings.
   - A missing file returns `404 Not Found`.
   - **Path traversal protection.** No request may read a file outside `--root`. This includes
     `..` segments, percent-encoded dots and slashes (`%2e%2e`, `%2f`), and symbolic links
     inside the root that point outside it. All of these return `404` (do not reveal whether
     the file exists).
9. Every response has a status line with the version `HTTP/1.1`, and at least these headers:
   `Date`, `Server`, `Content-Length`, `Content-Type`, and `Connection` when the server is
   going to close the connection after this response.
10. `Content-Length` is the exact body length in bytes, for files and for error bodies.
    For `HEAD` it is the length the `GET` body would have.
11. `Content-Type` by file extension, case-insensitive. You write the table yourself:

    | Extension | Content-Type |
    |---|---|
    | `.html`, `.htm` | `text/html; charset=utf-8` |
    | `.css` | `text/css; charset=utf-8` |
    | `.js` | `text/javascript; charset=utf-8` |
    | `.json` | `application/json` |
    | `.txt` | `text/plain; charset=utf-8` |
    | `.png` | `image/png` |
    | `.jpg`, `.jpeg` | `image/jpeg` |
    | `.gif` | `image/gif` |
    | `.svg` | `image/svg+xml` |
    | `.ico` | `image/x-icon` |
    | `.pdf` | `application/pdf` |
    | anything else | `application/octet-stream` |

12. Error responses (400, 404, 405, 505) have a short `text/html; charset=utf-8` body that
    names the status, e.g. `<h1>404 Not Found</h1>`.
13. Connection persistence:
    - `HTTP/1.1` connections stay open after a response unless the request has
      `Connection: close`. Then the response carries `Connection: close` and the server
      closes after sending it.
    - `HTTP/1.0` connections close after one response, and the response carries `Connection: close`.
    - A connection with no new request for `--idle-timeout` seconds is closed by the server.
    - Two or more requests arriving in a single TCP segment (pipelining) are all answered, in order.
14. A request with a body (`Content-Length` present) has its body read and discarded, so the
    body is never mistaken for the next request.
15. Log one line per response to stdout:
    `<client-ip>:<client-port> "<request line>" <status> <body bytes sent>`.
16. `Ctrl-C` stops the server with no traceback and prints `stopped`.

### Example session

Set up a root:

```bash
mkdir -p ~/www/docs && cd ~/www
printf '<h1>hello</h1>\n' > index.html
printf 'plain text\n' > notes.txt
printf 'secret\n' > ~/secret.txt
python3 ~/AdoptXP/networking/build/http_server.py --root ~/www --port 8080
```

```text
serving /home/you/www on http://127.0.0.1:8080
```

In a second terminal:

```text
$ curl -v http://127.0.0.1:8080/
*   Trying 127.0.0.1:8080...
* Connected to 127.0.0.1 (127.0.0.1) port 8080
> GET / HTTP/1.1
> Host: 127.0.0.1:8080
> User-Agent: curl/8.x
> Accept: */*
>
< HTTP/1.1 200 OK
< Date: Thu, 10 Dec 2026 18:02:11 GMT
< Server: http_server.py
< Content-Length: 15
< Content-Type: text/html; charset=utf-8
<
<h1>hello</h1>
* Connection #0 to host 127.0.0.1 left intact
```

`left intact` means curl saw a kept-alive connection. Keep-alive across two requests: curl
must report reusing the connection for the second URL.

```text
$ curl -v http://127.0.0.1:8080/ http://127.0.0.1:8080/notes.txt 2>&1 | grep -E 'Re-using|reusing|< HTTP'
< HTTP/1.1 200 OK
* Re-using existing connection with host 127.0.0.1
< HTTP/1.1 200 OK
```

(curl's exact wording for connection reuse varies by version.)

By hand with `nc`:

```text
$ printf 'HEAD /notes.txt HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n' | nc 127.0.0.1 8080
HTTP/1.1 200 OK
Date: Thu, 10 Dec 2026 18:03:40 GMT
Server: http_server.py
Content-Length: 11
Content-Type: text/plain; charset=utf-8
Connection: close

$ printf 'DELETE / HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n' | nc 127.0.0.1 8080 | head -1
HTTP/1.1 405 Method Not Allowed
$ printf 'GET / HTTP/2.0\r\nHost: x\r\n\r\n' | nc 127.0.0.1 8080 | head -1
HTTP/1.1 505 HTTP Version Not Supported
$ printf 'GET / HTTP/1.1\r\n\r\n' | nc 127.0.0.1 8080 | head -1
HTTP/1.1 400 Bad Request
$ curl -s -o /dev/null -w '%{http_code}\n' --path-as-is http://127.0.0.1:8080/../secret.txt
404
$ curl -s -o /dev/null -w '%{http_code}\n' --path-as-is 'http://127.0.0.1:8080/%2e%2e/secret.txt'
404
```

Server log for the session above, shape only:

```text
127.0.0.1:51234 "GET / HTTP/1.1" 200 15
127.0.0.1:51236 "HEAD /notes.txt HTTP/1.1" 200 0
127.0.0.1:51238 "DELETE / HTTP/1.1" 405 34
```

### Edge cases

- `curl` without `--path-as-is` removes `..` itself before sending. Always use `--path-as-is`
  or `nc` for traversal tests.
- `ln -s ~/secret.txt ~/www/link.txt`, then `GET /link.txt` must return `404`.
- File names with spaces and non-ASCII characters (`%C3%A9.txt`).
- A zero-byte file: `200`, `Content-Length: 0`, no body.
- A large file (100 MB, `head -c 100M /dev/urandom > big.bin`): `curl -o out.bin` then `cmp`
  shows the files are identical, and server memory does not grow by 100 MB.
- A file that exists but cannot be read (`chmod 000`): return `404`; the server keeps running.
- The client disconnects mid-response (`curl` then `Ctrl-C` during the large file): the server logs it and keeps running.
- A client connects and sends nothing (`nc 127.0.0.1 8080` and wait): closed after `--idle-timeout`.
- A client sends half a request line and stops: also closed after `--idle-timeout`.
- Lower-case method `get`: methods are case-sensitive, so this is a method the server does not
  support. Decide between `400` and `405`, write the choice in the module docstring, and be consistent.
- Header field names are case-insensitive (`host:` and `HOST:` both count as `Host`).

### Allowed / banned modules

- Allowed: `socket`, `threading`, `selectors`, `os`, `pathlib`, `sys`, `argparse`, `time`,
  `email.utils` (for the `Date` value), `urllib.parse.unquote` (percent-decoding only), `signal`, `datetime`.
- Banned: `http.server`, `socketserver`, `http.client`, `wsgiref`, `mimetypes`, `asyncio`,
  any third-party package.

### References

- RFC 9112 (HTTP/1.1) section 2.1 message format, 2.2 message parsing, 3 request line,
  3.2 request target, 6.3 message body length, 9.3 persistence, 9.5 failures and timeouts, 9.6 tear-down.
- RFC 9110 (HTTP semantics) section 9.3.1 GET, 9.3.2 HEAD, 8.3 Content-Type, 8.6 Content-Length,
  7.2 Host, 7.6.1 Connection, 10.2.1 Allow, 6.6.1 Date, 15.3.1 (200), 15.5.1 (400), 15.5.5 (404),
  15.5.6 (405), 15.6.6 (505).
- `man 2 socket`, `man 2 accept`, `man 7 tcp`; Beej's guide chapters 5 and 6.
- Python docs: `socket` module (`settimeout`, `sendall`, `SO_REUSEADDR`).

### Done when

- [ ] `GET /` returns `index.html` with correct `Content-Length` and `Content-Type`; `curl -v` shows `200`.
- [ ] `404`, `405` (with `Allow`), `505` and every `400` case in behaviour 7 tested with `nc`.
- [ ] `HEAD` gives the same headers as `GET` and no body (`curl -I` and `nc`).
- [ ] Keep-alive: curl reuses one connection for two URLs; `Connection: close` closes it;
      `HTTP/1.0` closes it; an idle connection closes after `--idle-timeout` (time it).
- [ ] Two pipelined requests in one `printf | nc` both get answers, in order.
- [ ] All traversal tests return `404`: `..`, `%2e%2e`, `%2f`, symlink out of the root.
- [ ] Two clients at once: one idle `nc`, while `curl` still gets an answer immediately.
- [ ] 100 MB file round-trips byte-identical.
- [ ] A `tcpdump -i lo -A port 8080` capture shows your headers exactly as you meant them.

---

## 2 · dns_query.py

Phase 2. Goal: send a DNS query you built byte by byte over UDP, and decode the answer the way `dig` does.

### Interface

```text
python3 dns_query.py NAME [--type A|AAAA|CNAME|MX] [--server ADDR] [--port N]
                          [--timeout SEC] [--retries N] [--no-recurse]
```

| Option | Default | Meaning |
|---|---|---|
| `NAME` | required | Domain name to look up. A trailing dot is optional |
| `--type` | `A` | Query type. Case-insensitive |
| `--server ADDR` | first `nameserver` line in `/etc/resolv.conf` | IPv4 address of the resolver to ask |
| `--port N` | `53` | Resolver port |
| `--timeout SEC` | `2` | Seconds to wait for each reply |
| `--retries N` | `3` | Extra attempts after the first one times out |
| `--no-recurse` | off | Clear the "recursion desired" flag |

### Required behaviour

1. Build the query message yourself with `struct`: header, one question, class `IN`.
   Message ID is random for each run. Recursion desired is set unless `--no-recurse`.
2. Validate `NAME` before sending: each label 1 to 63 bytes, whole name at most 255 bytes in
   wire form, ASCII only. Violations exit with an `error:` line and send nothing.
3. Read the resolver from `/etc/resolv.conf` if `--server` is not given. If the file has no
   `nameserver` line, exit with `error: no nameserver in /etc/resolv.conf, use --server`.
4. Send over UDP. If no reply arrives within `--timeout`, send the same query again, up to
   `--retries` extra times. Print `;; timeout, retrying (2/3)` to stderr for each retry.
   After the last attempt, exit with status 2 and `error: no reply from <server> after <n> attempts`.
5. Ignore (do not crash on, do not accept) a datagram whose ID does not match the query, that
   is not a response, or that comes from a different address than the one queried. Keep waiting
   within the same timeout.
6. Parse the whole response: header, question section (and check it echoes your question),
   answer, authority and additional sections. Names anywhere in the message may be compressed;
   handle compression wherever it appears, including inside the RDATA of CNAME and MX records.
7. Reject a malformed response with `error: malformed response: <reason>` and exit status 3.
   This covers: message shorter than the header, a count that runs past the end of the
   message, a compression pointer that points outside the message, and a compression loop.
   It must never hang or raise a traceback.
8. Print the header summary, then each record from the answer section, in the order received.
   Print record types A, AAAA, CNAME and MX in full. For any other type in the answer, print
   its type number and RDATA length.
9. Print the response code by name: `NOERROR`, `FORMERR`, `SERVFAIL`, `NXDOMAIN`, `NOTIMP`, `REFUSED`.
   Exit status is 0 for `NOERROR` (even with zero answers) and 1 for any other code.
10. If the truncated (TC) flag is set, print `;; warning: response truncated` and still print
    what was received. TCP fallback is not required.
11. Print AAAA addresses in the standard compressed text form (`2606:2800:21f:cb07:6820:80da:af6b:8b2c`,
    `::1`, longest run of zero groups shortened). You write this formatting yourself.

### Example session

```text
$ python3 dns_query.py example.com
;; server 10.255.255.254#53  id 0x9c41  NOERROR  flags: qr rd ra  time 18 ms
;; question: example.com. IN A
;; answers: 2  authority: 0  additional: 0
example.com.            243     IN  A      23.192.228.80
example.com.            243     IN  A      23.192.228.84
```

```text
$ python3 dns_query.py www.github.com --type A
;; server 10.255.255.254#53  id 0x1f07  NOERROR  flags: qr rd ra  time 25 ms
;; question: www.github.com. IN A
;; answers: 2  authority: 0  additional: 0
www.github.com.         3600    IN  CNAME  github.com.
github.com.             60      IN  A      140.82.121.4
```

```text
$ python3 dns_query.py gmail.com --type MX
;; server 10.255.255.254#53  id 0x6a2e  NOERROR  flags: qr rd ra  time 31 ms
;; question: gmail.com. IN MX
;; answers: 5  authority: 0  additional: 0
gmail.com.              3600    IN  MX     5 gmail-smtp-in.l.google.com.
gmail.com.              3600    IN  MX     10 alt1.gmail-smtp-in.l.google.com.
...
```

```text
$ python3 dns_query.py does-not-exist.example.com; echo "exit $?"
;; server 10.255.255.254#53  id 0x33b0  NXDOMAIN  flags: qr rd ra  time 40 ms
;; question: does-not-exist.example.com. IN A
;; answers: 0  authority: 1  additional: 0
exit 1
```

```text
$ python3 dns_query.py example.com --server 192.0.2.1 --timeout 1 --retries 2; echo "exit $?"
;; timeout, retrying (1/2)
;; timeout, retrying (2/2)
error: no reply from 192.0.2.1 after 3 attempts
exit 2
```

Compare with `dig` (record order may differ, and TTLs count down between runs):

```bash
dig +noall +answer example.com A
dig +noall +answer www.github.com A
dig +noall +answer gmail.com MX
dig +noall +answer google.com AAAA
```

### Edge cases

- In WSL, `/etc/resolv.conf` usually points at a WSL-generated address. Test also with
  `--server 1.1.1.1` and `--server 8.8.8.8`, which compress names differently.
- `NAME` with and without a trailing dot gives the same result. The root name `.` is legal.
- A label of exactly 63 bytes is valid; 64 is an error. An empty label (`a..b`) is an error.
- `--type CNAME` on a name that has no CNAME: `NOERROR` with zero answers, exit 0.
- A response with records in the authority or additional sections must parse cleanly even
  though only the answer section is printed (try `--no-recurse` against `1.1.1.1` for a name
  it does not have cached, or `--server a.root-servers.net`'s address with `--no-recurse`).
- Mixed case in `NAME` (`ExAmPlE.CoM`): the answer still matches the question; comparison of names is case-insensitive.
- A port with nothing listening (`--server 127.0.0.1 --port 5999`): Linux may report the ICMP
  port unreachable as an error on the socket. Treat it like a timeout attempt, not a crash.
- Malformed responses: write a tiny fake resolver for testing (a separate script, `fake_dns.py`,
  allowed to use only `socket`) that replies with a hand-made bad packet: a pointer loop,
  a pointer past the end, an answer count larger than the records present. Each must give the
  `malformed response` error.

### Allowed / banned modules

- Allowed: `socket` (UDP send and receive only), `struct`, `secrets` or `random`, `time`,
  `argparse`, `sys`.
- Banned: `socket.getaddrinfo`, `socket.gethostbyname`, `socket.gethostbyname_ex`,
  `socket.gethostbyaddr`, `socket.inet_ntop` and `socket.inet_pton` (format addresses
  yourself), `ipaddress`, `dnspython` or any third-party package, `subprocess` (do not call `dig`).

### References

- RFC 1035 section 2.3.4 size limits, 3.2.2 TYPE values, 3.2.4 CLASS values, 3.3.1 CNAME RDATA,
  3.3.9 MX RDATA, 3.4.1 A RDATA, 4.1.1 header section format, 4.1.2 question section,
  4.1.3 resource record format, 4.1.4 message compression, 4.2.1 UDP usage.
- RFC 3596 section 2.1 AAAA record type, 2.2 AAAA data format.
- RFC 5952 (text representation of IPv6 addresses) section 4 for the compressed form.
- `man 5 resolv.conf`, `man 1 dig`.
- Kurose & Ross, section 2.4 (DNS); Wireshark DNS lab.

### Done when

- [ ] A capture of your query in Wireshark decodes as a valid DNS query with no warnings.
- [ ] `A` lookups match `dig` for `example.com` and `www.github.com` (CNAME chain shown).
- [ ] `AAAA` lookup matches `dig` for `google.com`, in compressed IPv6 form.
- [ ] `MX` lookup matches `dig` for `gmail.com`, preferences and exchanges.
- [ ] `NXDOMAIN` prints the code and exits 1.
- [ ] Timeout and retry work against an address with no resolver, with the right messages and exit 2.
- [ ] Every malformed packet from `fake_dns.py` gives `malformed response`, no hang, no traceback.
- [ ] Name validation rejects a 64-byte label and a 256-byte name before sending (no packet in `tcpdump`).

---

## 3 · chat_server

Phase 4. Goal: one line-based chat protocol, served three ways (threads, `selectors`, `asyncio`),
with identical behaviour from the client's point of view.

Files: `chat_server_v1.py` (threads), `chat_server_v2.py` (`selectors`), `chat_server_v3.py`
(`asyncio`), and optionally `chat_client.py`.

### Interface

```text
python3 chat_server_vN.py [--host ADDR] [--port N]
python3 chat_client.py [--host ADDR] [--port N]          (optional)
```

| Option | Default | Meaning |
|---|---|---|
| `--host ADDR` | `127.0.0.1` | Address to listen on (server) or connect to (client) |
| `--port N` | `9000` | TCP port |

### The protocol

Identical across all three versions. Every message in both directions is one line of UTF-8
text ending in `\n`. The server accepts `\r\n` from clients and strips the `\r`.
Lines from the server that are not chat messages start with `* `.

| Client sends | Server does |
|---|---|
| any line not starting with `/` | Sends `[<nick>] <text>` to every other connected client. Not echoed to the sender |
| empty line or only whitespace | Ignored, nothing sent |
| `/nick NAME` | Changes the nick. Replies `* you are now NAME`; all others get `* OLD is now NAME` |
| `/list` | Replies `* users: a, b, c` (all current nicks, sorted, case-insensitive order) |
| `/quit` | Replies `* bye`, closes the connection; all others get `* NAME left` |
| any other `/word` | Replies `* unknown command: /word` |

### Required behaviour

1. On connect, the client gets a nick `guestN`, where N starts at 1 and increases with each
   connection for the life of the server (never reused). It is sent `* welcome, you are guestN`,
   and every other client gets `* guestN joined`.
2. Nick rules: 1 to 16 characters from `A-Z a-z 0-9 _ -`, unique across connected clients
   ignoring case. Errors are sent only to the requester and change nothing:
   - `* nick must be 1-16 characters: letters, digits, _ or -`
   - `* nick NAME is taken`
   - `/nick` with no argument: `* usage: /nick NAME`
   - `/nick` with your own current nick: `* you are already NAME`
3. Commands are case-sensitive (`/NICK` is an unknown command). Extra text after `/list` or
   `/quit` is ignored.
4. A line longer than 1024 bytes (before the `\n`) is not broadcast. The sender gets
   `* line too long (max 1024 bytes)`, and the rest of that line up to the next `\n` is discarded.
5. Bytes that are not valid UTF-8 are replaced (U+FFFD) and the line is still handled.
6. A client that disconnects without `/quit` (killed `nc`, closed terminal, `Ctrl-C`) is
   treated like `/quit` for everyone else: they get `* NAME left`. The server keeps running.
7. Data arriving in pieces (half a line now, the rest later) or several lines in one segment
   must be handled as lines, never as segments.
8. Messages from one sender reach each receiver in the order they were sent.
9. One client that connects and sends nothing must not delay anyone else.
10. Server log to stdout, one line per event: `+ 127.0.0.1:51234 guest1`, `- 127.0.0.1:51234 alice`,
    `~ guest2 -> bob`. Chat text is not logged.
11. `Ctrl-C` on the server sends `* server shutting down` to every client, closes all
    connections, and exits with status 0 and no traceback.
12. Optional client: reads lines from stdin and sends them; prints lines from the server as they
    arrive, while the user is typing; exits when the server closes the connection or on `Ctrl-D`.

### Example session

Start one version, then open three terminals with `nc`:

```bash
python3 chat_server_v1.py --port 9000
nc 127.0.0.1 9000     # terminal A
nc 127.0.0.1 9000     # terminal B
nc 127.0.0.1 9000     # terminal C
```

Lines you type are marked `>`. Terminal A:

```text
* welcome, you are guest1
* guest2 joined
* guest3 joined
> /nick alice
* you are now alice
* guest2 is now bob
> hi all
[bob] hi alice
> /list
* users: alice, bob, guest3
* guest3 left
> /quit
* bye
```

Terminal B:

```text
* welcome, you are guest2
* guest3 joined
* guest1 is now alice
> /nick ALICE
* nick ALICE is taken
> /nick bob
* you are now bob
[alice] hi all
> hi alice
* guest3 left
* alice left
```

Terminal C (closed with `Ctrl-C` after reading):

```text
* welcome, you are guest3
* guest1 is now alice
* guest2 is now bob
[alice] hi all
[bob] hi alice
^C
```

Server:

```text
listening on 127.0.0.1:9000 (threads)
+ 127.0.0.1:51234 guest1
+ 127.0.0.1:51236 guest2
+ 127.0.0.1:51238 guest3
~ guest1 -> alice
~ guest2 -> bob
- 127.0.0.1:51238 guest3
- 127.0.0.1:51234 alice
```

### Identical-behaviour test

Run the same scripted session against v1, v2 and v3. The output each client sees must be
byte-for-byte the same across versions (only the server's first log line names the version).
Write the steps down once in `labs/` and reuse them. A scripted client side, for example:

```bash
( printf '/nick alice\n'; sleep 1; printf 'hi all\n/list\n'; sleep 2; printf '/quit\n' ) | nc 127.0.0.1 9000 > a.out
```

Then `diff` the `.out` files from each version.

### Edge cases

- Message from a client with only itself connected: nothing is sent anywhere, no error.
- Partial lines: `printf 'hel' | nc -q 5 ...` then the rest later from a second `printf` in the
  same connection (use a FIFO or the optional client) must arrive as one message `hello`.
- Several lines in one write: `printf 'a\nb\nc\n' | nc -q 1 127.0.0.1 9000` gives three messages, in order.
- A 2000-byte line: `python3 -c "print('x'*2000)" | nc -q 1 127.0.0.1 9000` gets the
  too-long reply; the next normal line works.
- 50 clients connecting at once (a loop of background `nc` processes) and leaving: the server
  stays up, `/list` from a remaining client is correct.
- A client that stops reading (suspend `nc` with `Ctrl-Z`) while others chat for a while:
  record what happens to the others in each version. v2 and v3 must not freeze; write down
  what v1 does and why.
- Restart the server immediately after `Ctrl-C`: it must bind again without `address already in use`.

### Allowed / banned modules

- All versions: `socket`, `argparse`, `sys`, `signal`, `time`. Banned in all: `socketserver`,
  any third-party package.
- v1: `threading` allowed. `selectors`, `select`, `asyncio` banned.
- v2: `selectors` allowed. `threading`, `asyncio`, `concurrent.futures` banned. One thread only.
- v3: `asyncio` allowed (streams or protocols, your choice). `threading`, `selectors`, `select` banned in your code.
- Client: anything above.

### References

- `man 2 select`, `man 7 epoll`, `man 7 socket` (`SO_REUSEADDR`), `man 2 recv` (what a return of zero bytes means).
- Python docs: `threading`, `selectors`, `asyncio` streams.
- RFC 9293 section 3.6 closing a connection (what the server sees on a clean close vs a reset).
- Beej's guide, the chapter on slightly advanced techniques (`poll` and `select`).

### Done when

- [ ] v1 passes the three-`nc` session above exactly.
- [ ] v1 handles abrupt disconnects, partial lines, long lines and 50 clients.
- [ ] v2 passes the same session; its client outputs `diff` clean against v1.
- [ ] v3 passes the same session; its client outputs `diff` clean against v1.
- [ ] `ss -tanp | grep 9000` shows the expected ESTABLISHED sockets during the test and none
      after all clients leave.
- [ ] A note in `notes/` comparing the three: what blocks where, and the suspended-client result.

---

## 4 · udp_reliable.py

Phase 4. Goal: transfer a file correctly over UDP on a lossy path, first with stop-and-wait,
then with Go-Back-N.

### Interface

```text
python3 udp_reliable.py recv --port N --out FILE [--loss PCT] [--seed N] [--verbose]
python3 udp_reliable.py send --to HOST:PORT --file FILE [--mode stopwait|gbn]
                             [--window N] [--timeout MS] [--loss PCT] [--seed N] [--verbose]
```

| Option | Default | Meaning |
|---|---|---|
| `--port N` | required (recv) | UDP port the receiver listens on |
| `--out FILE` | required (recv) | Where the received file is written |
| `--to HOST:PORT` | required (send) | Receiver address |
| `--file FILE` | required (send) | File to send |
| `--mode` | `stopwait` | `stopwait` or `gbn`. The receiver must work with both without being told |
| `--window N` | `8` | Go-Back-N window size, 1 to 256. Ignored for `stopwait` |
| `--timeout MS` | `200` | Retransmission timeout in milliseconds |
| `--loss PCT` | `0` | Drop this percentage of this side's outgoing packets on purpose, 0 to 90 |
| `--seed N` | none | Seed for the loss decision, so a lossy run can be repeated exactly |
| `--verbose` | off | Print one line per packet event |

### Required behaviour

1. You design the packet format. Document it at the top of the file: every field, its size,
   byte order and meaning. Build and parse it with `struct`. Data payload at most 1024 bytes
   per packet.
2. Every data packet carries a sequence number; the receiver acknowledges with ACK packets.
   The file must arrive complete, in order, with no duplicates, whatever is lost.
3. Stop-and-wait: at most one unacknowledged data packet at a time. On timeout, resend it.
4. Go-Back-N: at most `--window` unacknowledged data packets at a time. ACKs are cumulative.
   On timeout, every unacknowledged packet is resent. The receiver accepts only the next
   in-order packet and discards anything else, re-acknowledging what it has.
5. `--loss` applies inside the program to every packet that side sends (data, ACKs, and
   end-of-transfer packets). A dropped packet is never handed to the socket. Both sides can
   have `--loss` at the same time.
6. Sequence numbers must work for files larger than the sequence space your format allows
   (if your field wraps, the transfer still works).
7. End of transfer: both sides must know the transfer is over, even when the last packets
   or their ACKs are lost. The receiver writes the file, prints its summary and exits 0.
   The sender prints its summary and exits 0 only after it knows the receiver has everything.
8. If the sender gets no ACK at all for 10 timeouts in a row, it gives up: exit 2 with
   `error: receiver not responding`. The receiver gives up after 30 seconds with no packets
   once a transfer has started (exit 2, partial file removed).
9. The receiver ignores packets from any address other than the first sender of the transfer.
10. A zero-byte file transfers correctly.
11. Summary lines (stdout), sender:
    `sent <bytes> bytes in <s> s (<KiB/s> KiB/s), packets <n>, retransmissions <r>, timeouts <t>, dropped by --loss <d>`.
    Receiver: `received <bytes> bytes, packets <n>, duplicates/out-of-order <k>, dropped by --loss <d>`.
12. `--verbose` lines, one per event, for example `send DATA seq=41`, `drop DATA seq=42 (loss)`,
    `recv ACK 41`, `timeout, resend from seq=42`. Format is yours; keep it greppable.

### Example session

```bash
head -c 5M /dev/urandom > /tmp/in.bin
python3 udp_reliable.py recv --port 9100 --out /tmp/out.bin --loss 10 --seed 1     # terminal A
python3 udp_reliable.py send --to 127.0.0.1:9100 --file /tmp/in.bin --mode gbn \
    --window 16 --loss 10 --seed 2                                                # terminal B
sha256sum /tmp/in.bin /tmp/out.bin
```

Terminal A:

```text
listening on 0.0.0.0:9100
transfer from 127.0.0.1:40112
received 5242880 bytes, packets 6105, duplicates/out-of-order 838, dropped by --loss 612
```

Terminal B:

```text
sending /tmp/in.bin (5242880 bytes) to 127.0.0.1:9100, gbn window 16, timeout 200 ms
sent 5242880 bytes in 9.84 s (520.3 KiB/s), packets 7421, retransmissions 2301, timeouts 312, dropped by --loss 744
```

```text
$ sha256sum /tmp/in.bin /tmp/out.bin
3f1c...e09a  /tmp/in.bin
3f1c...e09a  /tmp/out.bin
```

The two hashes must be identical. Numbers above are only a shape.

### Edge cases

- Loss of the very first data packet, and of the very last one (use `--verbose` and a seed that does it).
- Loss of every ACK for a while (receiver `--loss 50`, sender `--loss 0`).
- Window 1 in `gbn` mode must behave like stop-and-wait.
- File size an exact multiple of the payload size, and one byte more.
- A file large enough to wrap your sequence numbers (if your field is 16 bits with 1024-byte
  payloads, that is over 64 MiB).
- Sender started before the receiver: it retries and either succeeds once the receiver starts
  or gives up per behaviour 8.
- Receiver killed mid-transfer: sender gives up with exit 2, no traceback.
- `--loss 0` and `--loss 90` are valid; `--loss 91` and `--loss -1` are rejected.

### Allowed / banned modules

- Allowed: `socket` (UDP), `struct`, `random`, `time`, `select` or `selectors`, `argparse`,
  `sys`, `os`, `hashlib` (optional extra check), `zlib` (optional checksum).
- Banned: TCP sockets for any part of the transfer, `asyncio`, `threading` (single thread per side), any third-party package.

### References

- RFC 768 (UDP), the whole document (three pages).
- RFC 1350 (TFTP) section 2 and 6: a real stop-and-wait protocol over UDP and how it ends a transfer.
- RFC 6298 section 2 and 5: how TCP chooses and manages its retransmission timeout (for comparison with your fixed `--timeout`).
- Kurose & Ross section 3.4: principles of reliable data transfer (rdt 3.0, Go-Back-N, selective repeat).
- `man 7 udp`.

### Done when

- [ ] Packet format documented in the module docstring.
- [ ] Stop-and-wait: `sha256sum` matches at `--loss 0`, `10` and `30` on both sides.
- [ ] Go-Back-N: `sha256sum` matches at `--loss 0`, `10` and `30` on both sides, windows 1, 8 and 64.
- [ ] Zero-byte file and a sequence-wrapping file both match.
- [ ] Give-up paths: receiver never started; receiver killed mid-transfer.
- [ ] A table in `notes/` of throughput for stop-and-wait vs Go-Back-N at window 8 and 64,
      loss 0 and 10, on a 10 MB file, with one paragraph explaining the numbers.
- [ ] Stretch, if `sudo modprobe sch_netem` works: repeat the table with
      `tc qdisc add dev lo root netem delay 20ms` (and `del` afterwards), where the window matters much more.

---

## 5 · port_scanner.py

Phase 4. Goal: a concurrent TCP connect scanner for your own machine and your own lab namespaces.

### Hard rule

**The program scans only these targets and refuses everything else:**

- `127.0.0.1`
- `::1`
- an IPv4 address inside one of the lab subnets you created in your own network namespaces,
  listed in a constant `LAB_SUBNETS` near the top of the file (for example `10.0.1.0/24`,
  `10.0.2.0/24`). Every entry in `LAB_SUBNETS` must be inside `10.0.0.0/8`; if one is not,
  the program refuses to start.

The check happens before any socket is created. There is no option, environment variable or
flag that turns it off. Host names are refused (including `localhost`); only literal addresses
are accepted, so no DNS lookup ever decides the target. Scanning machines you do not own or
administer can be illegal and is against the rules of most networks, including home ISPs and
cloud providers. Keep this rule in the code even after the phase is over.

### Interface

```text
python3 port_scanner.py TARGET [--ports SPEC] [--timeout SEC] [--workers N] [--all]
```

| Option | Default | Meaning |
|---|---|---|
| `TARGET` | required | `127.0.0.1`, `::1`, or an address in `LAB_SUBNETS` |
| `--ports SPEC` | `1-1024` | Comma-separated ports and ranges, e.g. `22,80,8000-8100` |
| `--timeout SEC` | `0.5` | Connect timeout per port |
| `--workers N` | `100` | Maximum connection attempts in progress at once, 1 to 1000 |
| `--all` | off | Also list closed and filtered ports |

### Required behaviour

1. Validate `TARGET` against the hard rule. On refusal, print
   `refused: <target> is not an allowed target (127.0.0.1, ::1, or LAB_SUBNETS)` to stderr
   and exit 2.
2. Parse `--ports`: ports 1 to 65535, ranges inclusive, duplicates removed, scanned set
   reported in ascending order. Bad specs (`0`, `70000`, `90-80`, `abc`, empty) exit with an `error:` line.
3. For each port, attempt a full TCP connection (the 3-way handshake) and classify it:
   - `open`: the connection completed;
   - `closed`: the target actively refused it;
   - `filtered`: no answer within `--timeout`.
   Close every opened connection straight away. Send no data.
4. At most `--workers` attempts run at the same time. The total time for 1024 ports with
   default settings on `127.0.0.1` must be under 5 seconds.
5. Service names come from `/etc/services`, read and parsed by your program (TCP entries
   only; aliases ignored). Ports with no entry show `unknown`. If the file is missing, all
   names are `unknown` and the scan still runs.
6. Output: a header line, a table sorted by port, and a summary line (see the example). Without
   `--all`, only open ports appear in the table.
7. `Ctrl-C` stops the scan, prints the results found so far and `interrupted`, exits 130.
8. Uses no raw sockets and needs no `sudo`.

### Example session

```text
$ python3 -m http.server 8000 --bind 127.0.0.1 &      # something to find
$ python3 port_scanner.py 127.0.0.1 --ports 1-1024,8000
scanning 127.0.0.1: 1025 ports, 100 workers, timeout 0.5 s
PORT       STATE    SERVICE
22/tcp     open     ssh
631/tcp    open     ipp
8000/tcp   open     irdmi
done: 1025 ports in 0.41 s, 3 open, 1022 closed, 0 filtered
```

(Using `http.server` as a target here is fine; it is banned only inside your own server code.
Service names come from your `/etc/services`, so yours may differ.)

```text
$ python3 port_scanner.py 8.8.8.8; echo "exit $?"
refused: 8.8.8.8 is not an allowed target (127.0.0.1, ::1, or LAB_SUBNETS)
exit 2
$ python3 port_scanner.py localhost; echo "exit $?"
refused: localhost is not an allowed target (127.0.0.1, ::1, or LAB_SUBNETS)
exit 2
```

In a phase 5 namespace lab (`ns2` runs `nc -lk 10.0.1.2 7000`; a filter in `ns2` drops port 7001):

```text
$ sudo ip netns exec ns1 python3 port_scanner.py 10.0.1.2 --ports 6999-7001 --all
scanning 10.0.1.2: 3 ports, 100 workers, timeout 0.5 s
PORT       STATE    SERVICE
6999/tcp   closed   unknown
7000/tcp   open     afs3-fileserver
7001/tcp   filtered afs3-callback
done: 3 ports in 0.51 s, 1 open, 1 closed, 1 filtered
```

### Edge cases

- `::1` works (servers listening on `::` or `::1` are found; one listening only on
  `127.0.0.1` is reported closed on `::1`).
- `127.0.0.2` is refused (only `127.0.0.1` is on the list).
- An address inside `10.0.0.0/8` but not in `LAB_SUBNETS` (e.g. `10.99.0.1`) is refused.
- WSL's own `eth0` address (often `172.x`) and the Windows host address are refused.
- `--workers 1` still finishes, just slower; `--workers 5000` is rejected.
- A full `1-65535` scan of `127.0.0.1` completes without running out of file descriptors
  (`ulimit -n` is often 1024; your `--workers` limit is what keeps you under it).
- Leading zeros or junk in `TARGET` (`127.000.0.1`, `127.0.0.1x`) are refused.

### Allowed / banned modules

- Allowed: `socket` (TCP connect only), `concurrent.futures`, `threading`, `selectors`,
  `asyncio` (pick one concurrency model), `ipaddress` (for target checking only), `errno`,
  `time`, `argparse`, `sys`.
- Banned: `socket.getservbyport` and `socket.getservbyname` (parse `/etc/services` yourself),
  `socket.getaddrinfo` on anything but the literal target, raw sockets, `subprocess`,
  `nmap` or any third-party package.

### References

- RFC 9293 section 3.5 establishing a connection, 3.5.2 reset generation (why a closed port answers).
- RFC 6335 section 6 port number ranges.
- RFC 1122 section 3.2.1.3 addressing (the 127 loopback block); RFC 4291 section 2.5.3 the IPv6 loopback address.
- RFC 1918 section 3 private address space (why your lab subnets are under `10.0.0.0/8`).
- `man 5 services`, `man 2 connect` (`ECONNREFUSED`, `ETIMEDOUT`, `EINPROGRESS`), `man 7 tcp`.

### Done when

- [ ] Every refusal case in "Edge cases" is refused with exit 2, and no packet appears in
      `sudo tcpdump -i any` for it.
- [ ] `--ports` parsing covers all valid and invalid forms listed.
- [ ] Scan of `127.0.0.1` finds every listener shown by `ss -tln` on `127.0.0.1` and `0.0.0.0`, and nothing else.
- [ ] Service names match `grep -w <port>/tcp /etc/services`.
- [ ] 1024 ports in under 5 s; full 65535 scan completes.
- [ ] Namespace scan shows open, closed and filtered correctly; a capture shows SYN / SYN-ACK / ACK
      for open, SYN / RST for closed, SYN alone for filtered.

---

## 6 · subnet.py

Phase 5. Goal: an IPv4 CIDR calculator written without `ipaddress`, checked against `ipaddress` by tests.

Files: `subnet.py` and `test_subnet.py`.

### Interface

```text
python3 subnet.py info ADDR/PREFIX
python3 subnet.py contains NETWORK/PREFIX ADDR
python3 subnet.py split NETWORK/PREFIX N
python3 -m unittest test_subnet -v
```

| Command | Meaning |
|---|---|
| `info ADDR/PREFIX` | Show every property of the subnet that contains `ADDR` |
| `contains NET/PREFIX ADDR` | Say whether `ADDR` is in the subnet. Exit 0 if yes, 1 if no |
| `split NET/PREFIX N` | Divide the subnet into `N` equal subnets and list them |

`PREFIX` may also be given as a dotted netmask: `192.168.10.77/255.255.255.192`.

### Required behaviour

1. Parse dotted-quad IPv4 addresses yourself: exactly four decimal octets, each 0 to 255,
   no leading zeros (except `0` itself), no spaces, no signs. Prefix 0 to 32. A dotted netmask
   must be contiguous ones followed by zeros (`255.0.255.0` is invalid). Invalid input exits 2
   with an `error:` line naming the bad part.
2. `info` prints, in this order and layout: address, network (with prefix), netmask, wildcard,
   broadcast, first host, last host, hosts (count of usable addresses).
3. Host bits set in the input are allowed for `info` and `contains` (the network is derived).
   For `split`, host bits set is an error: `error: 192.168.1.5/24 has host bits set, did you mean 192.168.1.0/24?`
4. Prefix /0 to /30: usual rules; usable hosts exclude the network and broadcast addresses.
5. Prefix /31 (point-to-point link): no broadcast (print `none`), both addresses are usable,
   hosts = 2.
6. Prefix /32 (single host): no broadcast (`none`), first host = last host = the address, hosts = 1.
7. `contains` prints `yes: 10.0.5.7 is in 10.0.4.0/23` or `no: 10.0.6.1 is not in 10.0.4.0/23`.
8. `split` accepts `N` as a power of two from 1 up to the largest the prefix allows (the new
   prefix may not exceed /32). Otherwise exit 2 with `error: N must be a power of two` or
   `error: cannot split /30 into 8 subnets (max 4)`. Output is one line per subnet in address order:
   network/prefix, first host, last host, broadcast, hosts.
9. `subnet.py` must be importable without side effects, so the tests can call its functions
   directly. You choose the function names; the CLI is a thin layer over them.
10. `test_subnet.py` uses `unittest` and checks your results against `ipaddress`:
    - fixed cases: every row in the example tables below, plus /0, /1, /8, /16, /24, /30, /31, /32;
    - a randomised test with a fixed seed: at least 1000 random addresses with random prefixes
      0 to 32, comparing network, netmask, wildcard (`hostmask`), broadcast, first and last host,
      and host count;
    - `contains`: at least 1000 random (network, address) pairs;
    - `split`: random networks and valid N, compared with `ipaddress`'s `subnets()`;
    - invalid input: every rejected form in behaviour 1 raises your error, not a crash.
    `ipaddress` treats /31 and /32 in its own way; read its docs for `hosts()` and decide what
    "matches" means there, then write that decision in a comment in the test file.

### Example session

```text
$ python3 subnet.py info 192.168.10.77/26
address      192.168.10.77
network      192.168.10.64/26
netmask      255.255.255.192
wildcard     0.0.0.63
broadcast    192.168.10.127
first host   192.168.10.65
last host    192.168.10.126
hosts        62
```

```text
$ python3 subnet.py info 10.0.0.6/31
address      10.0.0.6
network      10.0.0.6/31
netmask      255.255.255.254
wildcard     0.0.0.1
broadcast    none
first host   10.0.0.6
last host    10.0.0.7
hosts        2
```

```text
$ python3 subnet.py info 172.16.5.4/32
address      172.16.5.4
network      172.16.5.4/32
netmask      255.255.255.255
wildcard     0.0.0.0
broadcast    none
first host   172.16.5.4
last host    172.16.5.4
hosts        1
```

```text
$ python3 subnet.py contains 10.0.4.0/23 10.0.5.7; echo "exit $?"
yes: 10.0.5.7 is in 10.0.4.0/23
exit 0
$ python3 subnet.py contains 10.0.4.0/23 10.0.6.1; echo "exit $?"
no: 10.0.6.1 is not in 10.0.4.0/23
exit 1
```

```text
$ python3 subnet.py split 192.168.1.0/24 4
192.168.1.0/26     192.168.1.1     - 192.168.1.62     broadcast 192.168.1.63     hosts 62
192.168.1.64/26    192.168.1.65    - 192.168.1.126    broadcast 192.168.1.127    hosts 62
192.168.1.128/26   192.168.1.129   - 192.168.1.190    broadcast 192.168.1.191    hosts 62
192.168.1.192/26   192.168.1.193   - 192.168.1.254    broadcast 192.168.1.255    hosts 62
```

```text
$ python3 -m unittest test_subnet -v
test_contains_random ... ok
test_fixed_cases ... ok
test_info_random ... ok
test_invalid_input ... ok
test_split_random ... ok
----------------------------------------------------------------------
Ran 5 tests in 0.214s

OK
```

### Edge cases

- `0.0.0.0/0`: network `0.0.0.0/0`, broadcast `255.255.255.255`, hosts 4294967294.
- `255.255.255.255/32` and `0.0.0.0/32`.
- `split X/32 1` is valid (one subnet, itself). `split X/31 2` gives two /32s.
- `split 10.0.0.0/8 65536` works and prints 65536 lines without being slow (under 2 s).
- Invalid: `256.1.1.1/24`, `1.2.3/24`, `1.2.3.4.5/24`, `01.2.3.4/24`, `1.2.3.4/33`,
  `1.2.3.4/-1`, `1.2.3.4`, `1.2.3.4/`, ` 1.2.3.4/24`, `1.2.3.4/255.0.255.0`.

### Allowed / banned modules

- `subnet.py` allowed: `argparse`, `sys`, `re`.
- `subnet.py` banned: `ipaddress`, `socket` (including `inet_aton`, `inet_ntoa`, `inet_pton`),
  `struct`, any third-party package.
- `test_subnet.py` allowed: `unittest`, `random`, `ipaddress`, and `subnet`.

### References

- RFC 4632 section 3.1 basic concept and prefix notation.
- RFC 3021 section 2.1 addressing and 2.2 broadcast and network addresses (/31 links).
- RFC 1918 section 3 private address space.
- RFC 1122 section 3.2.1.3 addressing (special addresses).
- Python docs: `ipaddress` (`IPv4Network`, `hosts()`, `subnets()`, `strict=False`) for the tests only.

### Done when

- [ ] `info` matches the three examples exactly.
- [ ] /31 and /32 rules implemented and documented in the test file comment.
- [ ] `contains` and `split` match the examples, with correct exit codes.
- [ ] Every invalid input in "Edge cases" exits 2 with an `error:` line.
- [ ] `python3 -m unittest test_subnet -v` passes, including the 1000-case random tests.
- [ ] Without the tool: answer 10 subnet questions from `questions.md` on paper in under 5
      minutes, then check them with `subnet.py`.

---

## 7 · traceroute.py

Phase 5. Goal: discover the routers on the path to a host by sending UDP probes with rising
TTL and reading the ICMP errors they cause.

### Interface

```text
sudo python3 traceroute.py HOST [-m MAX_HOPS] [-q PROBES] [-w WAIT] [-p PORT] [-n]
```

| Option | Default | Meaning |
|---|---|---|
| `HOST` | required | IPv4 address or host name |
| `-m MAX_HOPS` | `30` | Highest TTL to try, 1 to 255 |
| `-q PROBES` | `3` | Probes per hop, 1 to 10 |
| `-w WAIT` | `3` | Seconds to wait for each probe's reply |
| `-p PORT` | as in `man traceroute` for UDP mode | Base destination port; see the man page for how the system tool varies it per probe, and do the same |
| `-n` | off | Do not look up names for hop addresses |

### Required behaviour

1. IPv4 only. Resolve `HOST` once at start. If it cannot be resolved, exit 2 with
   `error: cannot resolve HOST`.
2. Needs root for the raw ICMP socket. Without it, exit 1 with
   `error: raw socket needs root, run with sudo` (no traceback).
3. Header line: `traceroute to HOST (ADDR), MAX_HOPS hops max, PROBES probes per hop`.
4. For each TTL from 1 to `MAX_HOPS`, send `PROBES` UDP probes with that TTL. Each probe
   gets a destination port that identifies it.
5. Receive ICMP on a raw socket. Count a reply only if it is a Time Exceeded (in transit) or
   a Destination Unreachable, and it was caused by one of your own probes. Match each reply
   to its exact probe. Ignore all other ICMP (other programs' pings, other traceroutes).
6. Per hop, print one line: hop number, then for each probe the responding address (and name
   unless `-n`) followed by its round-trip time in ms with three decimals, or `*` if no reply
   within `WAIT`. Print the address again only when it differs from the previous probe's
   address on that line.
7. Stop after the hop where the destination itself answers with Port Unreachable. Other
   Destination Unreachable codes print a marker after the RTT, as the system tool does
   (`!H` host, `!N` network, `!P` protocol, `!X` administratively prohibited), and also end the trace.
8. If `MAX_HOPS` is reached without hearing from the destination, stop there; exit 0.
9. Reverse names (unless `-n`) are looked up once per address and cached. A failed lookup
   prints the address on its own.
10. `Ctrl-C` stops cleanly, prints `interrupted`, exits 130.

### Example session

Lab first, because it is deterministic: phase 5 lab 3, with `ns1` (10.0.1.2) behind a
router namespace (10.0.1.1 / 10.0.2.1) and `ns3` at 10.0.2.2.

```text
$ sudo ip netns exec ns1 python3 traceroute.py -n 10.0.2.2
traceroute to 10.0.2.2 (10.0.2.2), 30 hops max, 3 probes per hop
 1  10.0.1.1  0.081 ms  0.042 ms  0.039 ms
 2  10.0.2.2  0.077 ms  0.051 ms  0.049 ms
$ sudo ip netns exec ns1 traceroute -n 10.0.2.2
traceroute to 10.0.2.2 (10.0.2.2), 30 hops max, 60 byte packets
 1  10.0.1.1  0.064 ms  0.020 ms  0.018 ms
 2  10.0.2.2  0.040 ms  0.024 ms  0.023 ms
```

Then the internet (your hops will differ; many will be `*`):

```text
$ sudo python3 traceroute.py example.com
traceroute to example.com (23.192.228.80), 30 hops max, 3 probes per hop
 1  DESKTOP-X.mshome.net (172.28.80.1)  0.402 ms  0.311 ms  0.290 ms
 2  192.168.1.1  2.114 ms  1.982 ms  2.040 ms
 3  * * *
 4  100.64.0.1  9.877 ms  10.120 ms  9.903 ms
 5  ae-1.core.example-isp.net (203.0.113.9)  12.441 ms 203.0.113.13  12.902 ms  12.600 ms
 ...
14  23.192.228.80  31.204 ms  30.877 ms  31.010 ms
```

```text
$ python3 traceroute.py example.com; echo "exit $?"
error: raw socket needs root, run with sudo
exit 1
```

### Edge cases

- In WSL2 with NAT networking, hop 1 is the Windows host's virtual adapter. With mirrored
  networking it may differ. Write down which mode you have (`wslinfo --networking-mode` or
  `.wslconfig`) next to your results.
- Routers that never send Time Exceeded: a line of `* * *`, then the trace continues.
- Destinations that drop UDP to high ports: no Port Unreachable ever arrives, so the trace runs
  to `MAX_HOPS`. That is correct behaviour, not a bug.
- Two different routers answering probes of the same hop (load balancing): both addresses on
  one line, as in hop 5 above.
- Run `ping 1.1.1.1` and a second `traceroute.py` in parallel: neither the pings' replies nor
  the other trace's ICMP may be printed as your hops.
- `-m 1`, `-q 1`, `-w 0.5` all work. `-m 0`, `-m 256`, `-q 0` are rejected.
- `HOST` given as an address skips name resolution for the target.
- Late replies (arriving after `WAIT` for that probe) are not counted for any other probe.

### Allowed / banned modules

- Allowed: `socket` (a UDP socket for sending and a raw ICMP socket for receiving;
  `getaddrinfo` / `gethostbyname` for the target, `gethostbyaddr` for hop names), `struct`,
  `select` or `selectors`, `time`, `os`, `argparse`, `sys`, `errno`.
- Banned: `subprocess` (do not call the system `traceroute` or `ping`), `scapy` or any
  third-party package, sending ICMP probes instead of UDP (that is a different mode; try it as a stretch).

### References

- RFC 791 section 3.1 Internet header format (TTL, protocol, header length).
- RFC 792, the "Time Exceeded Message" and "Destination Unreachable Message" descriptions:
  types, codes, and what part of the original datagram an ICMP error carries.
- RFC 1122 section 3.2.1.7 time-to-live, 3.2.2.1 destination unreachable, 3.2.2.4 time exceeded.
- RFC 768 (UDP header).
- `man 8 traceroute` (UDP method, default ports, output markers), `man 7 raw`, `man 7 icmp`, `man 7 ip` (`IP_TTL`).
- Kurose & Ross section 5.6 (ICMP) and the Wireshark ICMP lab.

### Done when

- [ ] Root check message works without `sudo`.
- [ ] Namespace lab trace matches the system `traceroute -n` hop for hop.
- [ ] Internet trace to two hosts: the hop addresses agree with `traceroute -n` for every hop
      that answers in both (RTTs will differ).
- [ ] `*` for silent hops; trace ends at Port Unreachable; runs to `MAX_HOPS` when the destination stays silent.
- [ ] Unrelated ICMP (parallel `ping`, parallel trace) never appears in the output.
- [ ] A capture in Wireshark shows your probes' TTLs rising and each ICMP reply quoting the probe it answers.
