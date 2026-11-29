import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { HTTPException } from "hono/http-exception";
import { createApp } from "./app.ts";
import type { Scheduler } from "./generated/types/index.ts";
import { schedulerSchema } from "./generated/valibot/index.ts";
import { createCollection } from "./store/collection.ts";
import type { Collection } from "./store/collection.ts";
import { openDatabase } from "./store/database.ts";

const scheduler: Scheduler = {
  id: "discord:morning-brief",
  input: "今日の予定を教えてほしい。",
  schedule: "0 8 * * *",
  once: false,
};

function setup() {
  const db = openDatabase(":memory:");
  const schedulers = createCollection(db, "schedulers", schedulerSchema);
  return { app: createApp({ schedulers }), schedulers };
}

function put(app: ReturnType<typeof createApp>, id: string, body: unknown) {
  return app.request(`/schedulers/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function assertProblem(
  res: Response,
  status: number,
  title: string,
  detail?: string,
) {
  assert.equal(res.status, status);
  assert.match(
    res.headers.get("content-type") ?? "",
    /^application\/problem\+json/,
  );
  assert.deepEqual(await res.json(), {
    type: "about:blank",
    title,
    status,
    ...(detail === undefined ? {} : { detail }),
  });
}

const INVALID_ID =
  "id は英数字で始まり、英数字と . _ : - だけを含む 128 文字以内の文字列で指定する。";
const INVALID_SCHEDULE =
  "schedule は cron の書式 (分・時・日・月・曜日の 5 欄) で指定する。";
const INVALID_BODY = "body が定義に合わない。";
const NOT_FOUND = "指定した定期実行が存在しない。";

test("GET /schedulers は store の中身を返す", async () => {
  const { app, schedulers } = setup();
  await schedulers.put(scheduler.id, scheduler);

  const res = await app.request("/schedulers");

  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), [scheduler]);
});

test("GET /schedulers/{id} は在れば 200、無ければ 404 を返す", async () => {
  const { app, schedulers } = setup();
  await schedulers.put(scheduler.id, scheduler);

  const found = await app.request(`/schedulers/${scheduler.id}`);
  assert.equal(found.status, 200);
  assert.deepEqual(await found.json(), scheduler);

  await assertProblem(
    await app.request("/schedulers/missing"),
    404,
    "Not Found",
    NOT_FOUND,
  );
});

test("GET /schedulers/{id} は不正な ID に 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await app.request("/schedulers/-bad"),
    400,
    "Bad Request",
    INVALID_ID,
  );
});

test("PUT /schedulers/{id} は作成で 201、置き換えで 200 を返す", async () => {
  const { app, schedulers } = setup();
  const body = { input: scheduler.input, schedule: scheduler.schedule };

  const created = await put(app, scheduler.id, body);
  assert.equal(created.status, 201);
  assert.deepEqual(await created.json(), scheduler);

  const replaced = await put(app, scheduler.id, { ...body, once: true });
  assert.equal(replaced.status, 200);
  assert.deepEqual(await replaced.json(), { ...scheduler, once: true });
  assert.deepEqual(await schedulers.get(scheduler.id), {
    ...scheduler,
    once: true,
  });
});

test("PUT /schedulers/{id} は不正な ID に 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await put(app, "-bad", { input: "a", schedule: "0 8 * * *" }),
    400,
    "Bad Request",
    INVALID_ID,
  );
});

test("PUT /schedulers/{id} は cron として誤った schedule に 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await put(app, "a", { input: "a", schedule: "* * * * * *" }),
    400,
    "Bad Request",
    INVALID_SCHEDULE,
  );
});

test("PUT /schedulers/{id} は 5 欄でない schedule に 400 を返す", async () => {
  const { app } = setup();

  for (const schedule of ["2030-01-01T00:00:00", "@daily", "abc"]) {
    await assertProblem(
      await put(app, "a", { input: "a", schedule }),
      400,
      "Bad Request",
      INVALID_SCHEDULE,
    );
  }
});

test("PUT /schedulers/{id} は定義に合わない body に 400 を返す", async () => {
  const { app } = setup();

  // 未知の項目
  await assertProblem(
    await put(app, "a", { input: "a", schedule: "0 8 * * *", extra: 1 }),
    400,
    "Bad Request",
    INVALID_BODY,
  );
  // Content-Type が JSON でない
  await assertProblem(
    await app.request("/schedulers/a", { method: "PUT", body: "x" }),
    400,
    "Bad Request",
    INVALID_BODY,
  );
});

test("PUT /schedulers/{id} は壊れた JSON に detail 無しの 400 を返す", async () => {
  const { app } = setup();

  const logged = mock.method(console, "error", () => {});
  let res: Response;
  try {
    res = await put(app, "a", "{");
  } finally {
    logged.mock.restore();
  }

  assert.equal(logged.mock.callCount(), 0);
  await assertProblem(res, 400, "Bad Request");
});

test("DELETE /schedulers/{id} は消したら 204、無ければ 404 を返す", async () => {
  const { app, schedulers } = setup();
  await schedulers.put(scheduler.id, scheduler);

  const deleted = await app.request(`/schedulers/${scheduler.id}`, {
    method: "DELETE",
  });
  assert.equal(deleted.status, 204);
  assert.equal(await deleted.text(), "");

  await assertProblem(
    await app.request(`/schedulers/${scheduler.id}`, { method: "DELETE" }),
    404,
    "Not Found",
    NOT_FOUND,
  );
});

test("DELETE /schedulers/{id} は不正な ID に 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await app.request("/schedulers/-bad", { method: "DELETE" }),
    400,
    "Bad Request",
    INVALID_ID,
  );
});

test("GET /schedulers は store が例外を投げると 500 の Failure を返す", async () => {
  const thrown = new Error("secret");
  const schedulers: Collection<Scheduler> = {
    get: async () => undefined,
    list: async () => {
      throw thrown;
    },
    put: async () => ({ created: true }),
    delete: async () => false,
  };
  const app = createApp({ schedulers });

  const logged = mock.method(console, "error", () => {});
  let res: Response;
  try {
    res = await app.request("/schedulers");
  } finally {
    logged.mock.restore();
  }

  assert.equal(logged.mock.callCount(), 1);
  assert.equal(logged.mock.calls[0].arguments[0], thrown);
  await assertProblem(res, 500, "Internal Server Error");
});

test("GET /schedulers は store が 5xx の HTTPException を投げると原因を記録して返す", async () => {
  const thrown = new HTTPException(503);
  const schedulers: Collection<Scheduler> = {
    get: async () => undefined,
    list: async () => {
      throw thrown;
    },
    put: async () => ({ created: true }),
    delete: async () => false,
  };
  const app = createApp({ schedulers });

  const logged = mock.method(console, "error", () => {});
  let res: Response;
  try {
    res = await app.request("/schedulers");
  } finally {
    logged.mock.restore();
  }

  assert.equal(logged.mock.callCount(), 1);
  assert.equal(logged.mock.calls[0].arguments[0], thrown);
  await assertProblem(res, 503, "Service Unavailable");
});
