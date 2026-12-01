import assert from "node:assert/strict";
import { test } from "node:test";
import { createEventHub } from "./events.ts";
import type { ServerEvent } from "../schemas/ServerEvent.ts";
import { silentLogger } from "../logging/logging.ts";
import { recordingLogger } from "../testing/logger.ts";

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
  const hub = createEventHub({ logger: silentLogger });
  const received: ServerEvent[] = [];
  hub.subscribe((e) => received.push(e));

  hub.publish(event);

  assert.deepEqual(received, [event]);
});

test("複数の listener に届く", () => {
  const hub = createEventHub({ logger: silentLogger });
  const a: ServerEvent[] = [];
  const b: ServerEvent[] = [];
  hub.subscribe((e) => a.push(e));
  hub.subscribe((e) => b.push(e));

  hub.publish(event);

  assert.deepEqual(a, [event]);
  assert.deepEqual(b, [event]);
});

test("外した listener には届かない。外す関数を 2 回呼んでも害は無い", () => {
  const hub = createEventHub({ logger: silentLogger });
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

test("listener が例外を投げても残りに届き、記録する", () => {
  const logger = recordingLogger();
  const hub = createEventHub({ logger });
  const received: ServerEvent[] = [];
  const failure = new Error("boom");
  hub.subscribe(() => {
    throw failure;
  });
  hub.subscribe((e) => received.push(e));

  hub.publish(event);
  assert.deepEqual(received, [event]);
  assert.equal(logger.errors().length, 1);
  assert.equal(
    logger.errors()[0]?.msg,
    "イベントの listener が例外を投げた。残りの listener へは流し続ける。",
  );
  assert.equal(logger.errors()[0]?.context.err, failure);
});
