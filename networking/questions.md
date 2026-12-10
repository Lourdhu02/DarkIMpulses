# Networking · question bank

1. Answer out loud in 2 minutes, with a drawing, before you open the answer.
2. Pass only if you covered the key points. Close enough is a fail.
3. After a pass, review again after 1, 3, 7, 14, 30, 60 days (Step 1 to 6).
4. A fail resets the question to Step 1 (review tomorrow).

## Tracking

| ID | Question (short) | Next review | Step |
|---|---|---|---|
| N01 | URL journey, end to end | | |
| N02 | Layers and encapsulation | | |
| N03 | Addresses at each layer | | |
| N04 | Four parts of latency | | |
| N05 | Latency vs bandwidth | | |
| N06 | Transfer time and BDP (numeric) | | |
| N07 | RTTs before the first byte (numeric) | | |
| N08 | Anatomy of an HTTP/1.1 request | | |
| N09 | Safe and idempotent methods | | |
| N10 | PUT vs PATCH vs POST | | |
| N11 | Status codes that matter | | |
| N12 | 301 vs 302 vs 303 vs 307 vs 308 | | |
| N13 | Keep-alive and persistent connections | | |
| N14 | HTTP caching, ETag, 304 | | |
| N15 | Cookie attributes | | |
| N16 | Cookies vs tokens | | |
| N17 | CORS and preflight | | |
| N18 | REST vs RPC | | |
| N19 | HTTP/1.1 vs 2 vs 3 | | |
| N20 | Head-of-line blocking, HTTP vs TCP | | |
| N21 | DNS resolution, step by step | | |
| N22 | DNS record types | | |
| N23 | DNS TTL and caching | | |
| N24 | WebSocket vs SSE for token streaming | | |
| N25 | WebSocket opening handshake | | |
| N26 | gRPC | | |
| N27 | Symmetric vs asymmetric crypto | | |
| N28 | TLS 1.3 handshake | | |
| N29 | What a certificate proves | | |
| N30 | Certificate chain validation | | |
| N31 | TLS 1.3 resumption and 0-RTT | | |
| N32 | SNI | | |
| N33 | mTLS | | |
| N34 | HSTS | | |
| N35 | TCP vs UDP | | |
| N36 | Why HTTP/3 runs on UDP | | |
| N37 | Sockets, 4-tuple, backlog | | |
| N38 | 3-way handshake | | |
| N39 | 4-way close and states | | |
| N40 | TIME_WAIT | | |
| N41 | CLOSE_WAIT pile-up | | |
| N42 | TCP reliability mechanics | | |
| N43 | Flow vs congestion control | | |
| N44 | Slow start, CUBIC, BBR | | |
| N45 | Nagle and TCP_NODELAY | | |
| N46 | Keepalive and half-open connections | | |
| N47 | QUIC features | | |
| N48 | Window-limited throughput (numeric) | | |
| N49 | IPv4 header and TTL | | |
| N50 | Usable hosts in a /26 (numeric) | | |
| N51 | Is 10.0.5.7 in 10.0.4.0/23 (numeric) | | |
| N52 | 192.168.10.77/27 (numeric) | | |
| N53 | Split a /24 into 4 (numeric) | | |
| N54 | Smallest subnet for 500 hosts (numeric) | | |
| N55 | 10.20.30.40/22 (numeric) | | |
| N56 | Private IPv4 ranges | | |
| N57 | Longest-prefix match (numeric) | | |
| N58 | Local vs default gateway | | |
| N59 | NAT and port translation | | |
| N60 | IPv6 vs IPv4, and NAT | | |
| N61 | SLAAC, link-local, NDP | | |
| N62 | MTU, fragmentation, PMTUD | | |
| N63 | How ping works | | |
| N64 | How traceroute works | | |
| N65 | Summarize four /24s (numeric) | | |
| N66 | Ethernet frame and MAC | | |
| N67 | ARP | | |
| N68 | Destination MAC for an off-subnet host | | |
| N69 | How a switch learns | | |
| N70 | VLANs | | |
| N71 | Forward vs reverse proxy | | |
| N72 | L4 vs L7 load balancing | | |
| N73 | LB algorithms and health checks | | |
| N74 | Sticky sessions | | |
| N75 | TLS termination and client IP | | |
| N76 | CDN | | |
| N77 | Docker network modes, publishing | | |
| N78 | Container DNS | | |
| N79 | nginx in front of a streaming model | | |
| N80 | Retries, backoff, rate limiting | | |
| N81 | SSH local port forwarding | | |
| N82 | "The site is slow" | | |
| N83 | Connection refused vs timeout | | |
| N84 | DNS works but curl hangs | | |
| N85 | Works on the server, not from outside | | |
| N86 | Intermittent 502 / 504 behind nginx | | |
| N87 | Tokens arrive all at once | | |
| N88 | Small requests work, large ones hang | | |
| N89 | Certificate error on some clients only | | |
| N90 | Thousands of TIME_WAIT, connect fails | | |

---

## Big picture

### N01 · What happens when you type a URL and press Enter?

<details><summary>Key points</summary>

- Parse the URL: scheme, host, port (443 by default for https), path. Check HSTS list, browser cache, service worker.
- DNS: browser cache, OS cache (stub resolver), recursive resolver, then root, TLD, authoritative if not cached. Result: an IP address.
- TCP 3-way handshake to IP:443 (or QUIC over UDP for HTTP/3). Before that, ARP or NDP for the gateway MAC, and the routing table picks the next hop.
- TLS 1.3 handshake: ClientHello with SNI and key share; server certificate is validated against the hostname.
- HTTP request (`GET /path`, `Host`, cookies). Server or load balancer routes it, app responds with status, headers, body.
- Browser parses HTML, fetches CSS/JS/images (more requests, often on the same connection), builds DOM and CSSOM, lays out, paints.

```text
DNS -> TCP -> TLS -> HTTP req -> server -> HTTP resp -> parse -> subresources -> render
```

</details>

### N02 · What are the layers, and what is encapsulation?

<details><summary>Key points</summary>

- TCP/IP model: application, transport, network (internet), link. OSI adds presentation and session (7 layers); interviews use both names ("L4", "L7").
- Each layer adds its own header around the payload from the layer above; the receiver strips them in reverse.
- Units: message (app), segment or datagram (transport), packet (IP), frame (link).
- Each layer talks only to its peer layer and uses the service of the layer below.
- Routers work up to L3, switches at L2, load balancers at L4 or L7.

```text
[Eth hdr][IP hdr][TCP hdr][ HTTP data ][Eth FCS]
```

</details>

### N03 · What address identifies what, at each layer?

<details><summary>Key points</summary>

- Hostname (application): human name, mapped to IP by DNS.
- Port (transport): 16-bit, identifies the process or socket on a host.
- IP address (network): identifies an interface, end to end; stays the same across hops (unless NAT rewrites it).
- MAC address (link): 48-bit, identifies an interface on the local link; rewritten at every router hop.
- A TCP connection is identified by the 4-tuple: source IP, source port, destination IP, destination port (plus protocol).

</details>

### N04 · What are the four components of latency?

<details><summary>Key points</summary>

- Propagation: distance / signal speed. Light in fibre is about 200,000 km/s, about 5 µs per km.
- Transmission (serialization): packet size / link rate. 1500 bytes on 1 Gbit/s is 12 µs.
- Queuing: waiting in router or switch buffers; grows with load (bufferbloat).
- Processing: header checks, routing lookup, firewall rules; usually small.
- Example: New York to London is about 5,600 km, so at least about 28 ms one way, 56 ms RTT. No protocol can beat that.

</details>

### N05 · Latency vs bandwidth: what is the difference, and how do you make a page load faster?

<details><summary>Key points</summary>

- Bandwidth: bits per second the path can carry. Latency: time for one bit to arrive. RTT: there and back.
- Small requests (most web pages) are latency-bound: the number of round trips dominates, not link speed.
- More bandwidth barely helps a page full of small requests; fewer RTTs or a shorter distance does.
- Faster pages: CDN (shorter distance), fewer requests, reuse connections (keep-alive, HTTP/2), TLS 1.3 / QUIC (fewer handshake RTTs), caching with `Cache-Control`, compression, preconnect / DNS prefetch.
- Bandwidth matters for large transfers, where throughput is capped by min(link rate, window / RTT).

</details>

### N06 · Numeric: how long to send a 10 MB file over 100 Mbit/s? What is the bandwidth-delay product of a 1 Gbit/s link with 80 ms RTT?

<details><summary>Key points</summary>

- 10 MB = 10 × 10^6 bytes = 80 Mbit. 80 Mbit / 100 Mbit/s = 0.8 s of transmission time.
- Add handshake RTTs and the request RTT; slow start makes real transfers slower than the raw figure.
- BDP = bandwidth × RTT = 10^9 bit/s × 0.08 s = 80 Mbit = 10 MB.
- BDP is the data "in flight" needed to fill the pipe; the TCP window must be at least that large to use the full link.

</details>

### N07 · Numeric: on a cold start, how many RTTs before the first byte of an HTTPS response (HTTP/1.1 or 2 over TCP, TLS 1.3)?

<details><summary>Key points</summary>

- DNS lookup: 1 RTT to the resolver (more if the resolver itself must walk the tree).
- TCP handshake: 1 RTT.
- TLS 1.3 full handshake: 1 RTT (TLS 1.2 needed 2).
- HTTP request and response: 1 RTT.
- Total: about 4 RTTs. With HTTP/3, QUIC merges transport and TLS into 1 RTT, so about 3; with 0-RTT resumption, the request goes in the first flight.

</details>

## Application (HTTP, DNS, streaming)

### N08 · Describe an HTTP/1.1 request and response on the wire. Why is the Host header required?

<details><summary>Key points</summary>

- Request: request line (`GET /path HTTP/1.1`), header lines, blank line (`\r\n\r\n`), optional body.
- Response: status line (`HTTP/1.1 200 OK`), headers, blank line, body.
- Body length is given by `Content-Length` or `Transfer-Encoding: chunked`; otherwise the end of the body is unclear.
- `Host` is mandatory in HTTP/1.1: one IP serves many sites (virtual hosting), so the server needs the name.
- Text-based in 1.1; HTTP/2 and HTTP/3 carry the same semantics in binary frames (`:method`, `:path`, `:authority` pseudo-headers).

```text
GET /index.html HTTP/1.1\r\n
Host: example.com\r\n
\r\n
```

</details>

### N09 · Which HTTP methods are safe, which are idempotent, and why does it matter?

<details><summary>Key points</summary>

- Safe (read-only in intent): GET, HEAD, OPTIONS, TRACE (RFC 9110).
- Idempotent (same effect if repeated): all safe methods plus PUT and DELETE.
- Not idempotent: POST. PATCH is not idempotent by definition (a given patch may be).
- Idempotent requests can be retried automatically after a network failure; clients and proxies may do so.
- Make POST safe to retry with an idempotency key the server deduplicates on (common in payment APIs).

</details>

### N10 · PUT vs PATCH vs POST?

<details><summary>Key points</summary>

- PUT: replace the whole resource at a known URL with the given representation; create it if absent. Idempotent.
- PATCH: apply a partial change (e.g. JSON Merge Patch, JSON Patch). Not guaranteed idempotent (`"append item"` is not).
- POST: let the server process the body per its own semantics: create a sub-resource (server picks the URL, often 201 + `Location`), or trigger an action.
- Rule of thumb: client knows the URL and has the full state, use PUT; partial update, PATCH; server assigns identity or it is an action, POST.

</details>

### N11 · Which status codes should you know, and what do they mean?

<details><summary>Key points</summary>

- Classes: 1xx informational, 2xx success, 3xx redirection, 4xx client error, 5xx server error.
- 200 OK, 201 Created, 204 No Content, 101 Switching Protocols, 304 Not Modified.
- 400 Bad Request, 401 Unauthorized (not authenticated; send `WWW-Authenticate`), 403 Forbidden (authenticated but not allowed), 404 Not Found, 409 Conflict, 429 Too Many Requests (with `Retry-After`).
- 500 Internal Server Error, 502 Bad Gateway (proxy got an invalid response or none from upstream), 503 Service Unavailable (overloaded or down), 504 Gateway Timeout (proxy timed out waiting for upstream).

</details>

### N12 · 301 vs 302 vs 303 vs 307 vs 308?

<details><summary>Key points</summary>

- 301 Moved Permanently, 302 Found (temporary). For historical reasons a client MAY change POST to GET on both (RFC 9110).
- 303 See Other: always follow with GET (the POST-then-redirect pattern).
- 307 Temporary Redirect, 308 Permanent Redirect: method and body must not change.
- Permanent (301, 308) are cacheable by default, and search engines move the old URL's ranking to the new one; temporary (302, 303, 307) are cached only if headers say so.
- 308 was first defined in RFC 7538 and is now part of RFC 9110.

| | Temporary | Permanent |
|---|---|---|
| Method may change to GET | 302 | 301 |
| Method kept | 307 | 308 |

</details>

### N13 · What are persistent connections (keep-alive), and what are their limits in HTTP/1.1?

<details><summary>Key points</summary>

- HTTP/1.1 connections are persistent by default; `Connection: close` ends one after the response.
- Saves a TCP (and TLS) handshake per request, and avoids restarting slow start.
- Only one outstanding request per connection in practice; pipelining exists but is head-of-line blocked and widely disabled.
- So browsers open several connections per host (commonly 6) to get parallelism.
- Servers close idle connections after a timeout; clients must handle a connection closed mid-reuse (retry idempotent requests).

</details>

### N14 · How does HTTP caching work? What are ETag and 304?

<details><summary>Key points</summary>

- `Cache-Control: max-age=N` gives freshness; while fresh, the cache serves without asking the server.
- `no-cache` means store but revalidate every time; `no-store` means do not store; `private` means browser only, `public` / `s-maxage` for shared caches.
- Validators: `ETag` (opaque version) and `Last-Modified`.
- Revalidation: client sends `If-None-Match: <etag>` (or `If-Modified-Since`); server answers `304 Not Modified` with no body if unchanged.
- Versioned file names (`app.3f9a.js`) with a long `max-age` and `immutable` make cache busting explicit.

</details>

### N15 · What do the cookie attributes do?

<details><summary>Key points</summary>

- Set with `Set-Cookie`, sent back in the `Cookie` header on matching requests, automatically by the browser.
- `HttpOnly`: not readable from JavaScript (limits theft via XSS).
- `Secure`: only sent over HTTPS.
- `SameSite=Strict|Lax|None`: whether it is sent on cross-site requests; main defence against CSRF. `None` requires `Secure`. Modern browsers default to `Lax`.
- `Domain`, `Path`: scope. `Expires` / `Max-Age`: persistence; without them it is a session cookie.

</details>

### N16 · Cookies vs tokens for authentication?

<details><summary>Key points</summary>

- Cookie is a transport (browser sends it automatically); token is usually sent explicitly in `Authorization: Bearer ...`. The two are not exclusive: a token can live in a cookie.
- Server-side session: cookie holds a random ID; state lives in a store. Easy to revoke, needs a shared store across servers.
- Self-contained token (e.g. JWT): signed claims, verified without a lookup. Scales easily, hard to revoke before expiry, so keep it short-lived with a refresh token.
- Cookies are exposed to CSRF (mitigate with SameSite, CSRF tokens); tokens in JS-readable storage are exposed to XSS.
- Bearer tokens suit non-browser clients and cross-domain APIs; HttpOnly cookies suit browser sessions.

</details>

### N17 · What is CORS, and what is a preflight?

<details><summary>Key points</summary>

- Same-origin policy: a page's scripts cannot read responses from another origin (scheme + host + port). CORS lets the server relax this.
- The server opts in with `Access-Control-Allow-Origin` (and `-Credentials`, `-Expose-Headers`). It is enforced by the browser, not the server; curl ignores it.
- Preflight: for non-simple requests the browser first sends `OPTIONS` with `Origin`, `Access-Control-Request-Method`, `Access-Control-Request-Headers`.
- Triggered by methods other than GET/HEAD/POST, non-safelisted headers (e.g. `Authorization`), or `Content-Type` other than `application/x-www-form-urlencoded`, `multipart/form-data`, `text/plain` (so JSON POSTs trigger it).
- Server replies with allowed origin, methods, headers, and `Access-Control-Max-Age` to cache the result. With credentials, `*` is not allowed; the exact origin must be echoed.

```text
browser --OPTIONS (preflight)--> api
browser <--204 + Allow-* -------- api
browser --POST (real request)---> api
```

</details>

### N18 · REST vs RPC?

<details><summary>Key points</summary>

- REST: resources named by URLs, manipulated with standard HTTP methods; uses status codes, caching and idempotency semantics of HTTP.
- RPC: call named procedures (`createUser`, `Predict`) with typed arguments; the transport is a detail.
- REST is easy to inspect, cache and consume from browsers; awkward for actions that are not CRUD.
- RPC frameworks (gRPC, Thrift) give schemas, code generation, streaming; less human-readable, weaker HTTP caching.
- Typical split: REST/JSON at the public edge, gRPC between internal services.

</details>

### N19 · HTTP/1.1 vs HTTP/2 vs HTTP/3?

<details><summary>Key points</summary>

- HTTP/1.1 (RFC 9112): text, one request at a time per connection, many connections for parallelism.
- HTTP/2 (RFC 9113): binary frames, many streams multiplexed on one TCP connection, header compression (HPACK), stream priorities. Removes HTTP-level head-of-line blocking.
- HTTP/3 (RFC 9114): HTTP/2-like semantics over QUIC on UDP, header compression QPACK. Streams are independent at the transport, so one lost packet stalls only its own stream.
- HTTP/3 also gets a combined transport + TLS 1.3 handshake (1 RTT, 0-RTT on resumption) and connection migration.
- Semantics (methods, status codes, headers) are the same in all three (RFC 9110).

</details>

### N20 · What is head-of-line blocking, at the HTTP level and at the TCP level?

<details><summary>Key points</summary>

- HOL blocking: a stalled item at the front of a queue holds up everything behind it.
- HTTP level (HTTP/1.1): responses on a connection come back in order; a slow response blocks the next ones. HTTP/2 fixes this with multiplexed streams.
- TCP level: TCP delivers a single ordered byte stream. One lost segment holds back all later bytes until it is retransmitted, even bytes that belong to other HTTP/2 streams.
- So HTTP/2 over a lossy network can be worse than several HTTP/1.1 connections.
- QUIC (HTTP/3) orders bytes per stream, so loss on one stream does not block the others.

```text
TCP:  [s1][s2][LOST s1][s2][s3]  -> s2, s3 wait for the retransmit
QUIC: s2, s3 delivered; only s1 waits
```

</details>

### N21 · Walk through a DNS resolution for www.example.com.

<details><summary>Key points</summary>

- Stub resolver (OS) checks its cache and `/etc/hosts`, then asks the configured recursive resolver (ISP, 1.1.1.1, 8.8.8.8). Recursive query: "give me the final answer".
- Recursive resolver, on a cache miss, does iterative queries: a root server gives a referral to the `.com` TLD servers; `.com` refers to `example.com`'s authoritative name servers (NS records plus glue); the authoritative server returns the A/AAAA record.
- Each answer is cached for its TTL at the resolver (and often the OS and browser).
- Transport: UDP port 53; if the response is truncated (TC bit) the client retries over TCP; zone transfers use TCP. Plain UDP is limited to 512 bytes without EDNS(0).
- See it with `dig +trace www.example.com`.

```text
stub -> recursive -> root (.) -> .com TLD -> example.com authoritative
```

</details>

### N22 · What are the main DNS record types?

<details><summary>Key points</summary>

- A: IPv4 address. AAAA: IPv6 address.
- CNAME: alias to another name; a name with a CNAME may not have other records, so it cannot sit at the zone apex (where SOA and NS live).
- MX: mail servers with priority. NS: authoritative name servers for a zone. SOA: zone metadata (serial, negative-caching TTL).
- TXT: free text (SPF, domain verification). PTR: reverse lookup (IP to name). SRV: service host and port. CAA: which CAs may issue certificates.

</details>

### N23 · What does a DNS TTL do, and why do DNS changes "take time to propagate"?

<details><summary>Key points</summary>

- TTL (seconds) on each record says how long resolvers and clients may cache it.
- Nothing is pushed: old answers persist in caches until their TTL expires, so a change is seen gradually.
- Lower the TTL well before a migration (at least one old-TTL period ahead), then change the record, then raise it again.
- Negative answers (NXDOMAIN) are cached too, for a time taken from the SOA record (RFC 2308).
- Some clients and runtimes cache longer than the TTL (for example a JVM or a long-lived connection pool), so a TTL is not a hard guarantee.

</details>

### N24 · WebSocket vs Server-Sent Events: which fits LLM token streaming, and why?

<details><summary>Key points</summary>

- SSE: plain HTTP response with `Content-Type: text/event-stream`, server to client only, events separated by a blank line (`data: ...\n\n`).
- WebSocket (RFC 6455): full-duplex message channel after an HTTP Upgrade; client and server can both send at any time.
- Token streaming is one request, then a one-way stream of tokens: SSE fits. It works through ordinary proxies, load balancers and HTTP/2, and is easy to debug with curl.
- Browser `EventSource` is GET-only and reconnects automatically with `Last-Event-ID`; LLM APIs that need POST bodies stream SSE through `fetch` and read the body stream.
- Choose WebSocket when the client must send continuously too: voice, collaborative editing, interrupting mid-stream without a new request.

</details>

### N25 · How is a WebSocket connection opened?

<details><summary>Key points</summary>

- Client sends an HTTP/1.1 GET with `Upgrade: websocket`, `Connection: Upgrade`, `Sec-WebSocket-Version: 13`, and a random `Sec-WebSocket-Key`.
- Server replies `101 Switching Protocols` with `Sec-WebSocket-Accept` = base64(SHA-1(key + fixed GUID)), proving it understood the handshake.
- From then on, the same TCP connection carries WebSocket frames (text, binary, ping, pong, close), not HTTP.
- Client-to-server frames are masked. `wss://` is WebSocket over TLS.
- A reverse proxy must forward the `Upgrade` and `Connection` headers (nginx needs explicit config) and allow long idle times.

</details>

### N26 · What is gRPC, and why do model servers use it?

<details><summary>Key points</summary>

- RPC framework over HTTP/2, with messages defined in Protocol Buffers (binary, schema, generated client and server code).
- Four call types: unary, server streaming, client streaming, bidirectional streaming.
- Uses HTTP/2 multiplexing on one long-lived connection; status is sent in trailers (`grpc-status`); deadlines propagate across calls.
- Model servers (e.g. Triton, TF Serving) offer it because tensors are compact in protobuf, streaming fits token output, and typed contracts suit internal services.
- Browsers cannot speak it directly (no trailer access); use gRPC-Web through a proxy, or REST/JSON at the edge. L7 load balancing is needed, since one connection carries many calls.

</details>

## TLS and security

### N27 · Symmetric vs asymmetric cryptography: why does TLS use both?

<details><summary>Key points</summary>

- Symmetric (AES-GCM, ChaCha20-Poly1305): one shared key, fast, used for bulk data.
- Asymmetric (ECDHE, RSA, ECDSA, Ed25519): key pairs, slow, solves "agree on a key with a stranger" and "prove identity".
- TLS: asymmetric key exchange (ECDHE) to agree on a shared secret, asymmetric signatures to authenticate the server, then symmetric AEAD for the data.
- Hashes (SHA-256) and HKDF derive the traffic keys from the shared secret and handshake transcript.

</details>

### N28 · Walk through the TLS 1.3 full handshake.

<details><summary>Key points</summary>

- ClientHello: supported versions, cipher suites, a key share (ECDHE public value, e.g. X25519), SNI, ALPN (`h2`, `http/1.1`).
- ServerHello: chosen suite and the server's key share. Both sides now compute the shared secret; everything after this is encrypted.
- Server sends EncryptedExtensions, Certificate, CertificateVerify (signature over the transcript with the certificate's private key), Finished (MAC over the transcript).
- Client verifies the chain and signature, sends Finished, and can send application data: 1 RTT in total.
- Every full handshake uses ephemeral (EC)DHE, so it has forward secrecy; static RSA key exchange was removed. If the server does not support the client's key share group, a HelloRetryRequest costs an extra RTT.

```text
C: ClientHello + key_share            ->
<- S: ServerHello + key_share
   {EncryptedExtensions, Certificate, CertificateVerify, Finished}
C: {Finished} [application data]      ->
```

</details>

### N29 · What does a certificate prove, and what does it not prove?

<details><summary>Key points</summary>

- It binds a public key to names (in the SAN extension) and is signed by a CA, valid between two dates.
- The CA vouches that whoever requested it controlled the domain (for DV certificates).
- The server proves it holds the matching private key by signing the handshake (CertificateVerify). A copied certificate without the key is useless.
- It does not prove the site is honest or safe, that it is the organization you think, or that the server itself is not compromised.
- Browsers match the hostname against the SAN; the Common Name is ignored.

</details>

### N30 · How does a browser validate a certificate chain?

<details><summary>Key points</summary>

- Server sends its leaf certificate plus intermediates; roots are in the OS or browser trust store and are not sent.
- Build a path leaf to intermediate to trusted root, checking each signature with the issuer's public key.
- Check validity dates, hostname against SAN, key usage, basic constraints (only CAs may sign certificates).
- Check revocation (CRL, OCSP, or browser-pushed lists; often soft-fail) and Certificate Transparency proofs (required by major browsers).
- Missing intermediate is a common server misconfiguration: some clients fetch it, others fail.

</details>

### N31 · How does TLS 1.3 resumption work, and what is the risk of 0-RTT?

<details><summary>Key points</summary>

- After a handshake the server sends a NewSessionTicket; the client stores a pre-shared key (PSK) for later.
- Resumption: the client offers the PSK, usually combined with a fresh ECDHE exchange (psk_dhe_ke), skipping certificate checks.
- 0-RTT: with the PSK the client sends early data in its first flight, before the server answers.
- Early data can be replayed by an attacker, and is not forward secret (keys derive only from the PSK) (RFC 8446).
- So only allow 0-RTT for idempotent requests, such as GET with no side effects; servers can reject early data.

</details>

### N32 · What is SNI and why does it exist?

<details><summary>Key points</summary>

- Server Name Indication: the hostname the client wants, sent in the ClientHello.
- One IP serves many HTTPS sites; the server needs the name to pick the certificate before any HTTP is sent.
- It is sent in clear text in normal TLS 1.3, so on-path observers can see which site you visit.
- Encrypted Client Hello (ECH) hides it, using a key published in DNS.
- L4 proxies can route TLS traffic by SNI without decrypting it (SNI routing / TLS passthrough).

</details>

### N33 · What is mutual TLS?

<details><summary>Key points</summary>

- Normal TLS authenticates only the server. In mTLS the server sends CertificateRequest and the client presents its own certificate and CertificateVerify.
- Identity is proven by a private key, not a shared password or token.
- Common between services (service meshes), for device or API clients, and in zero-trust networks.
- Cost: issuing, rotating and revoking client certificates; usually automated with an internal CA.

</details>

### N34 · What is HSTS and what problem does it solve?

<details><summary>Key points</summary>

- `Strict-Transport-Security: max-age=...; includeSubDomains` header, sent over HTTPS.
- Browser then uses HTTPS only for that host until max-age expires, rewriting `http://` to `https://` internally and making certificate errors non-bypassable.
- Stops SSL stripping: an attacker downgrading the first plain-HTTP request.
- The very first visit is still exposed; the HSTS preload list (built into browsers) covers that.

</details>

## Transport (TCP, UDP, QUIC)

### N35 · TCP vs UDP?

<details><summary>Key points</summary>

- TCP: connection-oriented, reliable, ordered byte stream, flow control and congestion control, 20-byte minimum header.
- UDP: connectionless datagrams, no delivery or order guarantee, no congestion control, 8-byte header, message boundaries kept.
- TCP costs a handshake RTT and suffers head-of-line blocking; UDP lets the application decide what reliability it needs.
- TCP: web, APIs, databases, file transfer. UDP: DNS, VoIP, games, video calls, QUIC.
- UDP has no built-in congestion control, so applications on it must add their own (QUIC does).

</details>

### N36 · Why does HTTP/3 run over UDP instead of TCP?

<details><summary>Key points</summary>

- TCP is in the OS kernel and middleboxes depend on its exact behaviour, so it is very hard to change (ossification).
- New transport protocols are often blocked by middleboxes; UDP passes almost everywhere, so QUIC is built on top of it in user space.
- Gains: per-stream ordering (no TCP head-of-line blocking), 1-RTT combined transport + TLS handshake, 0-RTT on resumption.
- Connection IDs allow migration when the client IP changes (Wi-Fi to mobile).
- Almost all of QUIC, headers included, is encrypted, so middleboxes cannot freeze it again.

</details>

### N37 · What are bind, listen, accept and connect? What is the listen backlog?

<details><summary>Key points</summary>

- Server: `socket()`, `bind()` to IP:port, `listen(backlog)`, then `accept()` returns a new socket per connection. The listening socket keeps listening.
- Client: `socket()`, `connect()` (kernel picks an ephemeral source port), then send/recv.
- A connection is identified by the 4-tuple, so one server port serves many clients.
- The kernel completes the handshake itself; finished connections wait in the accept queue until `accept()`. The backlog limits that queue (capped by `net.core.somaxconn` on Linux).
- When the queue is full, new SYNs or final ACKs are dropped, so clients see slow connects or timeouts, not refusals.

</details>

### N38 · Describe the TCP 3-way handshake. Why three messages?

<details><summary>Key points</summary>

- SYN (seq = x), SYN-ACK (seq = y, ack = x+1), ACK (ack = y+1). SYN and FIN each consume one sequence number.
- Each side must announce its own initial sequence number and see it acknowledged: two ISNs, two ACKs, with the middle ones combined.
- ISNs are randomised (RFC 9293, RFC 6528) to resist spoofing and to avoid confusing segments from an old connection.
- Options are negotiated here: MSS, window scale, SACK permitted, timestamps.
- States: client SYN-SENT then ESTABLISHED; server LISTEN, SYN-RECEIVED, ESTABLISHED.

```text
client                server
  |---- SYN x ---------->|
  |<--- SYN y, ACK x+1 --|
  |---- ACK y+1 -------->|
```

</details>

### N39 · Describe the TCP close and the states on each side.

<details><summary>Key points</summary>

- Each direction is closed separately (TCP is full-duplex): FIN, ACK, then FIN, ACK. Often the middle two are combined into three segments.
- Active closer: ESTABLISHED, FIN-WAIT-1 (sent FIN), FIN-WAIT-2 (got ACK), TIME-WAIT (got peer FIN, sent ACK), CLOSED.
- Passive closer: ESTABLISHED, CLOSE-WAIT (got FIN, app has not closed yet), LAST-ACK (sent FIN), CLOSED.
- Between FIN and the second FIN the connection is half-closed: the passive side can still send.
- RST aborts immediately with no TIME-WAIT; sent for errors or to a port with no listener.

```text
active                 passive
  |---- FIN ----------->|  FIN-WAIT-1 / CLOSE-WAIT
  |<--- ACK ------------|  FIN-WAIT-2
  |<--- FIN ------------|              LAST-ACK
  |---- ACK ----------->|  TIME-WAIT   CLOSED
```

</details>

### N40 · Why does TIME_WAIT exist, how long does it last, and when is it a problem?

<details><summary>Key points</summary>

- The side that closes first stays in TIME-WAIT for 2 × MSL. RFC 9293 sets MSL to 2 minutes (4 minutes total); Linux uses a fixed 60 seconds.
- Reason 1: if the final ACK is lost, the peer resends its FIN and must still get an ACK, not an RST.
- Reason 2: lets delayed segments from this connection die out, so they are not accepted by a new connection with the same 4-tuple.
- Problem: a client making many short connections to one server IP:port can run out of ephemeral ports.
- Fixes: reuse connections (keep-alive, pools), let the server or the side with spare tuples close first, widen `ip_local_port_range`, `tcp_tw_reuse` for outgoing connections. `SO_REUSEADDR` lets a restarted server bind its port.

</details>

### N41 · `ss` shows hundreds of connections in CLOSE_WAIT. What does that mean?

<details><summary>Key points</summary>

- CLOSE-WAIT: the peer sent FIN, the kernel ACKed it, and the local application has not called `close()` yet.
- It is almost always an application bug: a leaked socket or a code path that never closes the connection.
- The kernel will not time it out on its own; these sockets hold file descriptors until the process closes them or exits.
- Find the process with `ss -tanp state close-wait` and look at its connection handling (error paths, missing `finally` / context managers, pool leaks).

</details>

### N42 · How does TCP make delivery reliable?

<details><summary>Key points</summary>

- Sequence numbers count bytes; the receiver reorders segments and drops duplicates.
- Cumulative ACKs: "next byte I expect". SACK reports received ranges beyond a gap.
- Retransmission timeout (RTO) computed from smoothed RTT and its variance; doubles on each timeout (exponential backoff).
- Fast retransmit: 3 duplicate ACKs signal a loss, so resend without waiting for the RTO.
- Checksum detects corruption; a bad segment is dropped and later retransmitted.

</details>

### N43 · Flow control vs congestion control?

<details><summary>Key points</summary>

- Flow control protects the receiver: it advertises a receive window (rwnd) in every ACK, the free buffer space it has.
- Congestion control protects the network: the sender keeps a congestion window (cwnd), inferred from loss, delay or ECN.
- The sender may have min(rwnd, cwnd) unacknowledged bytes in flight.
- Zero window: receiver is full; the sender stops and sends window probes.
- Window scaling option (up to a shift of 14) lets rwnd go beyond 64 KB, needed for high bandwidth-delay paths.

</details>

### N44 · Explain slow start, congestion avoidance, and CUBIC vs BBR.

<details><summary>Key points</summary>

- Slow start: cwnd begins small (commonly 10 segments) and doubles roughly every RTT, until a loss or ssthresh.
- Congestion avoidance: then grow about 1 segment per RTT (additive increase); on loss, cut cwnd (multiplicative decrease). This is AIMD.
- CUBIC (Linux default, RFC 9438): loss-based, cwnd grows as a cubic function of time since the last loss; fills buffers before it backs off.
- BBR: model-based; estimates bottleneck bandwidth and min RTT and paces at that rate; keeps queues short and copes better with random loss.
- Check and set on Linux with `sysctl net.ipv4.tcp_congestion_control`.

</details>

### N45 · What is Nagle's algorithm, and when do you set TCP_NODELAY?

<details><summary>Key points</summary>

- Nagle (RFC 896): while there is unacknowledged data, hold back small segments and coalesce them until an ACK comes back.
- Reduces tiny-packet overhead, but adds delay for small writes.
- With delayed ACKs on the receiver (ACK held up to tens of ms), the two can stall each other for a write-write-read pattern.
- Set `TCP_NODELAY` for latency-sensitive small messages: interactive protocols, RPC, streamed tokens. Many HTTP servers and gRPC set it by default.
- Better still: build the full message and send it in one write.

</details>

### N46 · What are TCP keepalive and half-open connections?

<details><summary>Key points</summary>

- Half-open: one side crashed, rebooted, or lost its path without a FIN or RST; the other side thinks the connection is still alive.
- An idle connection never notices: there is no traffic to fail.
- TCP keepalive sends empty probes after an idle period (Linux default 2 hours, then 9 probes 75 s apart); no answer closes the socket.
- NAT and firewalls drop idle entries after minutes, so long-lived idle connections (DB pools, WebSockets, SSE) need shorter keepalives or application pings.
- Application-level heartbeats also detect a hung peer process, which TCP keepalive cannot.

</details>

### N47 · What does QUIC provide?

<details><summary>Key points</summary>

- Transport over UDP (RFC 9000), with TLS 1.3 built in (RFC 9001); nearly all headers and payload are encrypted.
- Multiple independent streams, ordered per stream: no transport head-of-line blocking across streams.
- 1-RTT handshake for new connections, 0-RTT on resumption.
- Connection IDs, not the 4-tuple, identify a connection, so it survives an IP or port change (connection migration).
- Own loss recovery and congestion control in user space, so it evolves faster than kernel TCP; costs more CPU than kernel TCP.

</details>

### N48 · Numeric: with a 64 KB receive window (no window scaling) and 100 ms RTT, what is the maximum TCP throughput?

<details><summary>Key points</summary>

- Throughput ≤ window / RTT.
- 65,535 bytes × 8 = 524,280 bits per RTT; / 0.1 s = 5,242,800 bit/s, about 5.2 Mbit/s.
- This holds whatever the link speed is: a 1 Gbit/s link would be nearly idle.
- Fix: window scaling, with buffers at least the BDP (1 Gbit/s × 100 ms = 12.5 MB).

</details>

## Network (IP, subnets, routing, NAT, IPv6)

### N49 · What are the key IPv4 header fields, and what does TTL do?

<details><summary>Key points</summary>

- 20 bytes minimum: version, header length, DSCP/ECN, total length, identification, flags (DF, MF), fragment offset, TTL, protocol (6 TCP, 17 UDP, 1 ICMP), header checksum, source and destination address.
- TTL: 8 bits, decremented by each router; at 0 the packet is dropped and ICMP Time Exceeded (type 11) is sent back.
- TTL stops packets looping forever, and is what traceroute exploits.
- IPv6 calls it Hop Limit and has a fixed 40-byte header without a checksum.

</details>

### N50 · Numeric: how many usable hosts are in a /26?

<details><summary>Key points</summary>

- Host bits: 32 − 26 = 6, so 2^6 = 64 addresses.
- Minus network and broadcast: 62 usable hosts.
- Mask 255.255.255.192; block size 64.
- General rule: 2^(32 − prefix) − 2 for prefixes up to /30. /31 is used for point-to-point links (2 usable, RFC 3021); /32 is a single host.

</details>

### N51 · Numeric: is 10.0.5.7 in 10.0.4.0/23?

<details><summary>Key points</summary>

- /23: mask 255.255.254.0, block size 2 in the third octet.
- 10.0.4.0/23 covers 10.0.4.0 to 10.0.5.255 (broadcast 10.0.5.255).
- 5 AND 254 = 4, so 10.0.5.7 masks to 10.0.4.0: yes, it is in the subnet.
- 510 usable hosts: 10.0.4.1 to 10.0.5.254.

</details>

### N52 · Numeric: for 192.168.10.77/27, give the network, broadcast and usable range.

<details><summary>Key points</summary>

- /27: mask 255.255.255.224, block size 32: boundaries .0, .32, .64, .96, ...
- 77 falls in the block starting at 64.
- Network 192.168.10.64, broadcast 192.168.10.95.
- Usable 192.168.10.65 to 192.168.10.94 (30 hosts).

</details>

### N53 · Numeric: split 192.168.1.0/24 into 4 equal subnets.

<details><summary>Key points</summary>

- 4 subnets need 2 more bits: /26, 64 addresses each, 62 usable.
- 192.168.1.0/26 (.0 to .63)
- 192.168.1.64/26 (.64 to .127)
- 192.168.1.128/26 (.128 to .191)
- 192.168.1.192/26 (.192 to .255)

</details>

### N54 · Numeric: what is the smallest subnet that holds 500 hosts?

<details><summary>Key points</summary>

- Need 2^h − 2 ≥ 500. 2^8 − 2 = 254 (too small), 2^9 − 2 = 510.
- 9 host bits, so prefix /23.
- Mask 255.255.254.0.

</details>

### N55 · Numeric: for 10.20.30.40/22, give the mask, network, broadcast and number of usable hosts.

<details><summary>Key points</summary>

- Mask 255.255.252.0; block size 4 in the third octet: boundaries 0, 4, ..., 24, 28, 32.
- 30 falls in the block starting at 28.
- Network 10.20.28.0, broadcast 10.20.31.255.
- Usable 10.20.28.1 to 10.20.31.254: 2^10 − 2 = 1022 hosts.

</details>

### N56 · What are the private IPv4 ranges?

<details><summary>Key points</summary>

- RFC 1918: 10.0.0.0/8, 172.16.0.0/12 (172.16.0.0 to 172.31.255.255), 192.168.0.0/16.
- Not routed on the public internet; reach it through NAT.
- Also special: 127.0.0.0/8 loopback, 169.254.0.0/16 link-local (no DHCP answer), 100.64.0.0/10 carrier-grade NAT (RFC 6598).
- Docker's default bridge uses 172.17.0.0/16, which can collide with corporate or VPN ranges.

</details>

### N57 · Numeric: a router has routes 0.0.0.0/0, 10.0.0.0/8, 10.1.0.0/16, 10.1.2.0/24. Which route matches 10.1.2.9, 10.1.3.9, 10.2.0.1 and 8.8.8.8?

<details><summary>Key points</summary>

- Rule: of all routes that contain the address, pick the longest prefix (most specific).
- 10.1.2.9 matches 10.1.2.0/24.
- 10.1.3.9 matches 10.1.0.0/16.
- 10.2.0.1 matches 10.0.0.0/8.
- 8.8.8.8 matches only the default route 0.0.0.0/0.

</details>

### N58 · How does a host decide whether to send a packet directly or to the default gateway?

<details><summary>Key points</summary>

- It ANDs the destination with its own subnet mask (more precisely, it looks up the routing table, which holds the connected subnet).
- Same subnet: ARP for the destination's MAC and send the frame directly.
- Otherwise: send to the gateway: destination IP stays the final host, destination MAC is the gateway's.
- `ip route` shows the table; `ip route get <ip>` shows which route and interface a packet would use.
- A wrong mask or gateway gives "can reach local hosts but not the internet" (or the reverse).

</details>

### N59 · How does NAT work, and what are its side effects?

<details><summary>Key points</summary>

- Source NAT / masquerade (PAT): many private hosts share one public IP. The router rewrites source IP and port and keeps a translation table.
- Replies match the table entry and are rewritten back to the private host.
- Unsolicited inbound connections match no entry and are dropped, so servers behind NAT need port forwarding (DNAT).
- Side effects: breaks end-to-end addressing, complicates peer-to-peer (needs STUN/TURN), idle entries time out, logs need the port to identify a user.
- Used because IPv4 ran out of addresses; home routers, WSL, Docker and cloud NAT gateways all do it.

```text
10.0.0.5:51000 -> [NAT 203.0.113.7:40001] -> 93.184.216.34:443
```

</details>

### N60 · IPv6 vs IPv4, and why IPv6 does not need NAT.

<details><summary>Key points</summary>

- 128-bit addresses (written in hex, `::` collapses one run of zeros) vs 32-bit.
- Fixed 40-byte header, no header checksum, no fragmentation by routers (only the source fragments, via an extension header), minimum MTU 1280.
- No broadcast: multicast instead. ARP is replaced by NDP (ICMPv6). Hosts can self-configure with SLAAC.
- A standard subnet is a /64 (2^64 addresses); a site often gets a /48, which holds 65,536 /64s. Every device can have a global address, so address sharing is unnecessary.
- No NAT does not mean no firewall: a stateful firewall still blocks unsolicited inbound traffic.

</details>

### N61 · What are SLAAC, link-local addresses and NDP?

<details><summary>Key points</summary>

- Every IPv6 interface has a link-local address in fe80::/10, usable only on that link.
- NDP (ICMPv6): Router Solicitation/Advertisement, Neighbor Solicitation/Advertisement (replaces ARP), Duplicate Address Detection.
- SLAAC: the router advertises a /64 prefix; the host builds its own address from that prefix plus an interface ID (often random for privacy).
- DHCPv6 is optional, used when central control of addresses or options is needed.

</details>

### N62 · What are MTU, fragmentation and path MTU discovery? What is the MSS?

<details><summary>Key points</summary>

- MTU: largest IP packet a link carries; 1500 bytes on standard Ethernet.
- IPv4 routers may fragment a too-large packet unless DF is set; losing one fragment loses the whole packet. IPv6 routers never fragment.
- PMTUD: send with DF; a router that cannot forward replies ICMP "Fragmentation Needed" (type 3, code 4), or ICMPv6 Packet Too Big; the sender lowers its packet size.
- If that ICMP is blocked, large packets vanish silently: a PMTU black hole.
- TCP MSS = MTU − IP header − TCP header = 1500 − 20 − 20 = 1460 bytes for IPv4 (1440 for IPv6). Tunnels and VPNs lower it; MSS clamping on the router is the usual fix.

</details>

### N63 · How does ping work?

<details><summary>Key points</summary>

- Sends ICMP Echo Request (type 8); the target answers with Echo Reply (type 0) with the same identifier and sequence number.
- Reports RTT per reply and packet loss; TTL in the reply hints at the hop count.
- No ports: ICMP sits directly on IP.
- No reply does not mean the host is down: ICMP is often filtered. A reply does not mean a service is up.

</details>

### N64 · How does traceroute work?

<details><summary>Key points</summary>

- Sends probes with TTL = 1, 2, 3, ...; each router that decrements TTL to 0 drops the probe and returns ICMP Time Exceeded (type 11), revealing its address.
- Linux `traceroute` sends UDP to high ports (from 33434) by default; the destination answers ICMP Port Unreachable, which ends the trace. Windows `tracert` uses ICMP Echo. `traceroute -T` uses TCP SYN.
- 3 probes per hop, with an RTT each.
- `* * *`: that hop does not answer or rate-limits ICMP; later hops can still respond.
- Return paths can differ from the forward path; `mtr` combines traceroute and ping over time.

</details>

### N65 · Numeric: summarize 10.0.0.0/24, 10.0.1.0/24, 10.0.2.0/24 and 10.0.3.0/24 into one route.

<details><summary>Key points</summary>

- Third octets 0 to 3 differ only in their last 2 bits (000000xx).
- 24 − 2 = 22, so the summary is 10.0.0.0/22.
- It covers exactly 10.0.0.0 to 10.0.3.255, nothing extra.
- Works because 4 is a power of two and 0 is aligned to a multiple of 4.

</details>

## Link (Ethernet, ARP)

### N66 · What is in an Ethernet frame, and what is a MAC address?

<details><summary>Key points</summary>

- Destination MAC, source MAC, EtherType (0x0800 IPv4, 0x86DD IPv6, 0x0806 ARP), payload 46 to 1500 bytes, FCS (CRC-32).
- Frame 64 to 1518 bytes (1522 with a VLAN tag), plus preamble on the wire.
- MAC: 48 bits; the first 24 bits are the vendor's OUI. ff:ff:ff:ff:ff:ff is broadcast.
- MAC addresses matter only on the local link; routers rewrite them every hop.

</details>

### N67 · How does ARP work?

<details><summary>Key points</summary>

- Maps an IPv4 address to a MAC on the local link.
- Request is broadcast: "who has 192.168.1.1? tell 192.168.1.20". The owner replies unicast with its MAC.
- Both sides cache the result for a short time (`ip neigh`).
- Gratuitous ARP announces one's own mapping (after failover, to detect duplicates).
- No authentication, so ARP spoofing enables man-in-the-middle on a LAN. IPv6 uses NDP instead.

</details>

### N68 · A host sends a packet to an IP on another subnet. What destination MAC and IP are in the frame?

<details><summary>Key points</summary>

- Destination IP: the final host. Destination MAC: the default gateway's (found by ARP for the gateway IP).
- The router strips the frame, decrements TTL, looks up the next hop, and builds a new frame with its own MAC as source and the next hop's MAC as destination.
- IPs stay the same end to end (unless NAT); MACs change every hop.

```text
host --[dst MAC: gw, dst IP: server]--> router --[dst MAC: next, dst IP: server]--> ...
```

</details>

### N69 · How does a switch learn where to send frames? How is it different from a hub and a router?

<details><summary>Key points</summary>

- Learning: records the source MAC of each frame with the port it arrived on (MAC table / FDB).
- Forwarding: known destination, send only to that port; unknown or broadcast, flood to all other ports in the VLAN.
- Entries age out (commonly 300 s).
- Hub: repeats every frame to every port (one collision domain). Switch: L2, per-port forwarding. Router: L3, forwards between subnets by IP and separates broadcast domains.
- On Linux, `bridge fdb show` shows a software bridge's table.

</details>

### N70 · What is a VLAN?

<details><summary>Key points</summary>

- Splits one physical switch into separate L2 broadcast domains.
- 802.1Q adds a 4-byte tag with a 12-bit VLAN ID (4094 usable; 0 and 4095 are reserved).
- Access port: one untagged VLAN. Trunk port: carries many tagged VLANs between switches.
- Traffic between VLANs must go through a router or L3 switch, where it can be filtered.

</details>

## Production (load balancers, proxies, CDN, Docker)

### N71 · Forward proxy vs reverse proxy?

<details><summary>Key points</summary>

- Forward proxy: acts for clients; clients are configured to use it (corporate egress, filtering, caching). The server sees the proxy.
- Reverse proxy: acts for servers; clients think it is the server (nginx, Envoy, a cloud LB).
- Reverse proxy jobs: TLS termination, load balancing, caching, compression, rate limiting, routing by path or host, hiding backends.

</details>

### N72 · L4 vs L7 load balancing?

<details><summary>Key points</summary>

- L4: sees IPs, ports and protocol only; forwards TCP/UDP connections (NAT or direct server return). Fast, protocol-agnostic, can pass TLS through untouched.
- L7: terminates the connection and parses HTTP; routes by host, path, header, cookie; can retry, rewrite, cache, add headers.
- L4 balances per connection: one long HTTP/2 or gRPC connection pins all its requests to one backend. L7 balances per request.
- L7 costs more CPU and must hold the TLS keys.
- Common pattern: L4 at the edge (or in front of L7 nodes), L7 for application routing.

</details>

### N73 · What load-balancing algorithms and health checks would you use?

<details><summary>Key points</summary>

- Round robin (optionally weighted); least connections or least outstanding requests (better for uneven request costs, such as model inference); random of two choices; consistent hashing (affinity, cache locality).
- Active health checks: periodic probe to a `/health` endpoint; remove after N failures, re-add after M successes.
- Passive checks: mark a backend bad from real errors or timeouts (outlier detection).
- Readiness vs liveness: a server loading a model is alive but not ready for traffic.
- Drain connections on removal so in-flight requests finish.

</details>

### N74 · What are sticky sessions, and what are their costs?

<details><summary>Key points</summary>

- Send a client's requests to the same backend: by a cookie the LB sets (L7) or by source-IP hash (L4).
- Needed when state lives in server memory (sessions, WebSocket, a cache warmed per user).
- Costs: uneven load, lost sessions when that backend dies, harder scale-down; source-IP stickiness breaks behind shared NAT.
- Better: keep servers stateless and put state in a shared store (Redis, DB); use stickiness only as a cache-locality hint.

</details>

### N75 · Where is TLS terminated, and how does the backend learn the real client IP?

<details><summary>Key points</summary>

- Options: at the LB/proxy (then plain HTTP inside, or re-encrypt to the backend), or passthrough to the backend (L4, end-to-end TLS).
- Terminating at the edge centralises certificates and allows L7 routing; traffic behind it is unencrypted unless re-encrypted or mTLS is used.
- Behind a proxy the backend sees the proxy's IP as the TCP source.
- L7: the proxy adds `X-Forwarded-For`, `X-Forwarded-Proto` (or the standard `Forwarded`, RFC 7239). L4: the PROXY protocol header.
- Trust these headers only from known proxies; a client can send a fake `X-Forwarded-For`.

</details>

### N76 · What does a CDN do, and how does it decide what to cache?

<details><summary>Key points</summary>

- Network of edge servers near users; anycast or DNS steers each user to a nearby edge.
- Lower latency (shorter RTT, TLS terminated nearby), less origin load, absorbs traffic spikes and DDoS.
- Caching follows `Cache-Control` (`s-maxage` for shared caches), `Vary`, and its own rules; the cache key is usually the host + path + selected headers.
- Invalidate by purge or by versioned URLs. Do not cache responses with `Set-Cookie` or personal data.
- Can also accelerate uncacheable dynamic requests via warm, long-lived connections to the origin.

</details>

### N77 · Explain Docker networking modes and what `-p 8080:80` does.

<details><summary>Key points</summary>

- bridge (default): each container gets its own network namespace and a veth pair into a Linux bridge (`docker0`, 172.17.0.0/16); outbound traffic is NATed through the host.
- host: the container shares the host's network stack; no isolation, no port mapping needed.
- none: loopback only. User-defined bridge networks: isolation per app plus built-in DNS.
- `-p 8080:80` adds DNAT rules: host port 8080 on all interfaces goes to container port 80. `-p 127.0.0.1:8080:80` publishes only on localhost.
- Published ports are inserted into iptables/nftables by Docker and can bypass `ufw` rules.

</details>

### N78 · How do containers find each other by name?

<details><summary>Key points</summary>

- On a user-defined network, Docker runs an embedded DNS server at 127.0.0.11 that resolves container and service names (and aliases).
- The default `bridge` network has no name resolution; only IPs (or the legacy `--link`).
- Docker Compose creates a network per project, so services reach each other by service name and the container port (not the published host port).
- `localhost` inside a container means that container itself, not the host or another container.

</details>

### N79 · What do you configure in nginx in front of a streaming model server?

<details><summary>Key points</summary>

- `proxy_buffering off` (or upstream header `X-Accel-Buffering: no`) so each chunk is forwarded as soon as it arrives.
- `proxy_read_timeout` above the longest generation time (default 60 s between two reads).
- `proxy_http_version 1.1` and keep-alive to the upstream; for WebSocket also forward `Upgrade` and `Connection`.
- `client_max_body_size` for large prompts or uploads (default 1 MB, then 413).
- Disable gzip for `text/event-stream` if it delays flushing; set `Cache-Control: no-cache` on the stream.

</details>

### N80 · How should clients retry, and how do servers rate-limit?

<details><summary>Key points</summary>

- Retry only transient errors (connection errors, 502, 503, 504, 429) and only idempotent requests, or those with an idempotency key.
- Exponential backoff with jitter (random delay up to base × 2^n, capped); limit total attempts and respect `Retry-After`.
- Without jitter, clients retry in sync and cause retry storms; retries at every layer multiply the load.
- Rate limiting: token bucket (allows bursts up to bucket size, refills at a steady rate) or leaky bucket / sliding window; per key, user or IP; reply 429.
- Add timeouts and deadlines to every call; a call without a timeout can hang forever.

</details>

### N81 · How does `ssh -L 8888:localhost:8888 user@server` reach a remote Jupyter?

<details><summary>Key points</summary>

- `-L local_port:target_host:target_port`: ssh listens on local port 8888 and forwards each connection through the encrypted SSH session.
- The server's sshd then connects to `target_host:target_port`, resolved on the server side: here localhost:8888 on the server.
- Jupyter can stay bound to the server's 127.0.0.1; only port 22 needs to be open.
- `-N` skips running a remote command. `-R` is the reverse (expose a local port on the remote side).

</details>

## Scenario / debugging

### N82 · "The site is slow." How do you investigate?

<details><summary>Key points</summary>

- Clarify: for whom, which pages, since when, all the time or at peaks. Check recent deploys and dashboards.
- Split the time: `curl -w '%{time_namelookup} %{time_connect} %{time_appconnect} %{time_starttransfer} %{time_total}\n' -o /dev/null -s URL` gives DNS, TCP, TLS, time to first byte, total.
- Slow DNS or connect: resolver, distance, packet loss (`mtr`). Slow TLS: handshake, OCSP, no session reuse.
- Slow time to first byte: server side; check app latency percentiles, DB queries, CPU, queueing, upstream calls.
- Fast first byte but slow total: large payloads, no compression, bandwidth, too many requests (browser waterfall in DevTools).
- Fix the largest part first, then measure again.

</details>

### N83 · "Connection refused" vs "connection timed out": what does each tell you?

<details><summary>Key points</summary>

- Refused: the SYN reached a host that answered with RST: nothing is listening on that IP:port (or a firewall REJECT rule sent RST). Fast failure.
- Timed out: no answer to the SYN at all: packets dropped (firewall DROP, security group), host down, wrong route, or a full accept queue. Slow failure; Linux gives up after about 2 minutes by default.
- Refused: check the service is running, the port, and the bind address (`ss -tlnp`).
- Timeout: check routing, firewall rules, security groups, and capture with `tcpdump` on both ends to see where the SYN disappears.
- For UDP, "refused" comes from an ICMP Port Unreachable.

</details>

### N84 · `dig` returns the right IP, but `curl` hangs. What do you check?

<details><summary>Key points</summary>

- Name resolution is fine, so look at the connection: `curl -v` shows whether it hangs on connect, TLS, or waiting for the response.
- Hangs on connect: firewall or security group dropping SYNs, wrong route, IPv6 tried first and black-holed (`curl -4` vs `curl -6`), or the server's accept queue is full.
- Hangs after connect or during TLS: MTU black hole (large certificate packets lost), a proxy (`HTTP_PROXY` / `HTTPS_PROXY` env vars) that does not answer, SNI-based blocking.
- Hangs after the request: the server is slow or stuck; check server logs and time to first byte.
- Also check that `curl` resolves the same way as `dig`: `/etc/hosts`, the system resolver and `dig` can disagree.

</details>

### N85 · A service answers `curl localhost:8000` on the server, but not from another machine. Why?

<details><summary>Key points</summary>

- Bound to 127.0.0.1 instead of 0.0.0.0 (check `ss -tlnp`); many dev servers default to localhost.
- In Docker: the app inside the container binds 127.0.0.1, so a published port cannot reach it; or the port is not published, or published only on 127.0.0.1.
- Host firewall (`ufw`, nftables) or cloud security group blocks the port.
- In WSL2 (default NAT mode): other machines reach Windows, not the WSL VM; it needs port forwarding on Windows or mirrored networking mode.
- Test from inside out: localhost, then the host's own LAN IP, then another machine, and capture to see whether SYNs arrive.

</details>

### N86 · Users see intermittent 502 and 504 errors from nginx. What do you look at?

<details><summary>Key points</summary>

- 502: nginx got no valid response: upstream refused, reset or closed the connection (crash, restart, OOM kill), or sent a malformed response.
- 504: upstream did not answer within `proxy_read_timeout` / `proxy_connect_timeout`.
- Read nginx `error.log`: "connect() failed (111: Connection refused)", "upstream prematurely closed connection", "upstream timed out".
- Common causes: deploys without draining, upstream keep-alive timeout shorter than nginx's (nginx reuses a connection the upstream just closed), worker exhaustion, long requests.
- Fix the cause: graceful restarts, health checks, matching keep-alive timeouts, more workers, longer timeouts only where justified.

</details>

### N87 · Model tokens stream fine when you call the server directly, but behind the proxy they arrive all at once. Why?

<details><summary>Key points</summary>

- A layer is buffering the response: nginx `proxy_buffering` on by default, a CDN or LB buffering, or gzip collecting a full block.
- Fix in nginx: `proxy_buffering off` or send `X-Accel-Buffering: no` from the app; disable compression for `text/event-stream`.
- Also check the app flushes each chunk (streaming response, not building the whole body), and `Content-Type: text/event-stream`.
- Confirm with `curl -N` at each hop (app directly, through nginx, through the public URL) to find the buffering layer.

</details>

### N88 · Small requests work, but large uploads or responses hang (often over a VPN). Why?

<details><summary>Key points</summary>

- Classic PMTU black hole: the path MTU is below 1500 (VPN, tunnel, PPPoE), large DF packets are dropped, and the ICMP "Fragmentation Needed" message is blocked.
- Handshake and small packets fit; full-size segments never arrive, so the transfer stalls and retransmits forever.
- Test: `ping -M do -s 1472 host` (1472 + 28 = 1500) and lower the size until it passes.
- Fix: allow ICMP type 3 code 4 (and ICMPv6 Packet Too Big), clamp TCP MSS on the tunnel router, or lower the interface MTU.

</details>

### N89 · HTTPS works in your browser, but some clients (curl, Python, an old phone) report a certificate error. Why?

<details><summary>Key points</summary>

- Server does not send the intermediate certificate: browsers often fill it in from cache or AIA fetching; curl and Python do not.
- Check with `openssl s_client -connect host:443 -servername host -showcerts` and count the certificates sent.
- Client trust store is old (missing a newer root) or the client clock is wrong.
- Client does not send SNI and receives the default certificate for that IP.
- Hostname not in SAN (e.g. certificate for `www.` only), or the client is behind a TLS-intercepting proxy with its own CA.

</details>

### N90 · A service that calls an API shows thousands of TIME_WAIT sockets, and `connect()` starts failing with "Cannot assign requested address". Why, and what do you do?

<details><summary>Key points</summary>

- Each short-lived outgoing connection, closed by the client, leaves a TIME-WAIT socket holding its 4-tuple for 60 s on Linux.
- Same destination IP:port, so only the source port varies; Linux's default ephemeral range 32768 to 60999 gives 28,232 ports. At high rates they run out (EADDRNOTAVAIL).
- Real fix: reuse connections (HTTP keep-alive, a connection pool, one shared client object).
- Mitigations: `net.ipv4.tcp_tw_reuse=1` for outgoing connections, a wider `ip_local_port_range`, more destination IPs.
- Do not shorten TIME-WAIT by hacks; it protects against old segments corrupting new connections.

</details>
