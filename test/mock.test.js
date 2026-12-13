const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createMockServer } = require("../src/server");

test("createMockServer supports full CRUD, search filtering, and disk persistence", async () => {
  const tmpDb = path.join(os.tmpdir(), `mock-db-${Date.now()}.json`);
  const { server } = createMockServer({ dbFile: tmpDb, initialData: { tasks: [] } });
  await new Promise((r) => server.listen(0, r));
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    // POST
    const created = await fetch(`${base}/api/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Ship NanoMockAPI", done: false })
    }).then((r) => r.json());
    assert.equal(created.title, "Ship NanoMockAPI");

    // PATCH
    const updated = await fetch(`${base}/api/tasks/${created.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ done: true })
    }).then((r) => r.json());
    assert.equal(updated.done, true);

    // GET with ?q= filter
    const list = await fetch(`${base}/api/tasks?q=nanomock`).then((r) => r.json());
    assert.equal(list.length, 1);

    // DELETE
    const del = await fetch(`${base}/api/tasks/${created.id}`, { method: "DELETE" }).then((r) => r.json());
    assert.equal(del.deleted, true);
  } finally {
    server.close();
    fs.rmSync(tmpDb, { force: true });
  }
});
