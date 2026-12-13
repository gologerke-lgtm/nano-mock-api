const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

function createMockServer(options = {}) {
  const dbFile = options.dbFile || "";
  const defaultDelayMs = Number(options.delayMs || 0);
  let db = structuredClone(
    options.initialData || {
      routes: [
        { id: "1", stage: "Kahawa South", destination: "CBD Archives", fareKes: 70, peakFareKes: 100 },
        { id: "2", stage: "Roysambu", destination: "Westlands", fareKes: 60, peakFareKes: 80 }
      ],
      users: [
        { id: "1", name: "Gologer", role: "admin" }
      ]
    }
  );

  if (dbFile && fs.existsSync(dbFile)) {
    try {
      db = JSON.parse(fs.readFileSync(dbFile, "utf8"));
    } catch {}
  }

  function saveDb() {
    if (!dbFile) return;
    fs.mkdirSync(path.dirname(path.resolve(dbFile)), { recursive: true });
    fs.writeFileSync(dbFile, JSON.stringify(db, null, 2));
  }

  const UI_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>NanoMockAPI — Instant JSON REST Server</title>
  <style>
    :root { --bg: #0f172a; --card: #1e293b; --accent: #a78bfa; --ok: #10b981; --text: #f8fafc; --muted: #94a3b8; }
    * { box-sizing: border-box; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    body { margin: 0; background: var(--bg); color: var(--text); padding: 20px; max-width: 960px; margin-inline: auto; }
    header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; flex-wrap: wrap; gap: 10px; }
    h1 { margin: 0; font-size: 1.25rem; color: var(--accent); }
    .card { background: var(--card); border: 1px solid #334155; border-radius: 12px; padding: 14px; margin-bottom: 14px; }
    .label { font-size: 0.72rem; color: var(--muted); text-transform: uppercase; margin-bottom: 8px; }
    .row { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
    input, textarea, button { padding: 9px 12px; border-radius: 8px; border: 1px solid #334155; background: #020617; color: var(--text); font-size: 0.84rem; }
    input { flex: 1; min-width: 180px; }
    textarea { width: 100%; min-height: 75px; }
    button { background: var(--accent); color: #1e1b4b; font-weight: 700; border: none; cursor: pointer; }
    button.sec { background: #334155; color: var(--text); }
    pre { margin: 8px 0 0; background: #020617; padding: 12px; border-radius: 8px; overflow-x: auto; font-size: 0.8rem; color: #e2e8f0; }
  </style>
</head>
<body>
  <header>
    <h1>NanoMockAPI</h1>
    <span style="font-size:0.8rem;color:var(--muted);">Instant CRUD on /api/:resource</span>
  </header>

  <div class="card">
    <div class="label">Create Record (POST /api/:resource)</div>
    <div class="row">
      <input id="resName" value="routes" placeholder="Resource name (e.g. routes, orders)" />
      <button class="sec" onclick="loadDb()">Refresh State</button>
    </div>
    <textarea id="jsonBody">{"stage": "Githurai 45", "destination": "CBD", "fareKes": 60, "peakFareKes": 90}</textarea>
    <div class="row" style="margin-top:8px;">
      <button onclick="createItem()">POST Record</button>
    </div>
  </div>

  <div class="card">
    <div class="label">Live In-Memory / Disk Database State</div>
    <pre id="dbOut">Loading...</pre>
  </div>

  <script>
    async function loadDb() {
      const data = await fetch("/_db").then(r => r.json());
      document.getElementById("dbOut").textContent = JSON.stringify(data, null, 2);
    }
    async function createItem() {
      const resName = document.getElementById("resName").value.trim() || "items";
      const body = document.getElementById("jsonBody").value;
      await fetch("/api/" + encodeURIComponent(resName), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body
      });
      loadDb();
    }
    loadDb();
  </script>
</body>
</html>`;

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const delay = Number(url.searchParams.get("delay") || defaultDelayMs);
    if (delay > 0) await new Promise((r) => setTimeout(r, Math.min(delay, 5000)));

    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

    if (req.method === "OPTIONS") {
      res.writeHead(204);
      return res.end();
    }

    if (req.method === "GET" && url.pathname === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(UI_HTML);
    }

    if (req.method === "GET" && url.pathname === "/_db") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(db));
    }

    const parts = url.pathname.split("/").filter(Boolean);
    if (parts[0] !== "api" || !parts[1]) {
      res.writeHead(404, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "Use /api/:resource" }));
    }

    const resource = parts[1];
    const itemId = parts[2];
    if (!Array.isArray(db[resource])) db[resource] = [];

    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString("utf8");
    let payload = {};
    if (raw) {
      try {
        payload = JSON.parse(raw);
      } catch {
        res.writeHead(400, { "Content-Type": "application/json" });
        return res.end(JSON.stringify({ error: "Invalid JSON body" }));
      }
    }

    // Collection routes: /api/:resource
    if (!itemId) {
      if (req.method === "GET") {
        let list = db[resource];
        const q = (url.searchParams.get("q") || "").trim().toLowerCase();
        if (q) {
          list = list.filter((item) => JSON.stringify(item).toLowerCase().includes(q));
        }
        const limit = Number(url.searchParams.get("limit") || 0);
        if (limit > 0) list = list.slice(0, limit);
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify(list));
      }

      if (req.method === "POST") {
        const created = { id: payload.id ? String(payload.id) : crypto.randomUUID().slice(0, 8), ...payload };
        db[resource].push(created);
        saveDb();
        res.writeHead(201, { "Content-Type": "application/json" });
        return res.end(JSON.stringify(created));
      }
    }

    // Item routes: /api/:resource/:id
    const idx = db[resource].findIndex((item) => String(item.id) === String(itemId));
    if (idx === -1) {
      res.writeHead(404, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "Record not found" }));
    }

    if (req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(db[resource][idx]));
    }

    if (req.method === "PUT" || req.method === "PATCH") {
      db[resource][idx] =
        req.method === "PUT"
          ? { id: String(itemId), ...payload }
          : { ...db[resource][idx], ...payload, id: String(itemId) };
      saveDb();
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(db[resource][idx]));
    }

    if (req.method === "DELETE") {
      const [removed] = db[resource].splice(idx, 1);
      saveDb();
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ deleted: true, item: removed }));
    }

    res.writeHead(405, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Method not allowed" }));
  });

  return { server, db };
}

module.exports = { createMockServer };
