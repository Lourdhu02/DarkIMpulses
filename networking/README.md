# Networking

From packets to production: protocols from first principles, seen on the wire in WSL labs,
rebuilt in Python, and tested in proctored quizzes.

Start with [PLAN.md](PLAN.md). It sets the order, the pace and the rules.

## Folder map

| Path | What it is |
|---|---|
| [PLAN.md](PLAN.md) | Phases 0 to 8, the daily hour, sources and progress |
| [labs/](labs) | Hands-on labs in Ubuntu on WSL, one folder each, run in order |
| [build/SPECS.md](build/SPECS.md) | Specs for the 7 Python builds; your code goes next to it in `build/` |
| [questions.md](questions.md) | Explain-out-loud question bank with a review tracker |
| [notes/](notes) | Your own notes, written after each lab or build |
| [../quiz/banks/networking/](../quiz/banks/networking) | 13 quiz banks for the dashboard quiz |

## Labs

| # | Lab |
|---|---|
| 00 | [Setup and first capture](labs/00-setup/README.md) |
| 01 | [The journey of a URL](labs/01-big-picture/README.md) |
| 02 | [HTTP and DNS by hand](labs/02-application/README.md) |
| 03 | [TLS and certificates](labs/03-tls/README.md) |
| 04 | [TCP states, loss and congestion](labs/04-transport/README.md) |
| 05 | [Network namespaces: links, bridges, routers, NAT](labs/05-network/README.md) |
| 06 | [ARP and how a switch learns](labs/06-link/README.md) |
| 07 | [A model endpoint behind nginx](labs/07-production/README.md) |

## Builds

`http_server.py`, `dns_query.py`, `chat_server`, `udp_reliable.py`, `port_scanner.py`,
`subnet.py`, `traceroute.py`. Lab 04 branch B uses `udp_reliable.py`, so build it before that step.

## Quizzes

Run `python dashboard/app.py` from the repo root and pick the networking track.
The bank format is in [quiz/SCHEMA.md](../quiz/SCHEMA.md).
