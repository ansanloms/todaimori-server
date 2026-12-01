import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";
import { inspect } from "node:util";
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

test("cause が無い Error には cause の key を付けない", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", { err: new Error("上") });
  assert.equal("cause" in JSON.parse(err[0] ?? "").err, false);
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

test("Error は name・message・stack に開き、cause も同じ形で開く", () => {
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

test("code・errno・syscall など、primitive の property は Error の key としてそのまま載せる", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", {
    conversationId: "c1",
    err: Object.assign(new Error("書けない"), {
      code: "EPIPE",
      errno: -32,
      syscall: "write",
    }),
  });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.conversationId, "c1");
  assert.equal(line.err.code, "EPIPE");
  assert.equal(line.err.errno, -32);
  assert.equal(line.err.syscall, "write");
});

test("Error の object の property (originalError・issues) は、落とさずに文字列で載せる", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", {
    err: Object.assign(new Error("検証に失敗した"), {
      originalError: new RangeError("元の失敗"),
      issues: [{ path: "a", message: "不正" }],
      at: new Date("2026-01-02T03:04:05.000Z"),
    }),
  });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(typeof line.err.originalError, "string");
  assert.match(line.err.originalError, /RangeError: 元の失敗/);
  assert.match(line.err.issues, /path: 'a'/);
  assert.match(line.err.issues, /message: '不正'/);
  assert.equal(line.err.at, "2026-01-02T03:04:05.000Z");
});

test("cause の連鎖は、段数の上限の内なら Error として開く", () => {
  const { err, logger } = setup();
  let failure = new Error("根本");
  for (let i = 0; i < 4; i += 1) {
    failure = new Error(`上 ${i}`, { cause: failure });
  }
  logger.error("失敗した。", { err: failure });
  let node = JSON.parse(err[0] ?? "").err;
  const messages: string[] = [];
  while (typeof node === "object") {
    messages.push(node.message);
    node = node.cause;
  }
  assert.deepEqual(messages, ["上 3", "上 2", "上 1", "上 0", "根本"]);
});

test("cause の連鎖が段数の上限を超えたら、超えた Error は文字列で残す", () => {
  const { err, logger } = setup();
  let failure = new Error("根本");
  for (let i = 0; i < 20; i += 1) {
    failure = new Error(`上 ${i}`, { cause: failure });
  }
  logger.error("失敗した。", { err: failure });
  let node = JSON.parse(err[0] ?? "").err;
  let opened = 0;
  while (typeof node === "object") {
    opened += 1;
    node = node.cause;
  }
  // 開いたのは最上位と 5 段。その先は 1 つの文字列で、打ち切った位置の Error の表示になる。
  assert.equal(opened, 6);
  assert.equal(typeof node, "string");
  assert.match(node, /Error: 上 \d+/);
});

test("cause が Error でなければ、primitive はそのまま、object は文字列で載せる", () => {
  const { err, logger } = setup();
  logger.error("a", { err: new Error("上", { cause: "文字列" }) });
  logger.error("b", { err: new Error("上", { cause: { code: 1 } }) });
  assert.equal(JSON.parse(err[0] ?? "").err.cause, "文字列");
  assert.equal(JSON.parse(err[1] ?? "").err.cause, "{ code: 1 }");
});

test("cause が自分を指す循環でも終わる", () => {
  const { err, logger } = setup();
  const loop = new Error("輪");
  loop.cause = loop;
  logger.error("失敗した。", { err: loop, schedulerId: "s1" });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.err.message, "輪");
  assert.equal(line.schedulerId, "s1");
});

test("AggregateError は errors の中の Error を開く", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", {
    err: new AggregateError(
      [new Error("a"), new TypeError("b"), "c"],
      "まとめ",
    ),
  });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.err.name, "AggregateError");
  assert.equal(line.err.errors.length, 3);
  assert.equal(line.err.errors[0].message, "a");
  assert.equal(line.err.errors[1].name, "TypeError");
  assert.equal(typeof line.err.errors[1].stack, "string");
  assert.equal(line.err.errors[2], "c");
});

test("AggregateError の errors が個数の上限を超えたら、残りは個数だけを文字列で残す", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", {
    err: new AggregateError(
      Array.from({ length: 25 }, (_, i) => new Error(`e${i}`)),
      "まとめ",
    ),
  });
  const { errors } = JSON.parse(err[0] ?? "").err;
  assert.equal(errors.length, 11);
  assert.equal(errors[9].message, "e9");
  assert.equal(errors[10], "... 15 more errors");
});

test("object や配列の中の Error は、文字列にして載せる", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", { results: [{ reason: new Error("中") }] });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(typeof line.results, "string");
  assert.match(line.results, /Error: 中/);
});

test("循環する object は文字列にし、ほかの key は出る", () => {
  const { err, logger } = setup();
  const circular: Record<string, unknown> = { a: 1 };
  circular.self = circular;
  logger.error("失敗した。", { circular, schedulerId: "s1" });
  const line = JSON.parse(err[0] ?? "");
  assert.match(line.circular, /Circular/);
  assert.equal(line.schedulerId, "s1");
});

test("BigInt は文字列にする", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", { big: 10n, conversationId: "c1" });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.big, "10");
  assert.equal(line.conversationId, "c1");
});

test("getter が投げる object は、getter を呼ばずに文字列にする", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", {
    value: {
      get id(): string {
        throw new Error("読めない");
      },
    },
    schedulerId: "s1",
  });
  const line = JSON.parse(err[0] ?? "");
  assert.match(line.value, /Getter/);
  assert.equal(line.schedulerId, "s1");
});

test("文脈の getter が投げても、その key だけを置き換え、ほかの key は出る", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", {
    before: "a",
    get id(): string {
      throw new Error("読めない");
    },
    after: "b",
  });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.before, "a");
  assert.match(line.id, /読めない/);
  assert.equal(line.after, "b");
});

test("util.inspect.custom が投げる object は、その値だけを置き換え、ほかの key は出る", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", {
    value: {
      [inspect.custom]() {
        throw new Error("表示できない");
      },
    },
    schedulerId: "s1",
  });
  const line = JSON.parse(err[0] ?? "");
  assert.match(line.value, /表示できない値.*表示できない/);
  assert.equal(line.schedulerId, "s1");
});

test("Proxy が投げても、ほかの key は出る", () => {
  const { err, logger } = setup();
  const hostile = new Proxy(
    {},
    {
      get() {
        throw new Error("get");
      },
      ownKeys() {
        throw new Error("ownKeys");
      },
      getPrototypeOf() {
        throw new Error("getPrototypeOf");
      },
    },
  );
  logger.error("失敗した。", { hostile, schedulerId: "s1" });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(typeof line.hostile, "string");
  assert.equal(line.schedulerId, "s1");
});

test("大きな object の後ろに在る id の key も、そのまま出る", () => {
  const { err, logger } = setup();
  let node: Record<string, unknown> = { leaf: "x" };
  for (let level = 0; level < 30; level += 1) {
    node = { a: node, b: node, c: node };
  }
  logger.error("失敗した。", { shared: node, schedulerId: "s1" });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.schedulerId, "s1");
  assert.ok(line.shared.length <= 4_100);
});

test("大きな Buffer は、長さが上限に収まる文字列にし、後ろの key も出る", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", {
    body: Buffer.alloc(50 * 1024 * 1024, 1),
    schedulerId: "s1",
  });
  const line = JSON.parse(err[0] ?? "");
  assert.ok(line.body.length < 1_000);
  assert.equal(line.schedulerId, "s1");
});

test("大きな配列と型付き配列は、先頭の要素と残りの個数だけを文字列にする", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", {
    items: Array.from({ length: 1_000_000 }, () => 1),
    typed: new Float64Array(5_000_000),
    schedulerId: "s1",
  });
  const line = JSON.parse(err[0] ?? "");
  assert.match(line.items, /999980 more items/);
  assert.match(line.typed, /4999980 more items/);
  assert.equal(line.schedulerId, "s1");
});

test("key の多い object は、文字列の長さの上限で切り、切ったことを印で残す", () => {
  const { err, logger } = setup();
  const wide = Object.fromEntries(
    Array.from({ length: 100_000 }, (_, i) => [`k${i}`, i]),
  );
  logger.error("失敗した。", { wide, schedulerId: "s1" });
  const line = JSON.parse(err[0] ?? "");
  assert.ok(line.wide.length < 4_100);
  assert.match(line.wide, /\.\.\. \d+ more characters$/);
  assert.equal(line.schedulerId, "s1");
});

test("AggregateError でない Error の errors property も載せる", () => {
  const { err, logger } = setup();
  const failure = Object.assign(new Error("validation failed"), {
    errors: [{ path: "x" }],
  });
  logger.error("失敗した。", { err: failure });
  assert.match(JSON.parse(err[0] ?? "").err.errors, /path: 'x'/);
});

test("上限を超える message・stack・文脈の文字列は切って印を付け、後ろの id も出る", () => {
  const { err, logger } = setup();
  const failure = new Error("m".repeat(3_000_000));
  failure.stack = "s".repeat(50_000);
  logger.error("失敗した。", {
    err: failure,
    detail: "d".repeat(20_000),
    cause: "c",
    schedulerId: "s1",
  });
  assert.ok((err[0] ?? "").length < 40_000);
  const line = JSON.parse(err[0] ?? "");
  assert.match(line.err.message, /^m{10000}\.\.\. 2990000 more characters$/);
  assert.match(line.err.stack, /^s{10000}\.\.\. 40000 more characters$/);
  assert.match(line.detail, /^d{10000}\.\.\. 10000 more characters$/);
  assert.equal(line.schedulerId, "s1");
});

test("Error の自身の property の文字列と、文字列の cause も切る", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", {
    err: Object.assign(new Error("上", { cause: "x".repeat(20_000) }), {
      detail: "y".repeat(20_000),
    }),
  });
  const { err: opened } = JSON.parse(err[0] ?? "");
  assert.match(opened.cause, /more characters$/);
  assert.match(opened.detail, /more characters$/);
});

test("上限内の文字列は変えない", () => {
  const { err, logger } = setup();
  const text = "z".repeat(10_000);
  logger.error("失敗した。", { text });
  assert.equal(JSON.parse(err[0] ?? "").text, text);
});

test("自身の key __proto__ も、ほかの key と並んで出る", () => {
  const { err, logger } = setup();
  logger.error(
    "失敗した。",
    JSON.parse('{"__proto__":1,"id":"x"}') as Record<string, unknown>,
  );
  const line = JSON.parse(err[0] ?? "");
  assert.equal(Object.hasOwn(line, "__proto__"), true);
  assert.equal(line.id, "x");
});

test("自身の列挙可能な property constructor を持つ Error も、その property を載せる", () => {
  const { err, logger } = setup();
  logger.error("失敗した。", {
    err: Object.assign(new Error("上"), { constructor: "C", toString: "T" }),
  });
  const line = JSON.parse(err[0] ?? "");
  assert.equal(line.err.constructor, "C");
  assert.equal(line.err.toString, "T");
});
