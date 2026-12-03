import { inspect } from "node:util";
import { JsonLogsSerializer } from "@opentelemetry/otlp-transformer";
import {
  detectResources,
  resourceFromAttributes,
  serviceNameEnvDetector,
} from "@opentelemetry/resources";
import {
  LoggerProvider,
  SimpleLogRecordProcessor,
} from "@opentelemetry/sdk-logs";
import type { LogRecordExporter } from "@opentelemetry/sdk-logs";
import { isLevelEnabled } from "../logLevel.ts";
import type { LogLevel } from "../logLevel.ts";

// server の出力の出口。OTLP の JSON (OpenTelemetry の file exporter の形式) で、1 行に LogsData 1 つ、その中に LogRecord 1 件を出す。
// 形と属性の名前の正本は Issue #162。
// 水準の使い分け。
// - debug: 受け取った入力・応答の中身 (機微な値はここだけ)、想定内で黙って捨てる分岐、細かい処理の完了と内部の状態の切り替え。
// - info: 利用者の操作 1 件に対する主要な処理、起動・終了・接続の正常な状態遷移、意図した上限や判断で止めたこと。
// - warn: 回復できる異常、入力が不正なので断ったこと、終了処理や上限による打ち切り。
// - error: 例外や相手の拒否で処理が果たせなかったこと (err を付ける)。
// 1 件の実行・接続の中で大量に出るもの (SDK のメッセージ 1 件ごと、SSE への 1 書き込みごと、イベントを流すごと) は出さず、実行・購読の単位 (始めた・終えた・件数) で出す。
// 要求の検査で 400 を返し、理由を client に返すもの (body・ID・クエリの検査、規則の無い allowAlways、質問に合わない答え) は debug。返す相手がいないもの (AI の不正な入力など) は warn。
// 規約: 機微になりうる項目は logger.debug にだけ渡し、ほかの水準には長さや件数を渡す。対象は次の 8 つ。
// - todaimori.message.text
// - todaimori.conversation.system_prompt
// - todaimori.approval.input
// - todaimori.approval.comment
// - todaimori.approval.decision_reason
// - todaimori.question.items
// - todaimori.question.answers
// - todaimori.question.comment
// ロガーは属性の名前を見ないので、この規約は呼び出し側が守る。
// token と環境変数の値そのものは、どの水準にも載せない (server.address・server.port は待ち受けの場所で、秘密ではない)。
// enabled は、その水準が出るか。debug にだけ載せる値の組み立て (JSON.stringify など) が重いとき、出ない水準では組み立てないために使う。
export interface Logger {
  enabled(level: LogLevel): boolean;
  debug(msg: string, context?: Record<string, unknown>): void;
  info(msg: string, context?: Record<string, unknown>): void;
  warn(msg: string, context?: Record<string, unknown>): void;
  error(msg: string, context?: Record<string, unknown>): void;
}

// 書き込み先。process.stdout が当てはまる。
// on は stream の error event を受ける口。pipe の読み手が居なくなったときの EPIPE は、write の呼び出しが返った後に error event として届く。
export interface Output {
  write(text: string): unknown;
  on?(event: "error", listener: (err: unknown) => void): unknown;
}

// service.name の既定。環境変数 OTEL_SERVICE_NAME があればそちらを使う。scope の名前にも使う。
const DEFAULT_SERVICE_NAME = "todaimori-server";

// 水準ごとの OTLP の severityNumber。severityText は水準の名前をそのまま使う。
const SEVERITY_NUMBERS: Record<LogLevel, number> = {
  ERROR: 17,
  WARN: 13,
  INFO: 9,
  DEBUG: 5,
};

// Error の cause を開く段数の上限。連鎖が長くても、開くのはこの段数までで、それより先の Error は String にする。
const MAX_CAUSE_DEPTH = 5;

// AggregateError の errors を開く個数の上限。超えた分は個数だけを文字列で残す。
const MAX_AGGREGATED_ERRORS = 10;

// util.inspect に渡す上限。
// 深さ 3: 文脈の値の中の object を 3 段まで見せる (それより先は [Object])。
// 配列・Set・Map・Buffer・型付き配列の要素は 20 個まで (残りは「... n more items」)。
// 文字列は 500 文字まで (残りは「... n more characters」)。
// breakLength を無限にして 1 行に収める。
const INSPECT_OPTIONS = {
  depth: 3,
  maxArrayLength: 20,
  maxStringLength: 500,
  breakLength: Infinity,
  compact: true,
  getters: false,
} as const;

// util.inspect の結果の長さの上限。
// util.inspect は key の多い object の key を数えず、10 万 key で 1.4 MB の文字列を返す。要素数の option が効かない入力の出力を、ここで切る。
// 通常の文脈 (id と Error 数個) は数百文字なので、4000 文字は通常の出力を削らない。
const MAX_TEXT_LENGTH = 4000;

// 文字列 (文脈の文字列、Error の name・message・stack・許可した property の文字列、cause の文字列、bigint を文字列にしたもの) 1 つごとの長さの上限。
// 通常の stack は十数 frame で 1〜2 千文字なので、10000 文字は削らない。
// SDK が claude の stderr を丸ごと含む数 MB の message で失敗しても、その文字列は 10000 文字で切れる。
// 上限は文字列 1 つごとに掛かり、行全体の長さは縛らない。
// message と stack (stack は message を含む) で約 20 KB になる。cause の連鎖や AggregateError では、文字列の数だけ行が長くなる (cause が 3 段なら約 60 KB、要素 10 個の AggregateError なら約 600 KB)。
// 切るのは後ろ側で、原因に近い先頭が残る。
const MAX_STRING_LENGTH = 10_000;

// 属性の値。OTLP の AnyValue のうち、ここで使う形 (文字列・数値・真偽値・配列・map)。
type Primitive = string | number | boolean;
type Value = Primitive | Value[] | { [key: string]: Value };

// max 文字を超えたら切り、切った文字数を末尾に付ける。
function truncate(value: string, max: number): string {
  return value.length > max
    ? `${value.slice(0, max)}... ${value.length - max} more characters`
    : value;
}

// 例外を投げずに文字列にする。
function safeString(value: unknown): string {
  try {
    return String(value);
  } catch {
    return "[文字列にできない値]";
  }
}

// primitive 以外の値を、util.inspect で文字列にする。投げない。
// 循環は [Circular]、getter は呼ばずに [Getter]、深さの上限より深い object は [Object] になる。
// util.inspect が投げる値 ([util.inspect.custom] が投げるなど) は、その値だけを置き換えの文字列にする。
// 結果が MAX_TEXT_LENGTH を超えたら切り、切った文字数を末尾に付ける。
function text(value: unknown): string {
  let result: string;
  try {
    result = inspect(value, INSPECT_OPTIONS);
  } catch (err) {
    return `[表示できない値: ${safeString(err)}]`;
  }
  return truncate(result, MAX_TEXT_LENGTH);
}

// 属性の値 1 つを写す。
// 文字列は MAX_STRING_LENGTH で切り、bigint は文字列にして同じく切る。数値と真偽値はそのまま (NaN と Infinity は JSON で null になり、安全な整数の範囲を超える整数は int64 として読めないので、文字列にする)。
// undefined と null は属性にしない (undefined を返す)。それ以外 (object・関数・symbol) は text にする。
function simple(value: unknown): Primitive | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === "bigint") {
    return truncate(value.toString(), MAX_STRING_LENGTH);
  }
  if (typeof value === "string") {
    return truncate(value, MAX_STRING_LENGTH);
  }
  if (typeof value === "number") {
    // 安全な整数の範囲を超える整数は、intValue が指数表記になり int64 として読めないので、文字列にする。
    return Number.isFinite(value) &&
      (!Number.isInteger(value) || Number.isSafeInteger(value))
      ? value
      : String(value);
  }
  if (typeof value === "boolean") {
    return value;
  }
  return text(value);
}

// source[key] を読んで simple にする。読み取りが投げたら、その値だけを置き換えの文字列にする。
function read(source: object, key: string): Primitive | undefined {
  try {
    return simple((source as Record<string, unknown>)[key]);
  } catch (err) {
    return `[読めない値: ${safeString(err)}]`;
  }
}

// 値を String で文字列にする。Error でない cause・errors の要素・err の値と、段数を超えた Error と、err 以外の key の Error に使う。
// util.inspect では開かないので、object の中身 (headers や body など) は出ない。
// String が投げる値 (toString が壊れた object、prototype の無い object など) は、置き換えの文字列にする。MAX_STRING_LENGTH で切る。
function stringOf(value: unknown): string {
  return truncate(safeString(value), MAX_STRING_LENGTH);
}

// map と同じ形を、継承した名前 (__proto__・constructor など) と重ならない prototype の無い object で作る。
function dict(): Record<string, Value> {
  return Object.create(null);
}

// properties に載せる名前。Error が抱える本文 (valibot の ValiError の issues など) を出さないために、この名前だけを許可する。
const PROPERTY_KEYS = ["code", "status", "errno", "syscall", "method"] as const;

// Error 自身の列挙可能な property のうち、PROPERTY_KEYS の名前で、値が文字列か有限の数値のものの map。
// それ以外の名前と値 (object・真偽値・bigint・NaN・Infinity など) は載せない。読み取りが投げた property も載せない。
// property が 1 つも無ければ undefined。
function properties(err: Error): Record<string, Value> | undefined {
  let own: string[] = [];
  try {
    own = Object.keys(err);
  } catch {
    // key を列挙できない Error は、property 無しにする。
  }
  const result = dict();
  let count = 0;
  for (const key of PROPERTY_KEYS) {
    if (!own.includes(key)) {
      continue;
    }
    try {
      const value = (err as unknown as Record<string, unknown>)[key];
      if (
        typeof value === "string" ||
        (typeof value === "number" && Number.isFinite(value))
      ) {
        // 文字列は切り、安全な整数の範囲を超える整数は文字列にする (simple の扱い)。
        result[key] = simple(value) as Primitive;
        count += 1;
      }
    } catch {
      // 読み取りが投げた property は載せない。
    }
  }
  return count > 0 ? result : undefined;
}

// Error を type・message・stacktrace・properties・cause・errors を持つ map にする。
// depth は err が cause の何段目か (文脈に直接在る Error は 0)。cause と errors の Error は depth が MAX_CAUSE_DEPTH より小さい間だけ開く。
function errorParts(err: Error, depth: number): Record<string, Value> {
  const result = dict();
  const type = read(err, "name");
  const message = read(err, "message");
  const stacktrace = read(err, "stack");
  if (type !== undefined) {
    result.type = type;
  }
  if (message !== undefined) {
    result.message = message;
  }
  if (stacktrace !== undefined) {
    result.stacktrace = stacktrace;
  }
  const props = properties(err);
  if (props !== undefined) {
    result.properties = props;
  }
  const cause = causeOf(err, depth);
  if (cause !== undefined) {
    result.cause = cause;
  }
  if (err instanceof AggregateError) {
    const errors = aggregated(err, depth);
    if (errors !== undefined) {
      result.errors = errors;
    }
  }
  return result;
}

// 値が Error で段数の内なら開き、それ以外 (Error でない値と、段数を超えた Error) は String の文字列にする。
function open(value: unknown, depth: number): Value {
  return value instanceof Error && depth < MAX_CAUSE_DEPTH
    ? errorParts(value, depth + 1)
    : stringOf(value);
}

// err の cause。cause が無ければ undefined。
function causeOf(err: Error, depth: number): Value | undefined {
  try {
    // cause が無い Error と、cause が undefined の Error は、属性を出さない。null は文字列 "null" で残す。
    if (!("cause" in err)) {
      return undefined;
    }
    // getter でも 1 回だけ読み、判定した値をそのまま出す。
    const cause = err.cause;
    return cause === undefined ? undefined : open(cause, depth);
  } catch (thrown) {
    return `[読めない値: ${safeString(thrown)}]`;
  }
}

// AggregateError の errors。要素が Error なら開き、MAX_AGGREGATED_ERRORS 個まで。
// cause の undefined は属性を出さないが、errors の undefined の要素は、配列の位置を保つために文字列で残す。この違いは意図したもの。
function aggregated(err: AggregateError, depth: number): Value | undefined {
  try {
    const { errors } = err;
    if (!Array.isArray(errors)) {
      return stringOf(errors);
    }
    const items: Value[] = errors
      .slice(0, MAX_AGGREGATED_ERRORS)
      .map((item: unknown) => open(item, depth));
    if (errors.length > MAX_AGGREGATED_ERRORS) {
      items.push(`... ${errors.length - MAX_AGGREGATED_ERRORS} more errors`);
    }
    return items;
  } catch (thrown) {
    return `[読めない値: ${safeString(thrown)}]`;
  }
}

// err から作る属性の名前。文脈に同じ名前の key が在っても、err の側が勝つ (文脈の側を捨てる)。
const EXCEPTION_KEYS = [
  "exception.type",
  "exception.message",
  "exception.stacktrace",
  "todaimori.exception.properties",
  "todaimori.exception.cause",
  "todaimori.exception.errors",
] as const;

// err の値を exception.* と todaimori.exception.* の属性にする。Error でない値は exception.message に入れる。
function exceptionAttributes(value: unknown): Record<string, Value> {
  const result = dict();
  if (value instanceof Error) {
    const parts = errorParts(value, 0);
    const mapping = [
      parts.type,
      parts.message,
      parts.stacktrace,
      parts.properties,
      parts.cause,
      parts.errors,
    ];
    EXCEPTION_KEYS.forEach((name, index) => {
      const part = mapping[index];
      if (part !== undefined) {
        result[name] = part;
      }
    });
  } else {
    // undefined・null・数値・真偽値も含め、Error でない値は常に文字列にする。
    result["exception.message"] = stringOf(value);
  }
  return result;
}

// 文脈を属性の map にする。投げない。
// 文脈の key を列挙できなければ、属性無しにする。key ごとに独立で、ほかの key の値がどうでも落ちない。
// exception.* と todaimori.exception.* に開くのは、key が err の値だけ。ほかの key の値そのものが Error なら、その key の下に String の文字列で載せる。
// 値が object や配列なら util.inspect の文字列になり、中に在る Error も開かれる (property も含む)。
// err という key が在れば、文脈の exception.* と todaimori.exception.* の key は捨て、err から作った属性を出す。
function attributesOf(
  context: Record<string, unknown> | undefined,
): Record<string, Value> {
  const attributes = dict();
  if (context === undefined) {
    return attributes;
  }
  let keys: string[] = [];
  try {
    keys = Object.keys(context);
  } catch {
    // 文脈の key を列挙できない。
  }
  let exception: Record<string, Value> | undefined;
  for (const key of keys) {
    try {
      const value = context[key];
      if (key === "err") {
        exception = exceptionAttributes(value);
      } else if (value instanceof Error) {
        attributes[key] = stringOf(value);
      } else {
        const simpleValue = simple(value);
        if (simpleValue !== undefined) {
          attributes[key] = simpleValue;
        }
      }
    } catch (thrown) {
      const replaced = `[読めない値: ${safeString(thrown)}]`;
      if (key === "err") {
        exception = dict();
        exception["exception.message"] = replaced;
      } else {
        attributes[key] = replaced;
      }
    }
  }
  if (exception === undefined) {
    return attributes;
  }
  for (const name of EXCEPTION_KEYS) {
    delete attributes[name];
  }
  return Object.assign(attributes, exception);
}

// exporter が使い回す decoder。
const decoder = new TextDecoder();

// 1 件ずつ OTLP の JSON にして、末尾に改行を付けて out へ書く exporter。
// 1 回の export に記録が複数来ても、1 行に 1 件になるように 1 件ずつ serialize する。
// 失敗 (serialize・write) は握りつぶし、SDK へは成功を返す。出力の失敗を、出力する先が無い。
function createExporter(out: Output): LogRecordExporter {
  return {
    export(logs, resultCallback) {
      for (const log of logs) {
        try {
          const bytes = JsonLogsSerializer.serializeRequest([log]);
          if (bytes !== undefined) {
            out.write(`${decoder.decode(bytes)}\n`);
          }
        } catch {
          // この 1 件だけ捨てる。
        }
      }
      // ExportResultCode.SUCCESS は 0。
      resultCallback({ code: 0 });
    },
    shutdown: () => Promise.resolve(),
    forceFlush: () => Promise.resolve(),
  };
}

// service.name の resource。OTEL_SERVICE_NAME が在ればそれ、無ければ serviceName。
// resource の merge は引数側が勝つ。
function createResource(serviceName: string) {
  const base = resourceFromAttributes({ "service.name": serviceName });
  try {
    return base.merge(detectResources({ detectors: [serviceNameEnvDetector] }));
  } catch {
    return base;
  }
}

// 時刻。Temporal.Instant を OTel の HrTime ([秒, ナノ秒]) にする。now が投げたら undefined にして、SDK に現在時刻を取らせる。
function timeOf(now: () => Temporal.Instant): [number, number] | undefined {
  try {
    const ns = now().epochNanoseconds;
    const sec = ns / 1_000_000_000n;
    return [Number(sec), Number(ns - sec * 1_000_000_000n)];
  } catch {
    return undefined;
  }
}

// out は出力先。level はログの水準の下限で、既定は INFO。これより低い水準は出さない。serviceName は resource の service.name の既定 (環境変数 OTEL_SERVICE_NAME が優先) と scope の名前。now は時刻の取り方 (Temporal.Instant を返す) で、テストから固定できるようにする。
// 出力の失敗で、呼び出し元も process も落とさない。
// - SDK・serializer・write・now・文脈の読み取りが同期に投げた失敗は、ここで握りつぶす。
// - 非同期に届く失敗 (EPIPE など) は stream の error event になる。出力が on を持てば、error の listener を 1 度だけ付けて捨てる。
//   出力の失敗は出力へ書けないので、記録しない。
export function createLogger(deps: {
  out: Output;
  level?: LogLevel;
  serviceName?: string;
  now?: () => Temporal.Instant;
}): Logger {
  const minLevel = deps.level ?? "INFO";
  // 空文字は既定の名前に落とす。
  const serviceName = deps.serviceName || DEFAULT_SERVICE_NAME;
  const now = deps.now ?? (() => Temporal.Now.instant());
  try {
    deps.out.on?.("error", () => {});
  } catch {
    // listener を付けられない出力は、そのまま使う。
  }
  let sdkLogger: ReturnType<LoggerProvider["getLogger"]> | undefined;
  try {
    const provider = new LoggerProvider({
      resource: createResource(serviceName),
      processors: [
        new SimpleLogRecordProcessor({ exporter: createExporter(deps.out) }),
      ],
    });
    sdkLogger = provider.getLogger(serviceName);
  } catch {
    // SDK を組めなければ、何も出さない。
  }
  function emit(
    level: LogLevel,
    msg: string,
    context?: Record<string, unknown>,
  ): void {
    if (!isLevelEnabled(minLevel, level)) {
      return;
    }
    const severityNumber = SEVERITY_NUMBERS[level];
    try {
      const time = timeOf(now);
      sdkLogger?.emit({
        severityNumber,
        severityText: level,
        body: msg,
        attributes: attributesOf(context),
        ...(time === undefined
          ? {}
          : { timestamp: time, observedTimestamp: time }),
      });
    } catch {
      // 出力の失敗を、出力する先が無い。呼び出し元の処理を止めない。
    }
  }
  return {
    enabled: (level) => isLevelEnabled(minLevel, level),
    debug: (msg, context) => emit("DEBUG", msg, context),
    info: (msg, context) => emit("INFO", msg, context),
    warn: (msg, context) => emit("WARN", msg, context),
    error: (msg, context) => emit("ERROR", msg, context),
  };
}

// 何も出さない logger。定義の生成のように、出力を要らない用途に渡す。
export const silentLogger: Logger = {
  enabled: () => false,
  debug() {},
  info() {},
  warn() {},
  error() {},
};
