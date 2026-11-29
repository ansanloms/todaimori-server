import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { createApp } from "./app.ts";
import type { Scheduler } from "./generated/types/index.ts";

test("GET /schedulers は store が返した配列をそのまま返す", async () => {
  const schedulers: Scheduler[] = [
    {
      id: "discord:morning-brief",
      input: "今日の予定を教えてほしい。",
      schedule: "0 8 * * *",
      once: false,
    },
  ];
  const app = createApp({ schedulers: { list: async () => schedulers } });

  const res = await app.request("/schedulers");

  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), schedulers);
});

test("GET /schedulers は store が例外を投げると 500 の Failure を返す", async () => {
  const thrown = new Error("secret");
  const app = createApp({
    schedulers: {
      list: async () => {
        throw thrown;
      },
    },
  });

  const logged = mock.method(console, "error", () => {});
  let res: Response;
  try {
    res = await app.request("/schedulers");
  } finally {
    logged.mock.restore();
  }

  assert.equal(logged.mock.callCount(), 1);
  assert.equal(logged.mock.calls[0].arguments[0], thrown);
  assert.equal(res.status, 500);
  assert.match(
    res.headers.get("content-type") ?? "",
    /^application\/problem\+json/,
  );
  assert.deepEqual(await res.json(), {
    type: "about:blank",
    title: "Internal Server Error",
    status: 500,
  });
});
