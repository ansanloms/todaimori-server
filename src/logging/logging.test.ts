import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";
import { inspect } from "node:util";
import * as v from "valibot";
import { LOG_LEVELS, type LogLevel } from "../logLevel.ts";
import { createLogger } from "./logging.ts";

const fixed = () => new Date("2026-12-01T00:00:00.123Z");

// OTLP の AnyValue と属性の、検査用の読み方。
interface AnyValue {
  stringValue?: string;
  intValue?: number | string;
  doubleValue?: number;
  boolValue?: boolean;
  arrayValue?: { values: AnyValue[] };
  kvlistValue?: { values: KeyValue[] };
}
interface KeyValue {
  key: string;
  value: AnyValue;
}
interface LogRecord {
  timeUnixNano: string;
  observedTimeUnixNano: string;
  severityNumber: number;
  severityText: string;
  body: AnyValue;
  attributes: KeyValue[];
}
interface LogsData {
  resourceLogs: {
    resource: { attributes: KeyValue[] };
    scopeLogs: { scope: { name: string }; logRecords: LogRecord[] }[];
  }[];
}

// AnyValue を JS の値に戻す。
function plain(value: AnyValue): unknown {
  if (value.stringValue !== undefined) {
    return value.stringValue;
  }
  if (value.intValue !== undefined) {
    return Number(value.intValue);
  }
  if (value.doubleValue !== undefined) {
    return value.doubleValue;
  }
  if (value.boolValue !== undefined) {
    return value.boolValue;
  }
  if (value.arrayValue !== undefined) {
    return value.arrayValue.values.map(plain);
  }
  if (value.kvlistValue !== undefined) {
    return Object.fromEntries(
      value.kvlistValue.values.map(({ key, value }) => [key, plain(value)]),
    );
  }
  return undefined;
}

// 属性を key から値へ引ける object にする。
function attributesOf(attributes: KeyValue[]): Record<string, unknown> {
  return Object.fromEntries(
    attributes.map(({ key, value }) => [key, plain(value)]),
  );
}

// 出た 1 行を読む。1 行 1 LogsData で、LogRecord が 1 件であることも確かめる。
function parse(line: string | undefined): {
  data: LogsData;
  record: LogRecord;
  attributes: Record<string, unknown>;
} {
  assert.ok(line !== undefined);
  assert.ok(line.endsWith("\n"));
  assert.equal(line.indexOf("\n"), line.length - 1);
  const data = JSON.parse(line) as LogsData;
  assert.equal(data.resourceLogs.length, 1);
  assert.equal(data.resourceLogs[0]?.scopeLogs.length, 1);
  const records = data.resourceLogs[0]?.scopeLogs[0]?.logRecords ?? [];
  assert.equal(records.length, 1);
  const record = records[0] as LogRecord;
  return { data, record, attributes: attributesOf(record.attributes) };
}

function setup() {
  const out: string[] = [];
  const logger = createLogger({
    out: { write: (text) => out.push(text) },
    now: fixed,
  });
  return { out, logger };
}

// OTEL_SERVICE_NAME が実行する環境に在っても、既定の service.name を検査できるようにする。
delete process.env.OTEL_SERVICE_NAME;

// 環境変数を一時的に変える。
function withEnv(name: string, value: string, run: () => void): void {
  const before = process.env[name];
  process.env[name] = value;
  try {
    run();
  } finally {
    if (before === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = before;
    }
  }
}

test("1 行に LogsData を 1 つ、その中に LogRecord を 1 件出し、行の末尾は改行", () => {
  const { out, logger } = setup();
  logger.info("始めた。");
  logger.info("続けた。");
  assert.equal(out.length, 2);
  for (const line of out) {
    assert.ok(line.endsWith("\n"));
    parse(line);
  }
  assert.equal(parse(out[0]).record.body.stringValue, "始めた。");
  assert.equal(parse(out[1]).record.body.stringValue, "続けた。");
});

test("resource に service.name を持ち、既定は todaimori-server", () => {
  const { out, logger } = setup();
  logger.info("始めた。");
  const { data } = parse(out[0]);
  assert.deepEqual(
    attributesOf(data.resourceLogs[0]?.resource.attributes ?? []),
    { "service.name": "todaimori-server" },
  );
});

test("serviceName を渡せば、service.name と scope の名前になる", () => {
  const out: string[] = [];
  const logger = createLogger({
    out: { write: (text) => out.push(text) },
    serviceName: "別の名前",
  });
  logger.info("始めた。");
  const { data } = parse(out[0]);
  assert.equal(
    data.resourceLogs[0]?.resource.attributes[0]?.value.stringValue,
    "別の名前",
  );
  assert.equal(data.resourceLogs[0]?.scopeLogs[0]?.scope.name, "別の名前");
});

test("scope の名前は既定の service.name", () => {
  const { out, logger } = setup();
  logger.info("始めた。");
  assert.equal(
    parse(out[0]).data.resourceLogs[0]?.scopeLogs[0]?.scope.name,
    "todaimori-server",
  );
});

test("環境変数 OTEL_SERVICE_NAME が在れば、service.name は serviceName より優先される", () => {
  withEnv("OTEL_SERVICE_NAME", "x", () => {
    const out: string[] = [];
    const logger = createLogger({
      out: { write: (text) => out.push(text) },
      serviceName: "引数",
    });
    logger.info("始めた。");
    const { data } = parse(out[0]);
    assert.deepEqual(
      attributesOf(data.resourceLogs[0]?.resource.attributes ?? []),
      { "service.name": "x" },
    );
    // scope は resource ではなく、引数の名前のまま。
    assert.equal(data.resourceLogs[0]?.scopeLogs[0]?.scope.name, "引数");
  });
});

test("info は severityNumber 9 と INFO、error は 17 と ERROR で、body は msg", () => {
  const { out, logger } = setup();
  logger.info("始めた。");
  logger.error("失敗した。");
  const info = parse(out[0]).record;
  const error = parse(out[1]).record;
  assert.equal(info.severityNumber, 9);
  assert.equal(info.severityText, "INFO");
  assert.deepEqual(info.body, { stringValue: "始めた。" });
  assert.equal(error.severityNumber, 17);
  assert.equal(error.severityText, "ERROR");
  assert.deepEqual(error.body, { stringValue: "失敗した。" });
});

test("timeUnixNano は now の時刻の 10 進の文字列で、observedTimeUnixNano も同じ", () => {
  const { out, logger } = setup();
  logger.info("始めた。");
  const { record } = parse(out[0]);
  const expected = String(BigInt(fixed().getTime()) * 1_000_000n);
  assert.equal(record.timeUnixNano, expected);
  assert.equal(record.observedTimeUnixNano, expected);
});

test("now を渡さなければ現在時刻を出す", () => {
  const out: string[] = [];
  const logger = createLogger({ out: { write: (text) => out.push(text) } });
  const before = BigInt(Date.now()) * 1_000_000n;
  logger.error("失敗した。");
  const after = BigInt(Date.now()) * 1_000_000n;
  const time = BigInt(parse(out[0]).record.timeUnixNano);
  assert.ok(time >= before && time <= after);
});

test("文脈が無くても出す", () => {
  const { out, logger } = setup();
  logger.error("失敗した。");
  assert.deepEqual(parse(out[0]).record.attributes, []);
});

test("文字列・整数・小数・真偽値は、そのままの型で属性になる", () => {
  const { out, logger } = setup();
  logger.info("要求を処理した。", {
    "http.request.method": "GET",
    "http.response.status_code": 200,
    ratio: 1.5,
    ok: true,
  });
  const { record, attributes } = parse(out[0]);
  assert.deepEqual(attributes, {
    "http.request.method": "GET",
    "http.response.status_code": 200,
    ratio: 1.5,
    ok: true,
  });
  const byKey = new Map(
    record.attributes.map(({ key, value }) => [key, value]),
  );
  assert.ok("stringValue" in (byKey.get("http.request.method") ?? {}));
  assert.ok("intValue" in (byKey.get("http.response.status_code") ?? {}));
  assert.ok("doubleValue" in (byKey.get("ratio") ?? {}));
  assert.ok("boolValue" in (byKey.get("ok") ?? {}));
});

test("NaN と Infinity は、JSON で null にならないよう文字列にする", () => {
  const { out, logger } = setup();
  logger.info("a", { nan: Number.NaN, inf: Number.POSITIVE_INFINITY });
  assert.deepEqual(parse(out[0]).attributes, { nan: "NaN", inf: "Infinity" });
});

test("undefined と null は属性にしない", () => {
  const { out, logger } = setup();
  logger.info("a", { a: undefined, b: null, c: "x" });
  assert.deepEqual(parse(out[0]).attributes, { c: "x" });
});

test("BigInt は文字列にする", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", { big: 10n, id: "c1" });
  assert.deepEqual(parse(out[0]).attributes, { big: "10", id: "c1" });
});

test("object と配列の値は、util.inspect の文字列にする", () => {
  const { out, logger } = setup();
  logger.info("a", { value: { code: 1 }, list: [1, 2] });
  const { record, attributes } = parse(out[0]);
  assert.equal(attributes.value, "{ code: 1 }");
  assert.equal(attributes.list, "[ 1, 2 ]");
  const byKey = new Map(
    record.attributes.map(({ key, value }) => [key, value]),
  );
  assert.ok("stringValue" in (byKey.get("value") ?? {}));
  assert.ok("stringValue" in (byKey.get("list") ?? {}));
});

test("上限を超える文字列は切って印を付け、上限内の文字列は変えない", () => {
  const { out, logger } = setup();
  const exact = "z".repeat(10_000);
  logger.info("a", { exact, detail: "d".repeat(20_000), id: "s1" });
  const { attributes } = parse(out[0]);
  assert.equal(attributes.exact, exact);
  assert.match(
    String(attributes.detail),
    /^d{10000}\.\.\. 10000 more characters$/,
  );
  assert.equal(attributes.id, "s1");
});

test("文脈の object を書き換えない", () => {
  const { logger } = setup();
  const failure = new Error("上", { cause: 1n });
  const context = { err: failure, big: 10n };
  logger.error("失敗した。", context);
  assert.equal(context.err, failure);
  assert.equal(context.big, 10n);
  assert.equal(failure.cause, 1n);
  assert.deepEqual(Object.keys(context), ["err", "big"]);
});

test("Error は exception.type・message・stacktrace に開く", () => {
  const { out, logger } = setup();
  const failure = new TypeError("上");
  logger.error("失敗した。", { err: failure, id: "c1" });
  const { attributes } = parse(out[0]);
  assert.equal(attributes["exception.type"], "TypeError");
  assert.equal(attributes["exception.message"], "上");
  assert.equal(attributes["exception.stacktrace"], failure.stack);
  assert.equal(attributes.id, "c1");
  assert.equal("err" in attributes, false);
});

test("err 以外の key に在る Error は、exception.* に開かず、その key の下に文字列で載せる", () => {
  const { out, logger } = setup();
  const a = Object.assign(new TypeError("a", { cause: "元" }), { code: "A" });
  const b = new RangeError("b");
  logger.error("失敗した。", { err: a, other: b });
  const { attributes } = parse(out[0]);
  assert.equal(attributes["exception.type"], "TypeError");
  assert.equal(attributes["exception.message"], "a");
  assert.equal(attributes["exception.stacktrace"], a.stack);
  assert.deepEqual(attributes["todaimori.exception.properties"], { code: "A" });
  assert.equal(attributes["todaimori.exception.cause"], "元");
  assert.equal(typeof attributes.other, "string");
  assert.equal(attributes.other, "RangeError: b");
});

test("文脈の exception.* と todaimori.exception.* の key は、err から作った属性に負ける", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", {
    "exception.message": "文脈",
    "todaimori.exception.cause": "文脈",
    err: new Error("本物"),
    id: "s1",
  });
  const { attributes } = parse(out[0]);
  assert.equal(attributes["exception.message"], "本物");
  assert.equal("todaimori.exception.cause" in attributes, false);
  assert.equal(attributes.id, "s1");
});

test("err が無ければ、文脈の exception.message はそのまま出る", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", { "exception.message": "文脈" });
  assert.deepEqual(parse(out[0]).attributes, { "exception.message": "文脈" });
});

test("err の getter が投げたら、置き換えの文字列を exception.message に入れ、err という属性は出さない", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", {
    get err(): string {
      throw new Error("boom");
    },
    id: "s1",
  });
  const { attributes } = parse(out[0]);
  assert.match(String(attributes["exception.message"]), /読めない値.*boom/);
  assert.equal("err" in attributes, false);
  assert.equal(attributes.id, "s1");
});

test("安全な整数の範囲を超える整数は文字列、範囲の内は intValue", () => {
  const { out, logger } = setup();
  logger.info("a", { big: 1e21, huge: 2 ** 70, max: 2 ** 53 - 1 });
  const { record } = parse(out[0]);
  const byKey = new Map(
    record.attributes.map(({ key, value }) => [key, value]),
  );
  assert.deepEqual(byKey.get("big"), { stringValue: "1e+21" });
  assert.ok("stringValue" in (byKey.get("huge") ?? {}));
  assert.deepEqual(byKey.get("max"), { intValue: 2 ** 53 - 1 });
});

test("serviceName が空文字なら既定の名前に落ち、service.name と scope の名前が揃う", () => {
  const out: string[] = [];
  const logger = createLogger({
    out: { write: (text) => out.push(text) },
    serviceName: "",
  });
  logger.info("始めた。");
  const { data } = parse(out[0]);
  assert.equal(
    data.resourceLogs[0]?.resource.attributes[0]?.value.stringValue,
    "todaimori-server",
  );
  assert.equal(
    data.resourceLogs[0]?.scopeLogs[0]?.scope.name,
    "todaimori-server",
  );
});

test("OTEL_SERVICE_NAME が空文字なら、serviceName に落ちる", () => {
  withEnv("OTEL_SERVICE_NAME", "", () => {
    const out: string[] = [];
    const logger = createLogger({
      out: { write: (text) => out.push(text) },
      serviceName: "引数",
    });
    logger.info("始めた。");
    assert.equal(
      parse(out[0]).data.resourceLogs[0]?.resource.attributes[0]?.value
        .stringValue,
      "引数",
    );
  });
});

test("property も cause も無い Error には、todaimori.exception.* の属性を付けない", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", { err: new Error("上") });
  const keys = Object.keys(parse(out[0]).attributes).sort();
  assert.deepEqual(keys, [
    "exception.message",
    "exception.stacktrace",
    "exception.type",
  ]);
});

test("code・errno・syscall など、primitive の property は todaimori.exception.properties に載せる", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", {
    "todaimori.conversation.id": "c1",
    err: Object.assign(new Error("書けない"), {
      code: "EPIPE",
      errno: -32,
      syscall: "write",
    }),
  });
  const { attributes } = parse(out[0]);
  assert.equal(attributes["todaimori.conversation.id"], "c1");
  assert.deepEqual(attributes["todaimori.exception.properties"], {
    code: "EPIPE",
    errno: -32,
    syscall: "write",
  });
});

test("許可した 5 つの名前だけが properties に載り、ほかの名前は載らない", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", {
    err: Object.assign(new Error("失敗した"), {
      code: "E1",
      status: 500,
      errno: -2,
      syscall: "open",
      method: "GET",
      issues: [{ path: "a", message: "不正" }],
      detail: "本文",
      toString: "T",
    }),
  });
  assert.deepEqual(parse(out[0]).attributes["todaimori.exception.properties"], {
    code: "E1",
    status: 500,
    errno: -2,
    syscall: "open",
    method: "GET",
  });
});

test("許可した名前でも、値が object・真偽値・bigint・NaN・Infinity なら載せず、載るものが無ければ属性ごと出さない", () => {
  const { out, logger } = setup();
  logger.error("a", {
    err: Object.assign(new Error("上"), {
      code: { a: 1 },
      status: true,
      errno: Number.NaN,
      syscall: Number.POSITIVE_INFINITY,
      method: 1n,
    }),
  });
  logger.error("b", {
    err: Object.assign(new Error("上"), { code: { a: 1 }, status: 404 }),
  });
  assert.equal(
    "todaimori.exception.properties" in parse(out[0]).attributes,
    false,
  );
  assert.deepEqual(parse(out[1]).attributes["todaimori.exception.properties"], {
    status: 404,
  });
});

test("許可した名前の読み取りが投げても、logger は投げず、その property だけを載せない", () => {
  const { out, logger } = setup();
  const failure = new Error("上");
  Object.defineProperty(failure, "code", {
    enumerable: true,
    get() {
      throw new Error("boom");
    },
  });
  Object.defineProperty(failure, "status", { enumerable: true, value: 500 });
  logger.error("失敗した。", { err: failure });
  assert.deepEqual(parse(out[0]).attributes["todaimori.exception.properties"], {
    status: 500,
  });
});

test("property constructor・__proto__・toString は許可した名前でないので、最上位でも載らない", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", {
    err: Object.assign(new Error("上"), {
      constructor: "C",
      toString: "T",
      code: "E1",
    }),
    id: "s1",
  });
  const { attributes } = parse(out[0]);
  assert.deepEqual(attributes["todaimori.exception.properties"], {
    code: "E1",
  });
  assert.equal(attributes.id, "s1");
});

test("property constructor を持つ cause も、cause は丸ごと消えず、許可した名前だけが載る", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", {
    err: new Error("outer", {
      cause: Object.assign(new Error("inner"), {
        constructor: "x",
        code: "E1",
      }),
    }),
  });
  const cause = parse(out[0]).attributes["todaimori.exception.cause"] as Record<
    string,
    unknown
  >;
  assert.equal(cause.message, "inner");
  assert.deepEqual(cause.properties, { code: "E1" });
});

test("property constructor を持つ errors の要素も、要素は消えず、許可した名前だけが載る", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", {
    err: new AggregateError(
      [Object.assign(new Error("e"), { constructor: "x", code: "E1" })],
      "まとめ",
    ),
  });
  const errors = parse(out[0]).attributes[
    "todaimori.exception.errors"
  ] as Record<string, unknown>[];
  assert.equal(errors[0]?.message, "e");
  assert.deepEqual(errors[0]?.properties, { code: "E1" });
});

test("cause の中と errors の中の Error にも、許可した名前の絞りが掛かる", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", {
    err: new AggregateError(
      [Object.assign(new Error("e"), { issues: ["x"], status: 400 })],
      "まとめ",
      {
        cause: Object.assign(new Error("c"), { detail: "d", errno: 2 }),
      },
    ),
  });
  const { attributes } = parse(out[0]);
  const cause = attributes["todaimori.exception.cause"] as Record<
    string,
    unknown
  >;
  const errors = attributes["todaimori.exception.errors"] as Record<
    string,
    unknown
  >[];
  assert.deepEqual(cause.properties, { errno: 2 });
  assert.deepEqual(errors[0]?.properties, { status: 400 });
});

test("valibot の ValiError を err に渡しても、issues と input の中身は properties に出ない", () => {
  const { out, logger } = setup();
  const marker = "MARKER-INPUT-VALUE";
  let failure: unknown;
  try {
    v.parse(v.pipe(v.string(), v.maxLength(3)), marker);
  } catch (thrown) {
    failure = thrown;
  }
  assert.ok(failure instanceof Error);
  logger.error("失敗した。", { err: failure });
  const { attributes } = parse(out[0]);
  // 目印が文に入らない schema を選んでいることの確認。
  assert.equal(String(attributes["exception.message"]).includes(marker), false);
  assert.equal("todaimori.exception.properties" in attributes, false);
  const props = JSON.stringify(
    attributes["todaimori.exception.properties"] ?? {},
  );
  assert.equal(props.includes("issues"), false);
  assert.equal(props.includes(marker), false);
});

test("object の cause の中身 (headers・body) は、出た 1 行に含まれない", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", {
    err: new Error("上", {
      cause: { headers: { authorization: "SECRET" }, body: "BODY" },
    }),
  });
  assert.equal((out[0] ?? "").includes("SECRET"), false);
  assert.equal((out[0] ?? "").includes("BODY"), false);
  assert.equal(
    parse(out[0]).attributes["todaimori.exception.cause"],
    "[object Object]",
  );
});

test("Error でない cause は、primitive も null も object も String の stringValue で出す", () => {
  const { out, logger } = setup();
  for (const cause of [404, true, null, { a: 1 }]) {
    logger.error("a", { err: new Error("上", { cause }) });
  }
  const values = out.map((line) => {
    const { record } = parse(line);
    return record.attributes.find(
      ({ key }) => key === "todaimori.exception.cause",
    )?.value;
  });
  assert.deepEqual(values, [
    { stringValue: "404" },
    { stringValue: "true" },
    { stringValue: "null" },
    { stringValue: "[object Object]" },
  ]);
});

test("cause の無い Error には todaimori.exception.cause を付けない", () => {
  const { out, logger } = setup();
  logger.error("a", { err: new Error("上") });
  assert.equal("todaimori.exception.cause" in parse(out[0]).attributes, false);
});

test("errors の Error でない要素は、文字列で載せる", () => {
  const { out, logger } = setup();
  logger.error("a", {
    err: new AggregateError([1, null, { a: 1 }, new Error("e")], "まとめ"),
  });
  const { record } = parse(out[0]);
  const errors = record.attributes.find(
    ({ key }) => key === "todaimori.exception.errors",
  )?.value.arrayValue?.values;
  assert.deepEqual(errors?.slice(0, 3), [
    { stringValue: "1" },
    { stringValue: "null" },
    { stringValue: "[object Object]" },
  ]);
  assert.ok(errors?.[3]?.kvlistValue !== undefined);
});

test("AggregateError でない Error の errors property は、許可した名前でないので properties に載らない", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", {
    err: Object.assign(new Error("validation failed"), {
      errors: [{ path: "x" }],
    }),
  });
  const { attributes } = parse(out[0]);
  assert.equal("todaimori.exception.properties" in attributes, false);
  assert.equal("todaimori.exception.errors" in attributes, false);
});

test("cause が Error なら type・message・stacktrace を持つ map で、cause の cause も同じ形", () => {
  const { out, logger } = setup();
  const root = new RangeError("根本");
  const middle = Object.assign(new TypeError("中", { cause: root }), {
    code: "E1",
  });
  logger.error("失敗した。", { err: new Error("上", { cause: middle }) });
  const { attributes } = parse(out[0]);
  const cause = attributes["todaimori.exception.cause"] as Record<
    string,
    unknown
  >;
  assert.equal(cause.type, "TypeError");
  assert.equal(cause.message, "中");
  assert.equal(cause.stacktrace, middle.stack);
  assert.deepEqual(cause.properties, { code: "E1" });
  const inner = cause.cause as Record<string, unknown>;
  assert.equal(inner.type, "RangeError");
  assert.equal(inner.message, "根本");
  assert.equal("cause" in inner, false);
  assert.equal("properties" in inner, false);
});

test("cause の連鎖は、段数の上限の内なら Error として開く", () => {
  const { out, logger } = setup();
  let failure = new Error("根本");
  for (let i = 0; i < 4; i += 1) {
    failure = new Error(`上 ${i}`, { cause: failure });
  }
  logger.error("失敗した。", { err: failure });
  const { attributes } = parse(out[0]);
  const messages: unknown[] = [attributes["exception.message"]];
  let node = attributes["todaimori.exception.cause"];
  while (typeof node === "object" && node !== null) {
    const map = node as Record<string, unknown>;
    messages.push(map.message);
    node = map.cause;
  }
  assert.deepEqual(messages, ["上 3", "上 2", "上 1", "上 0", "根本"]);
});

test("cause の連鎖が段数の上限を超えたら、超えた Error は文字列で残す", () => {
  const { out, logger } = setup();
  let failure = new Error("根本");
  for (let i = 0; i < 20; i += 1) {
    failure = new Error(`上 ${i}`, { cause: failure });
  }
  logger.error("失敗した。", { err: failure });
  let node = parse(out[0]).attributes["todaimori.exception.cause"];
  let opened = 0;
  while (typeof node === "object" && node !== null) {
    opened += 1;
    node = (node as Record<string, unknown>).cause;
  }
  // 最上位の cause から数えて 5 段を開く。その先は 1 つの文字列で、打ち切った位置の Error の表示になる。
  assert.equal(opened, 5);
  assert.equal(typeof node, "string");
  assert.match(String(node), /^Error: 上 \d+$/);
});

test("cause が Error でなければ、String の文字列で載せる", () => {
  const { out, logger } = setup();
  logger.error("a", { err: new Error("上", { cause: "文字列" }) });
  logger.error("b", { err: new Error("上", { cause: { code: 1 } }) });
  assert.equal(parse(out[0]).attributes["todaimori.exception.cause"], "文字列");
  assert.equal(
    parse(out[1]).attributes["todaimori.exception.cause"],
    "[object Object]",
  );
});

test("cause が自分を指す循環でも終わる", () => {
  const { out, logger } = setup();
  const loop = new Error("輪");
  loop.cause = loop;
  logger.error("失敗した。", { err: loop, id: "s1" });
  const { attributes } = parse(out[0]);
  assert.equal(attributes["exception.message"], "輪");
  assert.equal(attributes.id, "s1");
});

test("AggregateError は errors の中の Error を開く", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", {
    err: new AggregateError(
      [new Error("a"), new TypeError("b"), "c"],
      "まとめ",
    ),
  });
  const { attributes } = parse(out[0]);
  assert.equal(attributes["exception.type"], "AggregateError");
  const errors = attributes["todaimori.exception.errors"] as Record<
    string,
    unknown
  >[];
  assert.equal(errors.length, 3);
  assert.equal(errors[0]?.message, "a");
  assert.equal(errors[1]?.type, "TypeError");
  assert.equal(typeof errors[1]?.stacktrace, "string");
  assert.equal(errors[2], "c");
});

test("AggregateError の errors が個数の上限を超えたら、残りは個数だけを文字列で残す", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", {
    err: new AggregateError(
      Array.from({ length: 25 }, (_, i) => new Error(`e${i}`)),
      "まとめ",
    ),
  });
  const errors = parse(out[0]).attributes[
    "todaimori.exception.errors"
  ] as Record<string, unknown>[];
  assert.equal(errors.length, 11);
  assert.equal(errors[9]?.message, "e9");
  assert.equal(errors[10], "... 15 more errors");
});

test("AggregateError の errors が個数の上限ちょうどなら、個数の文字列を足さない", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", {
    err: new AggregateError(
      Array.from({ length: 10 }, (_, i) => new Error(`e${i}`)),
      "まとめ",
    ),
  });
  const errors = parse(out[0]).attributes[
    "todaimori.exception.errors"
  ] as Record<string, unknown>[];
  assert.equal(errors.length, 10);
  assert.equal(errors[9]?.message, "e9");
});

test("Error でない値が err として渡されたら、exception.message に入れる", () => {
  const { out, logger } = setup();
  logger.error("a", { err: "文字列" });
  logger.error("b", { err: { code: 1 } });
  logger.error("c", { err: undefined });
  assert.deepEqual(parse(out[0]).attributes, {
    "exception.message": "文字列",
  });
  assert.deepEqual(parse(out[1]).attributes, {
    "exception.message": "[object Object]",
  });
  assert.deepEqual(parse(out[2]).attributes, {
    "exception.message": "undefined",
  });
});

test("err に数値を渡すと、exception.message が文字列で出る", () => {
  const { out, logger } = setup();
  logger.error("a", { err: 42 });
  const { record } = parse(out[0]);
  assert.deepEqual(
    record.attributes.find(({ key }) => key === "exception.message")?.value,
    { stringValue: "42" },
  );
});

test("String が投げる値を err に渡しても、logger は投げず、置き換えの文字列が出る", () => {
  const { out, logger } = setup();
  logger.error("a", { err: Object.create(null) });
  assert.match(
    String(parse(out[0]).attributes["exception.message"]),
    /文字列にできない値/,
  );
});

test("object や配列の中の Error は、文字列にして載せる", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", { results: [{ reason: new Error("中") }] });
  const { attributes } = parse(out[0]);
  assert.match(String(attributes.results), /Error: 中/);
  assert.equal("exception.type" in attributes, false);
});

test("上限を超える message・stack と、Error の property・文字列の cause も切る", () => {
  const { out, logger } = setup();
  const failure = Object.assign(
    new Error("m".repeat(3_000_000), { cause: "x".repeat(20_000) }),
    { code: "y".repeat(20_000) },
  );
  failure.stack = "s".repeat(50_000);
  logger.error("失敗した。", { err: failure, id: "s1" });
  assert.ok((out[0] ?? "").length < 60_000);
  const { attributes } = parse(out[0]);
  assert.match(
    String(attributes["exception.message"]),
    /^m{10000}\.\.\. 2990000 more characters$/,
  );
  assert.match(
    String(attributes["exception.stacktrace"]),
    /^s{10000}\.\.\. 40000 more characters$/,
  );
  assert.match(
    String(attributes["todaimori.exception.cause"]),
    /more characters$/,
  );
  assert.match(
    String(
      (attributes["todaimori.exception.properties"] as { code: string }).code,
    ),
    /more characters$/,
  );
  assert.equal(attributes.id, "s1");
});

test("循環する object は文字列にし、ほかの key は出る", () => {
  const { out, logger } = setup();
  const circular: Record<string, unknown> = { a: 1 };
  circular.self = circular;
  logger.error("失敗した。", { circular, id: "s1" });
  const { attributes } = parse(out[0]);
  assert.match(String(attributes.circular), /Circular/);
  assert.equal(attributes.id, "s1");
});

test("getter が投げる object は、getter を呼ばずに文字列にする", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", {
    value: {
      get id(): string {
        throw new Error("読めない");
      },
    },
    id: "s1",
  });
  const { attributes } = parse(out[0]);
  assert.match(String(attributes.value), /Getter/);
  assert.equal(attributes.id, "s1");
});

test("文脈の getter が投げても、その key だけを置き換え、ほかの key は出る", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", {
    before: "a",
    get id(): string {
      throw new Error("読めない");
    },
    after: "b",
  });
  const { attributes } = parse(out[0]);
  assert.equal(attributes.before, "a");
  assert.match(String(attributes.id), /読めない/);
  assert.equal(attributes.after, "b");
});

test("util.inspect.custom が投げる object は、その値だけを置き換え、ほかの key は出る", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", {
    value: {
      [inspect.custom]() {
        throw new Error("表示できない");
      },
    },
    id: "s1",
  });
  const { attributes } = parse(out[0]);
  assert.match(String(attributes.value), /表示できない値.*表示できない/);
  assert.equal(attributes.id, "s1");
});

test("Proxy が投げても、ほかの key は出る", () => {
  const { out, logger } = setup();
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
  logger.error("失敗した。", { hostile, id: "s1" });
  const { attributes } = parse(out[0]);
  assert.equal(typeof attributes.hostile, "string");
  assert.equal(attributes.id, "s1");
});

test("大きな object の後ろに在る id の key も、そのまま出る", () => {
  const { out, logger } = setup();
  let node: Record<string, unknown> = { leaf: "x" };
  for (let level = 0; level < 30; level += 1) {
    node = { a: node, b: node, c: node };
  }
  logger.error("失敗した。", { shared: node, id: "s1" });
  const { attributes } = parse(out[0]);
  assert.equal(attributes.id, "s1");
  assert.ok(String(attributes.shared).length <= 4_100);
});

test("大きな Buffer は、長さが上限に収まる文字列にし、後ろの key も出る", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", {
    body: Buffer.alloc(50 * 1024 * 1024, 1),
    id: "s1",
  });
  const { attributes } = parse(out[0]);
  assert.ok(String(attributes.body).length < 1_000);
  assert.equal(attributes.id, "s1");
});

test("大きな配列と型付き配列は、先頭の要素と残りの個数だけを文字列にする", () => {
  const { out, logger } = setup();
  logger.error("失敗した。", {
    items: Array.from({ length: 1_000_000 }, () => 1),
    typed: new Float64Array(5_000_000),
    id: "s1",
  });
  const { attributes } = parse(out[0]);
  assert.match(String(attributes.items), /999980 more items/);
  assert.match(String(attributes.typed), /4999980 more items/);
  assert.equal(attributes.id, "s1");
});

test("key の多い object は、文字列の長さの上限で切り、切ったことを印で残す", () => {
  const { out, logger } = setup();
  const wide = Object.fromEntries(
    Array.from({ length: 100_000 }, (_, i) => [`k${i}`, i]),
  );
  logger.error("失敗した。", { wide, id: "s1" });
  const { attributes } = parse(out[0]);
  assert.ok(String(attributes.wide).length < 4_100);
  assert.match(String(attributes.wide), /\.\.\. \d+ more characters$/);
  assert.equal(attributes.id, "s1");
});

test("自身の key __proto__ が在っても投げず、ほかの key は出る", () => {
  const { out, logger } = setup();
  logger.error(
    "失敗した。",
    JSON.parse('{"__proto__":"1","id":"x"}') as Record<string, unknown>,
  );
  assert.equal(parse(out[0]).attributes.id, "x");
  // Error の property の key が __proto__ でも、同じ。
  logger.error("失敗した。", {
    err: Object.assign(
      new Error("上"),
      JSON.parse('{"__proto__":"1","code":"E"}') as Record<string, unknown>,
    ),
  });
  const { attributes } = parse(out[1]);
  assert.equal(attributes["exception.message"], "上");
  assert.equal(
    (attributes["todaimori.exception.properties"] as { code: string }).code,
    "E",
  );
});

test("write が投げても、呼び出し元へ投げない", () => {
  const logger = createLogger({
    out: {
      write() {
        throw new Error("out");
      },
    },
    now: fixed,
  });
  assert.doesNotThrow(() => logger.error("失敗した。"));
  assert.doesNotThrow(() => logger.info("始めた。"));
});

test("now が投げても、呼び出し元へ投げず、1 行は出る", () => {
  const out: string[] = [];
  const logger = createLogger({
    out: { write: (text) => out.push(text) },
    now: () => {
      throw new Error("時刻");
    },
  });
  assert.doesNotThrow(() => logger.error("失敗した。"));
  assert.equal(parse(out[0]).record.body.stringValue, "失敗した。");
});

test("now が不正な Date を返しても 1 行は出て、時刻は現在時刻になる", () => {
  const out: string[] = [];
  const logger = createLogger({
    out: { write: (text) => out.push(text) },
    now: () => new Date(Number.NaN),
  });
  logger.error("失敗した。");
  assert.match(parse(out[0]).record.timeUnixNano, /^\d+$/);
});

test("文脈の key を列挙できなければ、属性の無い 1 行を出す", () => {
  const { out, logger } = setup();
  const context = new Proxy(
    {},
    {
      ownKeys() {
        throw new Error("列挙できない");
      },
    },
  );
  assert.doesNotThrow(() =>
    logger.error("失敗した。", context as Record<string, unknown>),
  );
  const { record } = parse(out[0]);
  assert.equal(record.body.stringValue, "失敗した。");
  assert.deepEqual(record.attributes, []);
});

test("出力が error event を出しても、未捕捉の例外にならない", () => {
  const emitter = new EventEmitter();
  const output = {
    write: () => true,
    on: (event: "error", listener: (err: unknown) => void) =>
      emitter.on(event, listener),
  };
  const logger = createLogger({ out: output, now: fixed });
  logger.error("失敗した。");
  assert.doesNotThrow(() => emitter.emit("error", new Error("write EPIPE")));
  // listener は 1 つだけ。
  assert.equal(emitter.listenerCount("error"), 1);
});

test("on が投げる出力でも、logger は作れて出力する", () => {
  const out: string[] = [];
  const logger = createLogger({
    out: {
      write: (text) => out.push(text),
      on() {
        throw new Error("on");
      },
    },
    now: fixed,
  });
  logger.info("始めた。");
  assert.equal(out.length, 1);
});

test("cause が undefined の Error には todaimori.exception.cause を付けず、null は文字列で残す", () => {
  const { out, logger } = setup();
  logger.error("a", { err: new Error("x", { cause: undefined }) });
  logger.error("b", { err: new Error("x", { cause: null }) });
  assert.equal("todaimori.exception.cause" in parse(out[0]).attributes, false);
  assert.equal(parse(out[1]).attributes["todaimori.exception.cause"], "null");
});

test("err が undefined か null なら、文字列を exception.message に出し、文脈の側は捨てる", () => {
  const { out, logger } = setup();
  logger.error("a", { "exception.message": "ctx", err: undefined });
  logger.error("b", { "exception.message": "ctx", err: null });
  logger.error("c", { "exception.message": "ctx", err: new Error("real") });
  assert.equal(parse(out[0]).attributes["exception.message"], "undefined");
  assert.equal(parse(out[1]).attributes["exception.message"], "null");
  assert.equal(parse(out[2]).attributes["exception.message"], "real");
});

test("warn は severityNumber 13 と WARN、debug は 5 と DEBUG で出る", () => {
  const out: string[] = [];
  const logger = createLogger({
    out: { write: (text) => out.push(text) },
    level: "DEBUG",
    now: fixed,
  });
  logger.warn("a");
  logger.debug("b");
  assert.deepEqual(
    out.map((line) => [
      parse(line).record.severityNumber,
      parse(line).record.severityText,
    ]),
    [
      [13, "WARN"],
      [5, "DEBUG"],
    ],
  );
});

test("水準を指定しなければ INFO が下限になる", () => {
  const out: string[] = [];
  const logger = createLogger({
    out: { write: (text) => out.push(text) },
    now: fixed,
  });
  logger.debug("a");
  logger.info("b");
  assert.deepEqual(
    out.map((line) => parse(line).record.severityText),
    ["INFO"],
  );
});

test("下限より低い水準は出さず、下限以上は出す", () => {
  const expected: Record<LogLevel, string[]> = {
    ERROR: ["ERROR"],
    WARN: ["ERROR", "WARN"],
    INFO: ["ERROR", "WARN", "INFO"],
    DEBUG: ["ERROR", "WARN", "INFO", "DEBUG"],
  };
  for (const level of LOG_LEVELS) {
    const out: string[] = [];
    const logger = createLogger({
      out: { write: (text) => out.push(text) },
      level,
      now: fixed,
    });
    logger.error("m");
    logger.warn("m");
    logger.info("m");
    logger.debug("m");
    assert.deepEqual(
      out.map((line) => parse(line).record.severityText),
      expected[level],
      level,
    );
  }
});

test("enabled は、水準が下限以上かを返す", () => {
  for (const [level, expected] of [
    ["ERROR", [true, false, false, false]],
    ["WARN", [true, true, false, false]],
    ["INFO", [true, true, true, false]],
    ["DEBUG", [true, true, true, true]],
  ] as const) {
    const logger = createLogger({ out: { write: () => true }, level });
    assert.deepEqual(
      LOG_LEVELS.map((l) => logger.enabled(l)),
      expected,
      level,
    );
  }
  assert.equal(
    createLogger({ out: { write: () => true } }).enabled("DEBUG"),
    false,
  );
});
