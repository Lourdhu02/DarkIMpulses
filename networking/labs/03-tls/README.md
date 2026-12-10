# 03 · TLS and certificates

You'll read a real certificate chain, make your own certificate, serve it with nginx, and find the SNI in a TLS 1.3 ClientHello.

## Before you start

- Lab 00 done: `openssl`, `nginx`, `tcpdump` installed, nginx stopped.
- sudo: yes, for nginx config, copying the key, and tcpdump.
- Time: about 75 minutes.
- Ports used: 8443 on localhost.

## Steps

1. Connect to a real server and print the chain it sends.

   ```bash
   mkdir -p ~/netlab/03 && cd ~/netlab/03
   openssl s_client -connect example.com:443 -servername example.com -showcerts </dev/null > s_client.txt 2>&1
   grep -E '^ *[0-9]+ s:|^ *i:|Protocol|Cipher is|Verify return code' s_client.txt
   ```

   Look for: the chain lines `0 s:CN=example.com` with its issuer `i:...`, then `1 s:` equal to that issuer, and so on up; `Protocol: TLSv1.3`; `Verify return code: 0 (ok)`.

2. Save the server's own (leaf) certificate and read it.

   ```bash
   openssl s_client -connect example.com:443 -servername example.com </dev/null 2>/dev/null \
     | openssl x509 -out example.crt
   openssl x509 -in example.crt -noout -text | less
   ```

   Look for: `Issuer:`, `Validity` (`Not Before`, `Not After`), `Subject:`, `Public Key Algorithm`, and the `X509v3 Subject Alternative Name` list of names the certificate is valid for.

3. Pull out only the fields you care about.

   ```bash
   openssl x509 -in example.crt -noout -subject -issuer -dates -ext subjectAltName
   openssl x509 -in example.crt -noout -fingerprint -sha256
   ```

   Look for: `notAfter=` (the expiry date) and `DNS:example.com` in the SAN list.

4. See what SNI does: ask the same IP without the name.

   ```bash
   openssl s_client -connect example.com:443 -noservername </dev/null 2>&1 | grep -E 'alert|s:|Verify return' | head -5
   ```

   Look for: `alert handshake failure` (`SSL alert number 40`). Without SNI, a server that hosts many sites does not know which certificate to send, and this one refuses. Other servers send a default certificate instead.

5. Make a self-signed certificate with a SAN for `lab.test`, `localhost` and `127.0.0.1`.

   ```bash
   cd ~/netlab/03
   openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -noenc -days 30 \
     -keyout lab.key -out lab.crt -subj "/CN=lab.test" \
     -addext "subjectAltName=DNS:lab.test,DNS:localhost,IP:127.0.0.1"
   openssl x509 -in lab.crt -noout -subject -issuer -dates -ext subjectAltName
   ```

   Look for: `subject=CN=lab.test` and `issuer=CN=lab.test` (the same: self-signed), and `DNS:lab.test, DNS:localhost, IP Address:127.0.0.1`.

6. Give the certificate to nginx and add a site on port 8443.

   ```bash
   sudo mkdir -p /etc/nginx/lab-tls
   sudo cp ~/netlab/03/lab.crt ~/netlab/03/lab.key /etc/nginx/lab-tls/
   sudo chmod 600 /etc/nginx/lab-tls/lab.key
   sudo tee /etc/nginx/sites-available/lab-tls > /dev/null <<'EOF'
   server {
       listen 127.0.0.1:8443 ssl;
       http2 on;
       server_name lab.test localhost;

       ssl_certificate     /etc/nginx/lab-tls/lab.crt;
       ssl_certificate_key /etc/nginx/lab-tls/lab.key;
       ssl_protocols       TLSv1.3;

       location / {
           default_type text/plain;
           return 200 "hello over tls\n";
       }
   }
   EOF
   sudo ln -s /etc/nginx/sites-available/lab-tls /etc/nginx/sites-enabled/lab-tls
   sudo nginx -t && sudo systemctl start nginx
   ss -tln | grep 8443
   ```

   Look for: `syntax is ok` and `test is successful` from `nginx -t`, then a `LISTEN` line for `127.0.0.1:8443`.

7. Try it without trusting the certificate, then with it.

   ```bash
   curl https://localhost:8443/
   curl --cacert ~/netlab/03/lab.crt https://localhost:8443/
   curl --cacert ~/netlab/03/lab.crt --resolve lab.test:8443:127.0.0.1 https://lab.test:8443/
   curl --cacert ~/netlab/03/lab.crt https://127.0.0.1:8443/
   ```

   Look for: the first fails with `SSL certificate problem: self-signed certificate`; the other three print `hello over tls`, because each name is in the SAN.

8. Ask for a name that is not in the SAN.

   ```bash
   curl --cacert ~/netlab/03/lab.crt --resolve other.test:8443:127.0.0.1 https://other.test:8443/
   ```

   Look for: an error starting `SSL: no alternative certificate subject name matches target host` and naming `other.test`. The chain is trusted, but the name does not match.

9. Capture the handshake. Start tcpdump in tab 1.

   ```bash
   cd ~/netlab/03
   sudo tcpdump -i lo -Z "$USER" -w tls13.pcap 'tcp port 8443'
   ```

   Look for: `listening on lo`.

10. In tab 2, make one request and save the session keys so Wireshark can decrypt it. Then stop tab 1 with Ctrl+C.

    ```bash
    cd ~/netlab/03
    SSLKEYLOGFILE=~/netlab/03/keys.log curl -s --cacert lab.crt --resolve lab.test:8443:127.0.0.1 https://lab.test:8443/
    wc -l keys.log
    ```

    Look for: `hello over tls`, and `keys.log` with about 5 lines (TLS 1.3 secrets).

11. Open `tls13.pcap` in Wireshark and find the ClientHello and its SNI.

    ```bash
    # Wireshark display filters
    tls.handshake.type == 1
    tls.handshake.extensions_server_name
    tls.handshake.type == 2
    ```

    Look for: in the ClientHello, `Extension: server_name` with `Server Name: lab.test`, `Extension: supported_versions` listing `TLS 1.3`, `Extension: key_share`, and `Extension: application_layer_protocol_negotiation` offering `h2`. In the ServerHello (type 2), the chosen cipher suite and `supported_versions: TLS 1.3`.

12. Decrypt the rest. In Wireshark: Edit > Preferences > Protocols > TLS > "(Pre)-Master-Secret log filename",
    choose `\\wsl$\Ubuntu\home\<you>\netlab\03\keys.log`, then press OK.

    ```bash
    # Wireshark display filters
    tls.handshake
    http2
    ```

    Look for: the encrypted handshake messages now show as `Encrypted Extensions`, `Certificate`, `Certificate Verify`, `Finished`, and `http2` shows the `HEADERS` frame with `:path: /`. Count the round trips: the request leaves after one RTT of handshake.

## Questions

Write the answers in `notes/03-tls.md`.

1. How does HTTPS keep data secret, and how does the browser know the server is real?
2. Why does TLS use both asymmetric and symmetric crypto?
3. What does a certificate prove, and what does it not prove?
4. Walk the example.com chain: who signed what, and where does trust start?
5. Why does SNI exist, and why can anyone on the path read it?
6. Why did `curl` fail in step 7 and step 8, and how are the two failures different?
7. How many round trips does the TLS 1.3 handshake take, and what does 0-RTT change?
8. Why can Wireshark decrypt the capture only with `keys.log`, and why is that file as secret as the private key?

<details>
<summary>Answers</summary>

1. Secret: both sides agree on a shared key with (EC)DHE key exchange, then encrypt everything with a fast symmetric cipher (AES-GCM or ChaCha20). Real: the server sends a certificate chain that ends at a CA the browser already trusts, and proves it holds the certificate's private key by signing the handshake (CertificateVerify). The browser also checks the name is in the SAN and the date is valid.
2. Asymmetric crypto solves the key-agreement and identity problems without a shared secret, but it is slow. Symmetric crypto is fast for bulk data but needs a shared key. TLS uses the first to set up the second.
3. It proves that a CA checked that whoever asked controls the names in the SAN, and binds those names to a public key until the expiry date. It does not prove the site is honest or safe.
4. The leaf (`CN=example.com`) is signed by an issuing CA, which is signed by an intermediate, which chains to a root. The root is in the trust store of the OS or browser; trust starts there, not in anything the server sends.
5. One IP address hosts many HTTPS sites, and the server has to pick the certificate before any encryption exists. So the name travels in the clear in the ClientHello. Encrypted Client Hello (ECH) is the fix being deployed.
6. Step 7: the issuer is not trusted (no path to a known root). Step 8: the issuer is trusted via `--cacert`, but the requested name is not in the SAN. Trust and name matching are two separate checks.
7. One RTT: the ClientHello already carries a key share, so the server can answer with its share and encrypted data at once. With 0-RTT on resumption, the client sends application data in its first flight, at the cost of possible replay, so only idempotent requests should use it.
8. TLS 1.3 uses ephemeral key exchange (forward secrecy), so even the server's private key cannot decrypt a recording. The key log holds the per-session secrets; anyone with it can read that session.

</details>

## Clean up

```bash
sudo rm -f /etc/nginx/sites-enabled/lab-tls /etc/nginx/sites-available/lab-tls
sudo rm -rf /etc/nginx/lab-tls
sudo nginx -t && sudo systemctl stop nginx
rm -f ~/netlab/03/keys.log ~/netlab/03/lab.key ~/netlab/03/tls13.pcap
```

Lab 07 makes a new certificate the same way, so you can also delete `lab.crt` and the folder.
In Wireshark, clear the key log filename under Preferences > Protocols > TLS.
