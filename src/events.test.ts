import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { createEventHub } from "./events.ts";
import type { ServerEvent } from "./generated/types/index.ts";

const event: ServerEvent = {
  type: "scheduler.triggered",
  scheduler: {
    id: "discord:morning-brief",
    input: "今日の予定を教えてほしい。",
    schedule: "0 8 * * *",
    once: false,
  },
  trigger: "manual",
};

test("購読した listener にイベントが届く", () => {
  const hub = createEventHub();
  const received: ServerEvent[] = [];
  hub.subscribe((e) => received.push(e));

  hub.publish(event);

  assert.deepEqual(received, [event]);
});

test("複数の listener に届く", () => {
  const hub = createEventHub();
  const a: ServerEvent[] = [];
  const b: ServerEvent[] = [];
  hub.subscribe((e) => a.push(e));
  hub.subscribe((e) => b.push(e));

  hub.publish(event);

  assert.deepEqual(a, [event]);
  assert.deepEqual(b, [event]);
});

test("外した listener には届かない。外す関数を 2 回呼んでも害は無い", () => {
  const hub = createEventHub();
  const removed: ServerEvent[] = [];
  const kept: ServerEvent[] = [];
  const unsubscribe = hub.subscribe((e) => removed.push(e));
  hub.subscribe((e) => kept.push(e));

  unsubscribe();
  unsubscribe();
  hub.publish(event);

  assert.deepEqual(removed, []);
  assert.deepEqual(kept, [event]);
});

test("listener が例外を投げても残りに届き、console.error に記録する", () => {
  const hub = createEventHub();
  const logged = mock.method(console, "error", () => {});
  const received: ServerEvent[] = [];
  const failure = new Error("boom");
  hub.subscribe(() => {
    throw failure;
  });
  hub.subscribe((e) => received.push(e));

  try {
    hub.publish(event);
    assert.deepEqual(received, [event]);
    assert.equal(logged.mock.callCount(), 1);
    assert.equal(logged.mock.calls[0]?.arguments[0], failure);
  } finally {
    logged.mock.restore();
  }
});
