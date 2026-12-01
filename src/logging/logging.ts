import { inspect } from "node:util";

// server の出力の出口。1 行 1 JSON で、何の処理の失敗かと、どの id で起きたかを残す。
export interface Logger {
  info(msg: string, context?: Record<string, unknown>): void;
  error(msg: string, context?: Record<string, unknown>): void;
}

// 書き込み先。process.stdout・process.stderr が当てはまる。
// on は stream の error event を受ける口。pipe の読み手が居なくなったときの EPIPE は、write の呼び出しが返った後に error event として届く。
export interface Output {
  write(text: string): unknown;
  on?(event: "error", listener: (err: unknown) => void): unknown;
}

// 行の先頭に置く key。文脈に同じ key が在っても、この 3 つを優先して文脈の側を捨てる。
const RESERVED = new Set(["level", "time", "msg"]);

// Error の cause を開く段数の上限。連鎖が長くても、開くのはこの段数までで、それより先の Error は text にする。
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

// 文字列 (文脈の文字列、Error の name・message・stack・自身の property の文字列、cause の文字列、bigint を文字列にしたもの) 1 つごとの長さの上限。
// 通常の stack は十数 frame で 1〜2 千文字なので、10000 文字は削らない。
// SDK が claude の stderr を丸ごと含む数 MB の message で失敗しても、その文字列は 10000 文字で切れる。
// 上限は文字列 1 つごとに掛かり、行全体の長さは縛らない。
// message と stack (stack は message を含む) で約 20 KB になる。cause の連鎖や AggregateError では、文字列の数だけ行が長くなる (cause が 3 段なら約 60 KB、要素 10 個の AggregateError なら約 600 KB)。
// 切るのは後ろ側で、原因に近い先頭が残る。
const MAX_STRING_LENGTH = 10_000;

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

// 数値・真偽値・null は JSON のままで、文字列は MAX_STRING_LENGTH で切り、bigint は文字列にして同じく切る。それ以外 (object・関数・symbol) は text にする。
// undefined は JSON で key ごと出ない。
function simple(value: unknown): unknown {
  if (typeof value === "bigint") {
    return truncate(value.toString(), MAX_STRING_LENGTH);
  }
  if (typeof value === "string") {
    return truncate(value, MAX_STRING_LENGTH);
  }
  if (
    value === null ||
    value === undefined ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  return text(value);
}

// 値を読む。読み取りが投げたら、その値だけを置き換えの文字列にする。
function read(source: object, key: string): unknown {
  try {
    return simple((source as Record<string, unknown>)[key]);
  } catch (err) {
    return `[読めない値: ${safeString(err)}]`;
  }
}

// Error を開く。cause の段数が MAX_CAUSE_DEPTH までなら、Error の cause は同じ形で開く。
// 自身の列挙可能な property は、値が primitive なら simple (文字列と bigint は MAX_STRING_LENGTH で切る) で、それ以外は text にして載せる。
function errorValue(err: Error, depth: number): Record<string, unknown> {
  // 継承した名前 (__proto__・constructor など) と重ならないよう、prototype の無い object に書く。
  const result: Record<string, unknown> = Object.create(null);
  for (const key of ["name", "message", "stack"]) {
    result[key] = read(err, key);
  }
  let own: string[] = [];
  try {
    own = Object.keys(err);
  } catch {
    // key を列挙できない Error は、name・message・stack だけにする。
  }
  for (const key of own) {
    if (
      key === "cause" ||
      (key === "errors" && err instanceof AggregateError) ||
      Object.hasOwn(result, key)
    ) {
      continue;
    }
    result[key] = read(err, key);
  }
  if ("cause" in err) {
    result.cause = child(err, "cause", depth);
  }
  if (err instanceof AggregateError) {
    result.errors = aggregated(err, depth);
  }
  return result;
}

// err[key] を、Error で段数の内なら開き、それ以外は simple にする。
function child(err: Error, key: string, depth: number): unknown {
  try {
    const value = (err as unknown as Record<string, unknown>)[key];
    return value instanceof Error && depth < MAX_CAUSE_DEPTH
      ? errorValue(value, depth + 1)
      : simple(value);
  } catch (thrown) {
    return `[読めない値: ${safeString(thrown)}]`;
  }
}

// AggregateError の errors。要素が Error なら開き、MAX_AGGREGATED_ERRORS 個まで。
function aggregated(err: AggregateError, depth: number): unknown {
  try {
    const { errors } = err;
    if (!Array.isArray(errors)) {
      return simple(errors);
    }
    const items = errors
      .slice(0, MAX_AGGREGATED_ERRORS)
      .map((item: unknown) =>
        item instanceof Error && depth < MAX_CAUSE_DEPTH
          ? errorValue(item, depth + 1)
          : simple(item),
      );
    if (errors.length > MAX_AGGREGATED_ERRORS) {
      items.push(`... ${errors.length - MAX_AGGREGATED_ERRORS} more errors`);
    }
    return items;
  } catch (thrown) {
    return `[読めない値: ${safeString(thrown)}]`;
  }
}

// 文脈の値 1 つを写す。key ごとに独立で、ほかの key の値がどうでも落ちない。
function contextValue(context: object, key: string): unknown {
  try {
    const value = (context as Record<string, unknown>)[key];
    return value instanceof Error ? errorValue(value, 0) : simple(value);
  } catch (err) {
    return `[読めない値: ${safeString(err)}]`;
  }
}

// 1 行にする。投げない。必ず level・time・msg を持つ。
// 文脈の key を列挙できなければ、level・time・msg だけを出す。
// 写した値は文字列・数値・真偽値・null と、それらだけを持つ object と配列なので、JSON.stringify は投げない。
function format(
  level: string,
  msg: string,
  context: Record<string, unknown> | undefined,
  now: () => Date,
): string {
  let time: string;
  try {
    time = now().toISOString();
  } catch {
    time = "";
  }
  const entries: Record<string, unknown> = Object.create(null);
  try {
    for (const key of Object.keys(context ?? {})) {
      if (!RESERVED.has(key)) {
        entries[key] = contextValue(context ?? {}, key);
      }
    }
  } catch {
    // 文脈の key を列挙できない。
  }
  return `${JSON.stringify({ level, time, msg, ...entries })}\n`;
}

// out は info、err は error の出力先。now は時刻の取り方で、テストから固定できるようにする。
// 出力の失敗で、呼び出し元も process も落とさない。
// - write が同期に投げた失敗は、ここで握りつぶす。
// - 非同期に届く失敗 (EPIPE など) は stream の error event になる。出力が on を持てば、error の listener を 1 度だけ付けて捨てる。
//   出力の失敗は出力へ書けないので、記録しない。
export function createLogger(deps: {
  out: Output;
  err: Output;
  now?: () => Date;
}): Logger {
  const now = deps.now ?? (() => new Date());
  for (const output of new Set([deps.out, deps.err])) {
    try {
      output.on?.("error", () => {});
    } catch {
      // listener を付けられない出力は、そのまま使う。
    }
  }
  function emit(
    output: Output,
    level: string,
    msg: string,
    context?: Record<string, unknown>,
  ): void {
    try {
      output.write(format(level, msg, context, now));
    } catch {
      // 出力の失敗を、出力する先が無い。呼び出し元の処理を止めない。
    }
  }
  return {
    info: (msg, context) => emit(deps.out, "info", msg, context),
    error: (msg, context) => emit(deps.err, "error", msg, context),
  };
}

// 何も出さない logger。定義の生成のように、出力を要らない用途に渡す。
export const silentLogger: Logger = { info() {}, error() {} };
