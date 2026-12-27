import { test, expect } from "bun:test";
import { ResponseFailure_invalidQuery } from "../examples/ResponseFailure.ts";
import type { Scheduler } from "../schemas/Scheduler.ts";
import {
  INVALID_ID,
  TRIGGERED,
  assertProblem,
  connect,
  readEvent,
  scheduler,
  sendJson,
  setup,
  trigger,
} from "../testing/app.ts";

const INVALID_SCHEDULE =
  "schedule は cron の書式 (分・時・日・月・曜日の 5 欄) で指定する。";
const INVALID_BODY = "body が定義に合わない。";
const NOT_FOUND = "指定した定期実行が存在しない。";

test("GET /schedulers は store の中身を返す", async () => {
  const { app, schedulers } = setup();
  await schedulers.put(scheduler.id, scheduler);

  const res = await app.request("/schedulers");

  expect(res.status).toBe(200);
  expect(await res.json()).toStrictEqual({
    items: [scheduler],
    limit: 100,
    offset: 0,
    count: 1,
  });
});

test("GET は保存されている schedule をそのまま返す", async () => {
  const { app, schedulers } = setup();
  const legacy = [
    { id: "a", input: "a", schedule: "0 8 * * MON", once: false },
    { id: "b", input: "b", schedule: " 0 8 * * * ", once: false },
    { id: "c", input: "c", schedule: "0\t8 * * *\t*", once: true },
    { id: "d", input: "d", schedule: "*/60 * * * *", once: false },
    { id: "e", input: "e", schedule: "0 0 31 2 *", once: false },
  ];
  for (const item of legacy) {
    await schedulers.put(item.id, item);
  }

  const list = await app.request("/schedulers");
  expect(list.status).toBe(200);
  expect(await list.json()).toStrictEqual({
    items: legacy,
    limit: 100,
    offset: 0,
    count: legacy.length,
  });

  for (const item of legacy) {
    const one = await app.request(`/schedulers/${item.id}`);
    expect(one.status).toBe(200);
    expect(await one.json()).toStrictEqual(item);
  }
});

test("GET /schedulers/{id} は在れば 200、無ければ 404 を返す", async () => {
  const { app, schedulers } = setup();
  await schedulers.put(scheduler.id, scheduler);

  const found = await app.request(`/schedulers/${scheduler.id}`);
  expect(found.status).toBe(200);
  expect(await found.json()).toStrictEqual(scheduler);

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

  const created = await sendJson(
    app,
    "PUT",
    `/schedulers/${scheduler.id}`,
    body,
  );
  expect(created.status).toBe(201);
  expect(await created.json()).toStrictEqual(scheduler);

  const replaced = await sendJson(app, "PUT", `/schedulers/${scheduler.id}`, {
    ...body,
    once: true,
  });
  expect(replaced.status).toBe(200);
  expect(await replaced.json()).toStrictEqual({ ...scheduler, once: true });
  expect(await schedulers.get(scheduler.id)).toStrictEqual({
    ...scheduler,
    once: true,
  });
});

test("PUT /schedulers/{id} は不正な ID に 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await sendJson(app, "PUT", "/schedulers/-bad", {
      input: "a",
      schedule: "0 8 * * *",
    }),
    400,
    "Bad Request",
    INVALID_ID,
  );
});

test("PUT /schedulers/{id} は cron として誤った schedule に 400 を返す", async () => {
  const { app } = setup();

  for (const schedule of ["* * * * * *", "abc"]) {
    await assertProblem(
      await sendJson(app, "PUT", "/schedulers/a", { input: "a", schedule }),
      400,
      "Bad Request",
      INVALID_SCHEDULE,
    );
  }
});

test("PUT /schedulers/{id} は schedule が無い・文字列でない・空文字の body に body の detail を返す", async () => {
  const { app } = setup();

  for (const body of [
    { input: "a" },
    { input: "a", schedule: 1 },
    { input: "a", schedule: "" },
  ]) {
    await assertProblem(
      await sendJson(app, "PUT", "/schedulers/a", body),
      400,
      "Bad Request",
      INVALID_BODY,
    );
  }
});

test("PUT /schedulers/{id} は決して来ない式を受け付ける", async () => {
  const { app } = setup();

  const res = await sendJson(app, "PUT", "/schedulers/a", {
    input: "a",
    schedule: "0 0 31 2 *",
  });

  expect(res.status).toBe(201);
});

test("PUT /schedulers/{id} は定義に合わない body に 400 を返す", async () => {
  const { app } = setup();

  // 未知の項目
  await assertProblem(
    await sendJson(app, "PUT", "/schedulers/a", {
      input: "a",
      schedule: "0 8 * * *",
      extra: 1,
    }),
    400,
    "Bad Request",
    INVALID_BODY,
  );
});

test("PUT /schedulers/{id} は壊れた JSON に detail 無しの 400 を返す", async () => {
  const { app, logger } = setup();

  const res = await sendJson(app, "PUT", "/schedulers/a", "{");

  expect(logger.errors().length).toBe(0);
  await assertProblem(res, 400, "Bad Request");
});

test("PUT /schedulers/{id} は Content-Type が application/json でない要求に detail 無しの 400 を返す", async () => {
  const { app } = setup();
  const body = JSON.stringify({
    input: scheduler.input,
    schedule: scheduler.schedule,
    once: scheduler.once,
  });

  for (const contentType of [
    "text/plain",
    "application/merge-patch+json",
    undefined,
  ]) {
    // 文字列の body は Content-Type を補われるので、バイト列で渡す。
    const req = new Request("http://localhost/schedulers/a", {
      method: "PUT",
      headers: contentType === undefined ? {} : { "Content-Type": contentType },
      body: new TextEncoder().encode(body),
    });
    if (contentType === undefined) {
      expect(req.headers.has("content-type")).toBe(false);
    }
    const res = await app.request(req);
    await assertProblem(res, 400, "Bad Request");
  }
  expect((await app.request("/schedulers/a")).status).toBe(404);
});

test("PUT /schedulers/{id} はパラメータ付きや大文字の application/json を受ける", async () => {
  const { app } = setup();
  const body = JSON.stringify({
    input: scheduler.input,
    schedule: scheduler.schedule,
    once: scheduler.once,
  });

  for (const [i, contentType] of [
    "application/json; charset=utf-8",
    "Application/JSON",
  ].entries()) {
    const res = await app.request(`/schedulers/a${i}`, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body,
    });
    expect(res.status).toBe(201);
  }
});
test("DELETE /schedulers/{id} は消したら 204、無ければ 404 を返す", async () => {
  const { app, schedulers } = setup();
  await schedulers.put(scheduler.id, scheduler);

  const deleted = await app.request(`/schedulers/${scheduler.id}`, {
    method: "DELETE",
  });
  expect(deleted.status).toBe(204);
  expect(await deleted.text()).toBe("");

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

test("PUT の後に scheduling.set、DELETE の後に scheduling.remove が呼ばれる", async () => {
  const { app, calls } = setup();

  await sendJson(app, "PUT", `/schedulers/${scheduler.id}`, {
    input: scheduler.input,
    schedule: scheduler.schedule,
  });
  expect(calls).toStrictEqual([`set:${scheduler.id}`]);

  await app.request(`/schedulers/${scheduler.id}`, { method: "DELETE" });
  expect(calls).toStrictEqual([
    `set:${scheduler.id}`,
    `remove:${scheduler.id}`,
  ]);
});

test("PUT が 400、DELETE が 404 のときは scheduling を呼ばない", async () => {
  const { app, calls } = setup();

  await sendJson(app, "PUT", `/schedulers/${scheduler.id}`, {
    input: "a",
    schedule: "abc",
  });
  await sendJson(app, "PUT", "/schedulers/-bad", {
    input: "a",
    schedule: "0 8 * * *",
  });
  await app.request(`/schedulers/${scheduler.id}`, { method: "DELETE" });

  expect(calls).toStrictEqual([]);
});

test("手での発火は繋がっている client に data だけの行で届く", async () => {
  const { app, schedulers } = setup();
  await schedulers.put(scheduler.id, scheduler);
  const { reader } = await connect(app);

  const received = readEvent(reader);
  const res = await trigger(app, scheduler.id);
  expect(res.status).toBe(204);
  const text = await received;

  expect(text).toBe(TRIGGERED);
  expect(text).not.toMatch(/^(event|id|retry):/m);

  await reader.cancel();
});

test("手での発火は繋がっている全 client に届く", async () => {
  const { app, schedulers } = setup();
  await schedulers.put(scheduler.id, scheduler);
  const a = await connect(app);
  const b = await connect(app);

  const receivedA = readEvent(a.reader);
  const receivedB = readEvent(b.reader);
  expect((await trigger(app, scheduler.id)).status).toBe(204);

  expect(await receivedA).toBe(TRIGGERED);
  expect(await receivedB).toBe(TRIGGERED);

  await a.reader.cancel();
  await b.reader.cancel();
});

test("誰も繋がっていなくても手での発火は 204 を返す", async () => {
  const { app, schedulers } = setup();
  await schedulers.put(scheduler.id, scheduler);

  const res = await trigger(app, scheduler.id);

  expect(res.status).toBe(204);
  expect(await res.text()).toBe("");
});

test("once が true の定義は手での発火の後も残る", async () => {
  const { app, schedulers } = setup();
  const once: Scheduler = { ...scheduler, once: true };
  await schedulers.put(once.id, once);

  expect((await trigger(app, once.id)).status).toBe(204);

  expect(await schedulers.get(once.id)).toStrictEqual(once);
});

test("手での発火は、定義が無ければ 404、ID が不正なら 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await trigger(app, "missing"),
    404,
    "Not Found",
    NOT_FOUND,
  );
  await assertProblem(
    await trigger(app, "_invalid"),
    400,
    "Bad Request",
    INVALID_ID,
  );
});

async function seeded() {
  const s = setup();
  for (const id of ["a", "b", "c"]) {
    await s.schedulers.put(id, { ...scheduler, id });
  }
  return s;
}

test("GET /schedulers は limit・offset で items を切り出し、count は総件数のままにする", async () => {
  const { app } = await seeded();

  const res = await app.request("/schedulers?limit=1&offset=1");

  expect(res.status).toBe(200);
  const page = (await res.json()) as { items: unknown[] };
  expect(page.items.length).toBe(1);
  expect(page as unknown).toStrictEqual({
    items: page.items,
    limit: 1,
    offset: 1,
    count: 3,
  });
  const all = (await (await app.request("/schedulers")).json()) as {
    items: unknown[];
  };
  expect(page.items).toStrictEqual([all.items[1]]);
});

test("GET /schedulers は limit=0 なら items を空にし、count は総件数のままにする", async () => {
  const { app } = await seeded();

  const res = await app.request("/schedulers?limit=0");

  expect(res.status).toBe(200);
  const page = await res.json();
  expect(page).toStrictEqual({ items: [], limit: 0, offset: 0, count: 3 });
});

test("GET /schedulers は offset が総件数以上なら items を空にし、count は総件数のままにする", async () => {
  const { app } = await seeded();

  const res = await app.request("/schedulers?offset=3");

  expect(res.status).toBe(200);
  expect(await res.json()).toStrictEqual({
    items: [],
    limit: 100,
    offset: 3,
    count: 3,
  });
});

test("GET /schedulers は limit・offset が 0 以上の整数でなければ 400 を返す", async () => {
  const { app } = setup();

  for (const query of [
    "limit=-1",
    "limit=abc",
    "offset=1.5",
    "limit=1&limit=2",
  ]) {
    await assertProblem(
      await app.request(`/schedulers?${query}`),
      400,
      "Bad Request",
      ResponseFailure_invalidQuery.detail,
    );
  }
});
