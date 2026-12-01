import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";
import { createLogger } from "./logging.ts";

const fixed = () => new Date("2026-12-01T00:00:00.000Z");

function setup() {
  const out: string[] = [];
  const err: string[] = [];
  const logger = createLogger({
    out: { write: (text) => out.push(text) },
    err: { write: (text) => err.push(text) },
    now: fixed,
  });
  return { out, err, logger };
}

test("1 行 1 JSON で、level・time・msg・文脈の順に出す", () => {
  const { err, logger } = setup();
  logger.error("処理に失敗した。", { conversationId: "c1" });
  assert.deepEqual(err, [
    '{"level":"error","time":"2026-12-01T00:00:00.000Z","msg":"処理に失敗した。","conversationId":"c1"}\n',
  ]);
});

test("文脈が無くても出す", () => {
  const { err, logger } = setup();
  logger.error("処理に失敗した。");
  assert.deepEqual(JSON.parse(err[0] ?? ""), {
    level: "error",
    time: "2026-12-01T00:00:00.000Z",
    msg: "処理に失敗した。",
  });
});

test("error は err へ、info は out へ出す", () => {
  const { out, err, logger } = setup();
  logger.info("始めた。");
  logger.error("失敗した。");
  assert.equal(out.length, 1);
  assert.equal(err.length, 1);
  assert.equal(JSON.parse(out[0] ?? "").level, "info");
  assert.equal(JSON.parse(err[0] ?? "").level, "error");
});

test("now を渡さなければ現在時刻を ISO 8601 で出す", () => {
  const err: string[] = [];
  const logger = createLogger({
    out: { write() {} },
    err: { write: (text) => err.push(text) },
  });
  const before = Date.now();
  logger.error("失敗した。");
  const { time } = JSON.parse(err[0] ?? "");
  assert.match(time, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  assert.ok(Date.parse(time) >= before);
});

test("Error は name・message・stack に開き、cause も同じ開き方にする", () => {
  const { err, logger } = setup();
  const cause = new TypeError("元");
  logger.error("失敗した。", { err: new Error("上", { cause }) });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.err.name, "Error");
  assert.equal(line.err.message, "上");
  assert.equal(typeof line.err.stack, "string");
  assert.equal(line.err.cause.name, "TypeError");
  assert.equal(line.err.cause.message, "元");
  assert.equal(typeof line.err.cause.stack, "string");
});

test("cause が無い Error には cause の key を付けない", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", { err: new Error("上") });
  assert.equal("cause" in JSON.parse(err[0] ?? "").err, false);
});

test("cause が Error でなければそのまま載せる", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", { err: new Error("上", { cause: "文字列" }) });
  assert.equal(JSON.parse(err[0] ?? "").err.cause, "文字列");
});

test("Error でない原因は、文字列も undefined もそのまま載せる", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", { err: "文字列" });
  logger.error("失敗した。", { err: undefined });
  assert.equal(JSON.parse(err[0] ?? "").err, "文字列");
  // undefined は JSON に key が出ないが、行は読める。
  const second = JSON.parse(err[1] ?? "");
  assert.equal(second.msg, "失敗した。");
  assert.equal("err" in second, false);
});

test("cause が自分を指す循環でも終わる", () => {
  const { err, logger } = setup();
  const loop = new Error("輪");
  loop.cause = loop;
  logger.error("失敗した。", { err: loop });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.err.message, "輪");
  assert.equal(line.msg, "失敗した。");
});

test("JSON にできない値は置き換え、ほかの文脈は残す", () => {
  const { err, logger } = setup();
  const circular: Record<string, unknown> = {};
  circular.self = circular;
  logger.error("失敗した。", {
    conversationId: "c1",
    big: 10n,
    circular,
  });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.level, "error");
  assert.equal(line.msg, "失敗した。");
  assert.equal(line.conversationId, "c1");
  assert.equal(line.big, "10");
  assert.deepEqual(line.circular, { self: "[循環]" });
});

test("文字列にも落とせない値が在っても、1 行は出る", () => {
  const { err, logger } = setup();
  const hostile = {
    toJSON() {
      throw new Error("投げる");
    },
    toString() {
      throw new Error("投げる");
    },
  };
  logger.error("失敗した。", { hostile, schedulerId: "s1" });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.msg, "失敗した。");
  assert.equal(line.schedulerId, "s1");
  assert.equal(typeof line.hostile, "string");
});

test("読み取りが投げる値は、その値だけを置き換え、ほかの key は残す", () => {
  const { err, logger } = setup();
  const context = {
    before: "a",
    get id(): string {
      throw new Error("読めない");
    },
    after: "b",
  };
  logger.error("失敗した。", context);
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.msg, "失敗した。");
  assert.equal(line.time, "2026-12-01T00:00:00.000Z");
  assert.equal(line.before, "a");
  assert.match(line.id, /読めない/);
  assert.equal(line.after, "b");
});

test("stack の getter が投げる Error も、ほかの key と並ぶ別の key を残す", () => {
  const { err, logger } = setup();
  const broken = new Error("壊れた");
  Object.defineProperty(broken, "stack", {
    get() {
      throw new Error("stack を読めない");
    },
  });
  logger.error("失敗した。", { err: broken, schedulerId: "s1" });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.err.name, "Error");
  assert.equal(line.err.message, "壊れた");
  assert.match(line.err.stack, /stack を読めない/);
  assert.equal(line.schedulerId, "s1");
});

test("code などの自身の property を持つ Error は、その property も載せる", () => {
  const { err, logger } = setup();
  const failure = Object.assign(new Error("書けない"), {
    code: "EPIPE",
    errno: -32,
    syscall: "write",
  });
  logger.error("失敗した。", { err: failure });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.err.message, "書けない");
  assert.equal(line.err.code, "EPIPE");
  assert.equal(line.err.errno, -32);
  assert.equal(line.err.syscall, "write");
});

test("AggregateError は errors の中の Error も開く", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", {
    err: new AggregateError([new Error("a"), new TypeError("b")], "まとめ"),
  });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.err.name, "AggregateError");
  assert.equal(line.err.errors.length, 2);
  assert.equal(line.err.errors[0].message, "a");
  assert.equal(line.err.errors[1].name, "TypeError");
  assert.equal(typeof line.err.errors[1].stack, "string");
});

test("object や配列の中の Error も開く", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", {
    results: [{ reason: new Error("中") }],
  });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.results[0].reason.message, "中");
  assert.equal(typeof line.results[0].reason.stack, "string");
});

test("cause の中の循環する object と BigInt は置き換え、Error の name・message・stack は残す", () => {
  const { err, logger } = setup();
  const loop: Record<string, unknown> = { n: 1n };
  loop.self = loop;
  logger.error("失敗した。", {
    err: new Error("上", { cause: new Error("下", { cause: loop }) }),
  });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.err.message, "上");
  assert.equal(typeof line.err.stack, "string");
  assert.equal(line.err.cause.message, "下");
  assert.equal(typeof line.err.cause.stack, "string");
  assert.deepEqual(line.err.cause.cause, { n: "1", self: "[循環]" });
});

test("文脈の object を書き換えない", () => {
  const { logger } = setup();
  const failure = new Error("上", { cause: 1n });
  const context = { err: failure, big: 10n };
  logger.error("失敗した。", context);
  assert.equal(context.err, failure);
  assert.equal(context.big, 10n);
  assert.equal(failure.cause, 1n);
});

test("出力が error event を出しても、未捕捉の例外にならない", () => {
  const emitter = new EventEmitter();
  const output = {
    write: () => true,
    on: (event: "error", listener: (err: unknown) => void) =>
      emitter.on(event, listener),
  };
  const logger = createLogger({ out: output, err: output, now: fixed });
  logger.error("失敗した。");
  assert.doesNotThrow(() => emitter.emit("error", new Error("write EPIPE")));
  // 同じ出力を out と err に渡しても、listener は 1 つだけ。
  assert.equal(emitter.listenerCount("error"), 1);
});

test("文脈の level・time・msg は予約の値に負けて捨てられる", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", {
    level: "info",
    time: "昨日",
    msg: "別の文",
    conversationId: "c1",
  });
  assert.equal(
    err[0],
    '{"level":"error","time":"2026-12-01T00:00:00.000Z","msg":"失敗した。","conversationId":"c1"}\n',
  );
});

test("write が投げても、呼び出し元へ投げない", () => {
  const logger = createLogger({
    out: {
      write() {
        throw new Error("out");
      },
    },
    err: {
      write() {
        throw new Error("err");
      },
    },
    now: fixed,
  });
  assert.doesNotThrow(() => logger.error("失敗した。"));
  assert.doesNotThrow(() => logger.info("始めた。"));
});

test("now が投げても 1 行は出る", () => {
  const err: string[] = [];
  const logger = createLogger({
    out: { write() {} },
    err: { write: (text) => err.push(text) },
    now: () => {
      throw new Error("時刻");
    },
  });
  logger.error("失敗した。");
  assert.equal(JSON.parse(err[0] ?? "").msg, "失敗した。");
});

test("Error の自身の property は primitive だけ載せ、object は落とす", () => {
  const { err, logger } = setup();
  const failure = Object.assign(new Error("失敗"), {
    code: "ECONNRESET",
    errno: -104,
    retryable: true,
    request: { socket: { agent: {} } },
    handler: () => {},
  });
  logger.error("失敗した。", { err: failure });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.err.code, "ECONNRESET");
  assert.equal(line.err.errno, -104);
  assert.equal(line.err.retryable, true);
  assert.equal("request" in line.err, false);
  assert.equal("handler" in line.err, false);
});

test("同じ object を多数の経路から指す文脈でも、出力は上限で止まる", () => {
  const { err, logger } = setup();
  // 深さ 6 で、各階層が下の同じ object を 5 経路から指す。展開すると 5 の 6 乗の値になる。
  let node: Record<string, unknown> = { leaf: "x" };
  for (let level = 0; level < 6; level += 1) {
    node = { a: node, b: node, c: node, d: node, e: node };
  }
  logger.error("失敗した。", { shared: node, schedulerId: "s1" });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.msg, "失敗した。");
  assert.ok((err[0] ?? "").length < 100_000);
  assert.match(err[0] ?? "", /\[省略\]/);
});

test("大きな配列でも、出力は上限で止まる", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", {
    items: Array.from({ length: 1_000_000 }, () => 1),
  });
  const line = JSON.parse(err[0] ?? "");
  assert.ok(line.items.length < 2_000);
  assert.equal(line.items.at(-1), "[省略]");
});

test("key の多い object でも、出力は上限で止まる", () => {
  const { err, logger } = setup();
  const wide = Object.fromEntries(
    Array.from({ length: 100_000 }, (_, i) => [`k${i}`, i]),
  );
  logger.error("失敗した。", { wide });
  const line = JSON.parse(err[0] ?? "");
  assert.ok(Object.keys(line.wide).length < 2_000);
  assert.equal(line.wide["…"], "[省略]");
});

test("深さの上限に達した cause の連鎖でも、一番奥の message を文字列で残す", () => {
  const { err, logger } = setup();
  let failure = new Error("根本の原因");
  for (let i = 0; i < 20; i += 1) {
    failure = new Error(`上 ${i}`, { cause: failure });
  }
  logger.error("失敗した。", { err: failure });
  assert.match(err[0] ?? "", /\[深すぎる値: Error: 上 \d+\]/);
});

test("深さの上限に達した Error でない object は、固定の文字列にする", () => {
  const { err, logger } = setup();
  let value: unknown = { end: 1 };
  for (let i = 0; i < 20; i += 1) {
    value = { next: value };
  }
  logger.error("失敗した。", { value });
  assert.match(err[0] ?? "", /"\[深すぎる値\]"/);
});

test("文脈の key を列挙できなければ、level・time・msg だけの 1 行を出す", () => {
  const { err, logger } = setup();
  const context = new Proxy(
    {},
    {
      ownKeys() {
        throw new Error("列挙できない");
      },
    },
  );
  logger.error("失敗した。", context as Record<string, unknown>);
  assert.deepEqual(JSON.parse(err[0] ?? ""), {
    level: "error",
    time: "2026-12-01T00:00:00.000Z",
    msg: "失敗した。",
  });
});
