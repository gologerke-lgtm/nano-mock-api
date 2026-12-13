#!/usr/bin/env node
const path = require("node:path");
const { createMockServer } = require("./server");

const args = process.argv.slice(2);
let port = Number(process.env.PORT || 4900);
let dbFile = process.env.MOCK_DB || "";
let delayMs = 0;

for (let i = 0; i < args.length; i++) {
  if (args[i] === "--port" || args[i] === "-p") port = Number(args[++i]);
  else if (args[i] === "--db" || args[i] === "-f") dbFile = path.resolve(args[++i]);
  else if (args[i] === "--delay" || args[i] === "-d") delayMs = Number(args[++i]);
}

const { server } = createMockServer({ dbFile, delayMs });
server.listen(port, () => {
  console.log(`NanoMockAPI running on http://localhost:${port}${dbFile ? ` (db: ${dbFile})` : ""}`);
});
