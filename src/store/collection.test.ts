import { mkdtempSync, rmSync } from "node:fs";
import { Database } from "bun:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, expect } from "bun:test";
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

  expect(await schedulers.get(morning.id)).toBe(undefined);
  expect(await schedulers.put(evening.id, evening)).toStrictEqual({
    created: true,
  });
  expect(await schedulers.put(morning.id, morning)).toStrictEqual({
    created: true,
  });
  expect(
    await schedulers.put(morning.id, { ...morning, once: true }),
  ).toStrictEqual({
    created: false,
  });

  expect(await schedulers.get(morning.id)).toStrictEqual({
    ...morning,
    once: true,
  });
  expect(await schedulers.list()).toStrictEqual([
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

  expect(
    (await schedulers.list()).map((scheduler) => scheduler.id),
  ).toStrictEqual([...ids].sort());
});

test("delete は在れば true、無ければ false を返す", async () => {
  const db = openDatabase(":memory:");
  const schedulers = createCollection(db, "schedulers", schedulerSchema);
  await schedulers.put(morning.id, morning);

  expect(await schedulers.delete(morning.id)).toBe(true);
  expect(await schedulers.get(morning.id)).toBe(undefined);
  expect(await schedulers.delete(morning.id)).toBe(false);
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
    expect(await schedulers.get(morning.id)).toStrictEqual(morning);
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

  await expect(schedulers.get("broken")).rejects.toThrow();
  await expect(schedulers.list()).rejects.toThrow();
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
    const error = await run().then(
      () => {
        throw new Error("例外が投げられなかった。");
      },
      (e: unknown) => e as Error,
    );
    expect(error.message).toMatch(/schedulers/);
    expect(error.message).toMatch(/broken/);
    expect(error.message).toMatch(/once/);
    expect(error.message.includes(marker)).toBeFalsy();
    expect(error.cause).toBe(undefined);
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
    const error = await run().then(
      () => {
        throw new Error("例外が投げられなかった。");
      },
      (e: unknown) => e as Error,
    );
    expect(error.message).toMatch(/broken/);
    expect(error.message.includes(marker)).toBeFalsy();
    expect(error.cause).toBe(undefined);
  }
});

test("user_version が 2 より大きいファイルを開くと例外になる", () => {
  const dir = mkdtempSync(join(tmpdir(), "todaimori-"));
  try {
    const path = join(dir, "todaimori.sqlite");
    const raw = new Database(path);
    raw.run("pragma user_version = 3");
    raw.close();

    expect(() => openDatabase(path)).toThrow();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("table の作成に失敗したら user_version を 0 のまま残す", () => {
  const dir = mkdtempSync(join(tmpdir(), "todaimori-"));
  try {
    const path = join(dir, "todaimori.sqlite");
    const raw = new Database(path);
    raw.run("create table schedulers (id text)");
    raw.close();

    expect(() => openDatabase(path)).toThrow(/already exists/);

    const check = new Database(path);
    try {
      expect(
        Number(
          check
            .prepare<{ user_version: unknown }, []>("pragma user_version")
            .get()?.user_version,
        ),
      ).toBe(0);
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
    const raw = new Database(path);
    raw.run("pragma user_version = -1");
    raw.close();

    const db = openDatabase(path);
    try {
      expect(db.prepare("select * from schedulers").all()).toStrictEqual([]);
      expect(db.prepare("select * from conversations").all()).toStrictEqual([]);
      expect(
        Number(
          db.prepare<{ user_version: unknown }, []>("pragma user_version").get()
            ?.user_version,
        ),
      ).toBe(2);
    } finally {
      db.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
