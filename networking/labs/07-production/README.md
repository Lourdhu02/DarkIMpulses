# 07 · A model endpoint behind nginx

You'll put a small FastAPI service behind nginx with TLS, make token streaming work through the proxy, run it in Docker, load-test it, and explain one request packet by packet.

## Before you start

- Labs 00 and 03 done (nginx installed and stopped, you know how to make the lab certificate). Lab 03's nginx site removed, so port 8443 is free.
- Packages: `python3-venv` (already on 26.04), and a load tester. Both `hey` and `wrk` are in the 26.04 archive:

  ```bash
  apt-cache policy hey wrk
  sudo apt install hey wrk
  ```

- Docker: optional, part D only. Run `docker version`; if it prints a `Server:` section, you can do part D. In this setup `docker` comes from Docker Desktop's WSL integration, so Docker Desktop must be running on Windows. If `docker version` instead says "The command 'docker' could not be found in this WSL 2 distro", the integration is off for Ubuntu: in Docker Desktop open Settings, Resources, WSL integration, switch on Ubuntu, Apply, then open a new WSL terminal and run `docker version` again (`command -v docker` should then print `/usr/bin/docker`, not a `/mnt/c/...` path). If there is still no server, skip part D.
- sudo: yes, for nginx config and tcpdump.
- Time: three or four sessions of an hour.
- Ports: `127.0.0.1:8001` (uvicorn), `127.0.0.1:8002` (container), `127.0.0.1:8443` (nginx TLS).
- Three terminal tabs: tab 1 runs uvicorn, tab 2 is for commands, tab 3 is spare.

```text
curl / hey ──TLS, HTTP/2──> nginx :8443 ──HTTP/1.1──> uvicorn :8001 (FastAPI)
                                           └────────> container :8002 (part D)
```

## Steps

### Part A: the app

1. Create a venv and install FastAPI and uvicorn.

   ```bash
   mkdir -p ~/netlab/07 && cd ~/netlab/07
   python3 -m venv .venv
   . .venv/bin/activate
   pip install fastapi uvicorn
   python -c 'import fastapi, uvicorn; print(fastapi.__version__, uvicorn.__version__)'
   ```

   Look for: two version numbers and no error.

2. Write the app: a health check, a fake model that answers JSON, and a stream that sends one token every half second as Server-Sent Events.

   ```bash
   cat > ~/netlab/07/app.py <<'EOF'
   import asyncio
   import json
   import socket

   from fastapi import FastAPI, Request
   from fastapi.responses import StreamingResponse
   from pydantic import BaseModel

   app = FastAPI()


   class Prompt(BaseModel):
       text: str


   @app.get("/health")
   def health():
       return {"status": "ok", "host": socket.gethostname()}


   @app.post("/predict")
   def predict(p: Prompt, request: Request):
       return {
           "label": "positive" if "good" in p.text.lower() else "neutral",
           "length": len(p.text),
           "peer": request.client.host,
           "x_forwarded_for": request.headers.get("x-forwarded-for"),
           "x_forwarded_proto": request.headers.get("x-forwarded-proto"),
       }


   @app.get("/stream")
   async def stream(q: str = "the quick brown fox jumps over the lazy dog"):
       async def tokens():
           for word in q.split():
               yield f"data: {json.dumps({'token': word})}\n\n"
               await asyncio.sleep(0.5)
           yield "data: [DONE]\n\n"

       return StreamingResponse(tokens(), media_type="text/event-stream")
   EOF
   ```

   Look for: `app.py` exists (`ls ~/netlab/07`).

3. Tab 1: run it on loopback only.

   ```bash
   cd ~/netlab/07 && . .venv/bin/activate
   uvicorn app:app --host 127.0.0.1 --port 8001
   ```

   Look for: `Uvicorn running on http://127.0.0.1:8001`.

4. Tab 2: call it directly, without nginx.

   ```bash
   curl -s http://127.0.0.1:8001/health; echo
   curl -s -X POST -H 'Content-Type: application/json' -d '{"text":"a good model"}' http://127.0.0.1:8001/predict; echo
   curl -sN http://127.0.0.1:8001/stream | while read -r l; do [ -n "$l" ] && echo "$(date +%T.%N | cut -c1-12) $l"; done
   ```

   Look for: `"status":"ok"`; `"label":"positive"` with `"x_forwarded_for":null`; stream lines arriving one at a time, about 0.5 s apart by the timestamps.

### Part B: nginx in front, with TLS

5. Make a certificate for the proxy, the same way as lab 03.

   ```bash
   cd ~/netlab/07
   openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -noenc -days 30 \
     -keyout lab.key -out lab.crt -subj "/CN=lab.test" \
     -addext "subjectAltName=DNS:lab.test,DNS:localhost,IP:127.0.0.1"
   sudo mkdir -p /etc/nginx/lab-tls
   sudo cp lab.crt lab.key /etc/nginx/lab-tls/
   sudo chmod 600 /etc/nginx/lab-tls/lab.key
   ```

   Look for: no errors, and `sudo ls -l /etc/nginx/lab-tls` shows both files.

6. Write the proxy site. `/stream` starts with buffering on, nginx's default, so you can see the problem first.

   ```bash
   sudo tee /etc/nginx/sites-available/lab-proxy > /dev/null <<'EOF'
   upstream model_api {
       server 127.0.0.1:8001;
       keepalive 8;
   }

   server {
       listen 127.0.0.1:8443 ssl;
       http2 on;
       server_name lab.test localhost;

       ssl_certificate     /etc/nginx/lab-tls/lab.crt;
       ssl_certificate_key /etc/nginx/lab-tls/lab.key;
       ssl_protocols       TLSv1.3;

       client_max_body_size 1m;

       proxy_http_version 1.1;
       proxy_set_header Connection "";
       proxy_set_header Host $host;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
       proxy_connect_timeout 5s;
       proxy_read_timeout 60s;

       location / {
           proxy_pass http://model_api;
       }

       location /stream {
           proxy_pass http://model_api;
           proxy_buffering on;
           proxy_read_timeout 300s;
       }
   }
   EOF
   sudo ln -sf /etc/nginx/sites-available/lab-proxy /etc/nginx/sites-enabled/lab-proxy
   sudo nginx -t && sudo systemctl start nginx
   ss -tln | grep -E ':8443|:8001'
   ```

   Look for: `test is successful`, then `LISTEN` lines for `127.0.0.1:8443` and `127.0.0.1:8001`.

7. Call the app through nginx.

   ```bash
   cd ~/netlab/07
   curl -s --cacert lab.crt https://localhost:8443/health; echo
   curl -s --cacert lab.crt -X POST -H 'Content-Type: application/json' -d '{"text":"a good model"}' https://localhost:8443/predict; echo
   curl -sv --cacert lab.crt -o /dev/null https://localhost:8443/health 2>&1 | grep -E 'ALPN|^< HTTP|^< server'
   ```

   Look for: `"x_forwarded_for":"127.0.0.1"` and `"x_forwarded_proto":"https"` in the predict answer (the app now sees nginx as its peer and learns the real client from headers); `HTTP/2 200` and `server: nginx`. TLS ends at nginx; nginx talks plain HTTP/1.1 to the app.

8. Stream through nginx with buffering on.

   ```bash
   curl -sN --cacert lab.crt https://localhost:8443/stream | while read -r l; do [ -n "$l" ] && echo "$(date +%T.%N | cut -c1-12) $l"; done
   ```

   Look for: the lines no longer arrive 0.5 s apart; they come late and in a burst, often all ten with almost the same timestamp at the end. nginx collected the response in its buffer before passing it on.

   Unverified on this machine (nginx was not installed when this lab was written) — note what you see. The burst is what nginx's documented behaviour predicts: with buffering on, a response this small (about 300 bytes) fills neither a proxy buffer nor the `postpone_output` threshold (1460 bytes), so nothing is sent until the upstream finishes. If your lines still arrive 0.5 s apart, write down `nginx -v` and the timestamps in your notes, then make the stream longer (`/stream?q=` with a few hundred words) and compare again before step 9.

9. Turn buffering off for `/stream`, reload, and try again.

   ```bash
   sudo sed -i 's/proxy_buffering on;/proxy_buffering off;/' /etc/nginx/sites-available/lab-proxy
   grep proxy_buffering /etc/nginx/sites-available/lab-proxy
   sudo nginx -t && sudo systemctl reload nginx
   curl -sN --cacert lab.crt https://localhost:8443/stream | while read -r l; do [ -n "$l" ] && echo "$(date +%T.%N | cut -c1-12) $l"; done
   ```

   Look for: `proxy_buffering off;`, then lines arriving about 0.5 s apart, the same as step 4.

10. Hit the body size limit.

    ```bash
    python3 -c 'import json; print(json.dumps({"text": "a" * 2_000_000}))' > big.json
    curl -s -o /dev/null -w '%{http_code}\n' --cacert lab.crt -X POST -H 'Content-Type: application/json' --data-binary @big.json https://localhost:8443/predict
    ```

    Look for: `413`. nginx refused it; the app never saw it (no new line in tab 1).

11. See what nginx answers when the backend is down. Stop uvicorn in tab 1 with Ctrl+C.

    ```bash
    curl -s -o /dev/null -w '%{http_code}\n' --cacert lab.crt https://localhost:8443/health
    sudo tail -2 /var/log/nginx/error.log
    ```

    Look for: `502`, and an error log line with `connect() failed (111: Connection refused) while connecting to upstream`. Start uvicorn again in tab 1 before the next part.

### Part C: load test

12. Load-test the app directly, then through nginx. `hey` and `wrk` do not verify certificates, so the self-signed one is accepted without `--cacert`.

    ```bash
    hey -n 2000 -c 50 http://127.0.0.1:8001/health | grep -E 'Requests/sec|Average|99%|\[200\]'
    hey -n 2000 -c 50 https://localhost:8443/health | grep -E 'Requests/sec|Average|99%|\[200\]'
    ```

    Look for: `Requests/sec`, the `Average` latency, the `99% in` line, and `[200] 2000 responses` for both. Note how much the TLS and proxy hop costs.

13. The same with `wrk`, and with a POST through `hey`.

    ```bash
    wrk -t2 -c50 -d15s --latency https://localhost:8443/health
    hey -n 1000 -c 20 -m POST -T application/json -d '{"text":"a good model"}' https://localhost:8443/predict | grep -E 'Requests/sec|\[200\]'
    ```

    Look for: from `wrk`, `Latency Distribution` (50%, 75%, 90%, 99%) and `Requests/sec`; from `hey`, `[200] 1000 responses`.

14. While a longer test runs, count connections on each side of the proxy.

    ```bash
    hey -z 10s -c 50 https://localhost:8443/health > /dev/null &
    sleep 5
    echo "client -> nginx: $(ss -Htan state established '( sport = :8443 )' | wc -l)"
    echo "nginx -> app:    $(ss -Htan state established '( dport = :8001 )' | wc -l)"
    wait
    ```

    Look for: about 50 client connections into nginx, but fewer to the app, reused thanks to `keepalive 8` (some extra appear under load and close afterwards).

### Part D: Docker (only if `docker version` shows a server)

15. Build an image of the same app.

    ```bash
    cd ~/netlab/07
    cat > Dockerfile <<'EOF'
    FROM python:3.13-slim
    WORKDIR /app
    RUN pip install --no-cache-dir fastapi uvicorn
    COPY app.py .
    CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8001"]
    EOF
    docker build -t lab-model .
    ```

    Look for: `naming to docker.io/library/lab-model` near the end.

16. Create a bridge network in a lab range, run the container on it, and publish its port on loopback only.

    ```bash
    docker network create --subnet 10.0.50.0/24 labnet
    docker run -d --name model --network labnet -p 127.0.0.1:8002:8001 lab-model
    docker network inspect labnet --format '{{range .Containers}}{{.Name}} {{.IPv4Address}}{{end}}'
    docker port model
    curl -s http://127.0.0.1:8002/health; echo
    ```

    Look for: `model 10.0.50.2/24`; `8001/tcp -> 127.0.0.1:8002`; and `"host"` set to the container ID, not your WSL hostname. With Docker Desktop the bridge lives in Docker Desktop's own environment, not in your Ubuntu, so you will not see it in `ip link` here; the published port is forwarded to you.

    Unverified on this machine (Docker Desktop's WSL integration was not enabled for this Ubuntu when this lab was written) — note what you see. The first three commands do not depend on where the port is forwarded. The `curl` does: if it fails from WSL with "connection refused", run `curl.exe http://127.0.0.1:8002/health` in PowerShell on Windows and write down which side answers. If only Windows answers, step 18 (nginx in WSL pointing at `127.0.0.1:8002`) will return 502; note that and go on to part E.

17. Container DNS: another container on the same network finds `model` by name.

    ```bash
    docker run --rm --network labnet curlimages/curl -s http://model:8001/health; echo
    docker exec model cat /etc/resolv.conf
    ```

    Look for: the same JSON as step 16, and `nameserver 127.0.0.11`, Docker's embedded DNS server.

18. Point nginx at the container instead of the local uvicorn.

    ```bash
    sudo sed -i 's/server 127.0.0.1:8001;/server 127.0.0.1:8002;/' /etc/nginx/sites-available/lab-proxy
    sudo nginx -t && sudo systemctl reload nginx
    curl -s --cacert lab.crt https://localhost:8443/health; echo
    ```

    Look for: `"host"` is now the container ID. nginx did not change; only the upstream address did.

### Part E: one full request, explained

19. Point nginx back at the local uvicorn (if you did part D), then reload so no old upstream connection is reused and the capture shows a fresh one.

    ```bash
    sudo sed -i 's/server 127.0.0.1:8002;/server 127.0.0.1:8001;/' /etc/nginx/sites-available/lab-proxy
    sudo nginx -t && sudo systemctl reload nginx
    ```

    Look for: `test is successful`, and uvicorn still running in tab 1.

20. Tab 3: capture both hops.

    ```bash
    sudo tcpdump -i lo -Z "$USER" -w ~/netlab/07/full.pcap 'tcp port 8443 or tcp port 8001'
    ```

    Look for: `listening on lo`.

21. Tab 2: one POST, with the TLS keys saved. Then stop tab 3 with Ctrl+C.

    ```bash
    cd ~/netlab/07
    SSLKEYLOGFILE=~/netlab/07/keys.log curl -s --cacert lab.crt -X POST -H 'Content-Type: application/json' -d '{"text":"a good model"}' https://localhost:8443/predict; echo
    ```

    Look for: the JSON answer, and about 10 to 30 packets captured.

22. Open `full.pcap` in Wireshark, set the TLS key log to `\\wsl$\Ubuntu\home\<you>\netlab\07\keys.log` (Preferences > Protocols > TLS), and read it in order.

    ```bash
    # Wireshark display filters
    tcp.port == 8443
    tls.handshake.type == 1
    http2.type == 1
    tcp.port == 8001
    http.request || http.response
    ```

    Look for, in order:
    the client's SYN to 8443 and the handshake;
    the ClientHello with SNI `localhost` and ALPN `h2`;
    after decryption, the HTTP/2 `HEADERS` frame with `:method: POST` and `:path: /predict`, then a `DATA` frame with the JSON;
    nginx opening a new TCP connection to 8001 (its own SYN, from a new high port);
    a plain-text HTTP/1.1 `POST /predict` that now carries `X-Forwarded-For: 127.0.0.1` and `X-Forwarded-Proto: https`;
    the app's `200 OK` JSON;
    nginx's HTTP/2 `HEADERS` + `DATA` back to the client, then the client closing.
    Statistics > Conversations > TCP shows the two connections and their durations.

23. Write the explanation: one line per phase, with the packet numbers, in `notes/07-production.md`.

    ```bash
    # nothing to run
    ```

    Look for: every packet in `full.pcap` is covered by one of your lines.

## Questions

Write the answers in `notes/07-production.md`.

1. What does "TLS termination" mean here, and what is still unencrypted?
2. Why did the stream arrive all at once with `proxy_buffering on`, and what is the cost of turning it off?
3. Why does nginx add `X-Forwarded-For`, and when should an app not trust it?
4. What is the difference between a 413, a 502 and a 504 from nginx?
5. What did `keepalive 8` in the upstream block change, and why do `proxy_http_version 1.1` and `Connection ""` go with it?
6. What is the difference between L4 and L7 load balancing, and which one is this nginx?
7. In Docker, what does `-p 127.0.0.1:8002:8001` do, and why not just `-p 8002:8001`?
8. In your load test, where did the extra latency through nginx come from?

<details>
<summary>Answers</summary>

1. nginx holds the certificate and private key, decrypts the client's TLS, and forwards plain HTTP to the app. The hop from nginx to the app (here over loopback) is unencrypted; on a real network you would either keep it on a private host or use TLS to the backend too.
2. With buffering on, nginx reads the upstream response into its buffers and sends it on in larger pieces, here only when the response ended. That is good for slow clients (the app is freed quickly) but wrong for streaming. With it off, each chunk is passed on at once, but the app's connection stays busy for as long as the client takes to read.
3. The app's TCP peer is now nginx, so the real client address would be lost. The header is just text: any client can send a fake one, so the app should trust it only when the request came from a known proxy, and only the entry that proxy added.
4. 413: the request body is larger than `client_max_body_size`; nginx rejects it itself. 502: nginx could not get a valid response from the upstream (refused, reset). 504: the upstream accepted but did not answer within `proxy_read_timeout` (or connect timeout).
5. nginx keeps up to 8 idle connections to the app per worker and reuses them, saving a TCP handshake per request. Upstream keep-alive needs HTTP/1.1, and clearing `Connection` stops nginx from sending `Connection: close`.
6. L4 balances TCP connections by address and port without reading the data. L7 understands HTTP: it can route by path or header, terminate TLS, retry, and buffer. This nginx is L7.
7. It forwards host port 8002 on 127.0.0.1 only to container port 8001. Without the address, Docker publishes on all interfaces, which can make the app reachable from outside the machine and around your firewall rules.
8. The TLS handshake and encryption, one more hop (copying the request and response through nginx), and connection setup to the upstream when the keep-alive pool was smaller than the concurrency.

</details>

## Clean up

```bash
pkill -f 'uvicorn app:app'
sudo rm -f /etc/nginx/sites-enabled/lab-proxy /etc/nginx/sites-available/lab-proxy
sudo rm -rf /etc/nginx/lab-tls
sudo nginx -t && sudo systemctl stop nginx
docker rm -f model 2>/dev/null
docker network rm labnet 2>/dev/null
docker image rm lab-model curlimages/curl python:3.13-slim 2>/dev/null
rm -rf ~/netlab/07
```

To remove the load testers too: `sudo apt remove hey wrk`. In Wireshark, clear the TLS key log filename.
