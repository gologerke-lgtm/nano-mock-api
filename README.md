# nano-mock-api

Zero-dependency Node.js **Instant JSON REST API Mock Server** with persistent disk storage, `?q=` search filtering, latency simulation (`--delay`), and a live web inspector.

## Quick Start

```bash
# Start live server & inspector on http://localhost:4900
node src/cli.js --port 4900 --db ./data/mock.json
```

## Endpoints
- `GET /api/:resource?q=term&limit=10` — List & filter records
- `POST /api/:resource` — Create a new record
- `GET|PUT|PATCH|DELETE /api/:resource/:id` — Manage single records

## Run Tests

```bash
npm test
```
