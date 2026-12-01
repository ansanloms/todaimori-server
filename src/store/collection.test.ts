import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { Scheduler } from "../schemas/Scheduler.ts";
import { schedulerSchema } from "../schemas/Scheduler.ts";
import { createCollection } from "./collection.ts";
import { openDatabase } from "./database.ts";

const morning: Scheduler = {
  id: "discord:morning-brief",
  input: "今日の予定を教えてほしい。",
  schedule: "0 8 * * *",
  once: false,
};
const evening: Scheduler = { ...morning, id: "discord:evening", once: true };

test("put は作成と置き換えで created が変わり、get と list で読める", async () => {
  const db = openDatabase(":memory:");
  const schedulers = createCollection(db, "schedulers", schedulerSchema);

  assert.equal(await schedulers.get(morning.id), undefined);
  assert.deepEqual(await schedulers.put(evening.id, evening), {
    created: true,
  });
  assert.deepEqual(await schedulers.put(morning.id, morning), {
    created: true,
  });
  assert.deepEqual(
    await schedulers.put(morning.id, { ...morning, once: true }),
    {
      created: false,
    },
  );

  assert.deepEqual(await schedulers.get(morning.id), {
    ...morning,
    once: true,
  });
  assert.deepEqual(await schedulers.list(), [
    evening,
    { ...morning, once: true },
  ]);
});

test("list は登録の順によらず ID の昇順で返す", async () => {
  const db = openDatabase(":memory:");
  const schedulers = createCollection(db, "schedulers", schedulerSchema);
  const ids = ["b", "a:1", "B", "a", "a.1"];
  for (const id of ids) {
    await schedulers.put(id, { ...morning, id });
  }

  assert.deepEqual(
    (await schedulers.list()).map((scheduler) => scheduler.id),
    [...ids].sort(),
  );
});

test("delete は在れば true、無ければ false を返す", async () => {
  const db = openDatabase(":memory:");
  const schedulers = createCollection(db, "schedulers", schedulerSchema);
  await schedulers.put(morning.id, morning);

  assert.equal(await schedulers.delete(morning.id), true);
  assert.equal(await schedulers.get(morning.id), undefined);
  assert.equal(await schedulers.delete(morning.id), false);
});

test("ファイルに書いて閉じて開き直しても読める", async () => {
  const dir = mkdtempSync(join(tmpdir(), "todaimori-"));
  try {
    const path = join(dir, "todaimori.sqlite");
    const first = openDatabase(path);
    await createCollection(first, "schedulers", schedulerSchema).put(
      morning.id,
      morning,
    );
    first.close();

    const second = openDatabase(path);
    const schedulers = createCollection(second, "schedulers", schedulerSchema);
    assert.deepEqual(await schedulers.get(morning.id), morning);
    second.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("body が schema に合わない行を読むと例外になる", async () => {
  const db = openDatabase(":memory:");
  db.prepare("insert into schedulers (id, body) values (?, ?)").run(
    "broken",
    JSON.stringify({ id: "broken" }),
  );
  const schedulers = createCollection(db, "schedulers", schedulerSchema);

  await assert.rejects(schedulers.get("broken"));
  await assert.rejects(schedulers.list());
});

test("schema に合わない行の例外は table・id・項目の path を持ち、値を持たない", async () => {
  const marker = "SECRET-MARKER";
  const db = openDatabase(":memory:");
  db.prepare("insert into schedulers (id, body) values (?, ?)").run(
    "broken",
    JSON.stringify({ ...morning, once: marker }),
  );
  const schedulers = createCollection(db, "schedulers", schedulerSchema);

  for (const run of [() => schedulers.get("broken"), () => schedulers.list()]) {
    await assert.rejects(run, (error: Error) => {
      assert.match(error.message, /schedulers/);
      assert.match(error.message, /broken/);
      assert.match(error.message, /once/);
      assert.ok(!error.message.includes(marker));
      assert.equal(error.cause, undefined);
      return true;
    });
  }
});

test("JSON として読めない body の例外は値を持たない", async () => {
  const marker = "SECRET-MARKER";
  const db = openDatabase(":memory:");
  db.prepare("insert into schedulers (id, body) values (?, ?)").run(
    "broken",
    `{"input": "${marker}`,
  );
  const schedulers = createCollection(db, "schedulers", schedulerSchema);

  for (const run of [() => schedulers.get("broken"), () => schedulers.list()]) {
    await assert.rejects(run, (error: Error) => {
      assert.match(error.message, /broken/);
      assert.ok(!error.message.includes(marker));
      assert.equal(error.cause, undefined);
      return true;
    });
  }
});

test("user_version が 2 より大きいファイルを開くと例外になる", () => {
  const dir = mkdtempSync(join(tmpdir(), "todaimori-"));
  try {
    const path = join(dir, "todaimori.sqlite");
    const raw = new DatabaseSync(path);
    raw.exec("pragma user_version = 3");
    raw.close();

    assert.throws(() => openDatabase(path));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("table の作成に失敗したら user_version を 0 のまま残す", () => {
  const dir = mkdtempSync(join(tmpdir(), "todaimori-"));
  try {
    const path = join(dir, "todaimori.sqlite");
    const raw = new DatabaseSync(path);
    raw.exec("create table schedulers (id text)");
    raw.close();

    assert.throws(() => openDatabase(path), /already exists/);

    const check = new DatabaseSync(path);
    try {
      assert.equal(
        Number(check.prepare("pragma user_version").get()?.user_version),
        0,
      );
    } finally {
      check.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("負の版のファイルを開くと schedulers と conversations の両方が出来る", () => {
  const dir = mkdtempSync(join(tmpdir(), "todaimori-"));
  try {
    const path = join(dir, "todaimori.sqlite");
    const raw = new DatabaseSync(path);
    raw.exec("pragma user_version = -1");
    raw.close();

    const db = openDatabase(path);
    try {
      assert.deepEqual(db.prepare("select * from schedulers").all(), []);
      assert.deepEqual(db.prepare("select * from conversations").all(), []);
      assert.equal(
        Number(db.prepare("pragma user_version").get()?.user_version),
        2,
      );
    } finally {
      db.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("版 1 のファイルを開くと conversations が出来て、schedulers の中身が残る", async () => {
  const dir = mkdtempSync(join(tmpdir(), "todaimori-"));
  try {
    const path = join(dir, "todaimori.sqlite");
    const raw = new DatabaseSync(path);
    raw.exec(`
      create table schedulers (id text primary key, body text not null);
      pragma user_version = 1;
    `);
    raw
      .prepare("insert into schedulers (id, body) values (?, ?)")
      .run(morning.id, JSON.stringify(morning));
    raw.close();

    const db = openDatabase(path);
    try {
      const schedulers = createCollection(db, "schedulers", schedulerSchema);
      assert.deepEqual(await schedulers.list(), [morning]);
      assert.deepEqual(db.prepare("select * from conversations").all(), []);
      assert.equal(
        Number(db.prepare("pragma user_version").get()?.user_version),
        2,
      );
    } finally {
      db.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
