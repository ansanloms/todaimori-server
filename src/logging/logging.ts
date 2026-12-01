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

// 値を辿る深さの上限。深い入れ子と、cause の長い連鎖で終わらなくならないようにする。
const MAX_DEPTH = 8;

// 例外を投げずに文字列にする。
function safeString(value: unknown): string {
  try {
    return String(value);
  } catch {
    return "[文字列にできない値]";
  }
}

// 読み取りが投げた値の代わりに載せる文字列。
function unreadable(err: unknown): string {
  return `[読めない値: ${safeString(err)}]`;
}

// 写している最中の状態。祖先の object (循環の検出) と、まだ写せる値の残り数。
interface State {
  ancestors: Set<object>;
  budget: number;
}

// 1 回の出力で写す値の総数の上限。
// 通常の出力は、id と Error 1〜2 個 (cause を含めても数十個) に収まる。
// 同じ object を多数の経路から指す文脈や、大きな配列・key の多い object でも、写す量をこの数で止める。
// 数十個に対して 2 桁多い 1000 にすれば、通常の出力は削られず、行の大きさと処理時間は高々数十 KB と数 ms に収まる。
const MAX_VALUES = 1000;

const OMITTED = "[省略]";

// 値が primitive か。
function isPrimitive(value: unknown): boolean {
  return (
    value === null || (typeof value !== "object" && typeof value !== "function")
  );
}

// 値を JSON にできる形へ写す。元の値は書き換えない。投げない。
// - Error は name・message・stack・cause を持つ object に開く。AggregateError の errors も同じ開き方で載せる。
//   自身の列挙可能な property (code・errno・syscall など) は、値が primitive のものだけ載せる。
//   socket や agent を抱えた request・response のような object は、載せずに落とす。
//   object や配列の中の Error も同じ。
// - BigInt は文字列にする。
// - 祖先に在る object を指す参照 (循環) は、置き換えの文字列にする。
// - 上限より深い値は、置き換えの文字列にする。Error なら name と message を文字列で残す。cause の連鎖の奥の原因を失わないため。
// - 1 回の出力で写す値の総数は MAX_VALUES まで。超えた分は省略する。
// - 読み取りで投げる値 (getter など) は、その値だけを置き換えの文字列にして、ほかの key は残す。
function plain(value: unknown, state: State, depth: number): unknown {
  if (state.budget <= 0) {
    return OMITTED;
  }
  state.budget -= 1;
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (typeof value !== "object" || value === null) {
    return value;
  }
  if (state.ancestors.has(value)) {
    return "[循環]";
  }
  if (depth >= MAX_DEPTH) {
    return value instanceof Error
      ? `[深すぎる値: ${safeString(value)}]`
      : "[深すぎる値]";
  }
  state.ancestors.add(value);
  try {
    return expand(value, state, depth);
  } catch (err) {
    return unreadable(err);
  } finally {
    state.ancestors.delete(value);
  }
}

// key の読み取りを守って、object の中身を写す。値の上限に達したら、残りは写さず省略の印を 1 つ置く。
function readEntries(
  source: object,
  keys: string[],
  state: State,
  depth: number,
  only: (value: unknown) => boolean = () => true,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const key of keys) {
    if (state.budget <= 0) {
      result["…"] = OMITTED;
      break;
    }
    try {
      const value = (source as Record<string, unknown>)[key];
      if (only(value)) {
        result[key] = plain(value, state, depth + 1);
      }
    } catch (err) {
      result[key] = unreadable(err);
    }
  }
  return result;
}

function expand(value: object, state: State, depth: number): unknown {
  if (Array.isArray(value)) {
    const items: unknown[] = [];
    for (let index = 0; index < value.length; index += 1) {
      if (state.budget <= 0) {
        items.push(OMITTED);
        break;
      }
      try {
        items.push(plain(value[index], state, depth + 1));
      } catch (err) {
        items.push(unreadable(err));
      }
    }
    return items;
  }
  if (value instanceof Error) {
    const fixed = ["name", "message", "stack"];
    const own = Object.keys(value).filter((key) => !fixed.includes(key));
    const rest = ["cause", "errors"].filter((key) =>
      key === "cause" ? "cause" in value : value instanceof AggregateError,
    );
    return {
      ...readEntries(value, fixed, state, depth),
      // 自身の property は primitive だけ。cause と errors は own に入っていても下で開く。
      ...readEntries(
        value,
        own.filter((key) => !rest.includes(key)),
        state,
        depth,
        isPrimitive,
      ),
      ...readEntries(value, rest, state, depth),
    };
  }
  const toJSON = (value as { toJSON?: unknown }).toJSON;
  if (typeof toJSON === "function") {
    // Date など、自分で JSON の形を持つ値。
    return plain(toJSON.call(value), state, depth + 1);
  }
  return readEntries(value, Object.keys(value), state, depth);
}

// 1 行にする。投げない。必ず level・time・msg を持つ。
// 文脈は key ごとに写すので、読めない値が在っても、ほかの key は出る。
// 全体を JSON にできなければ key ごとに試し、できない key だけを置き換える。文脈の key を列挙できなければ、level・time・msg だけを出す。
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
  const head = { level, time, msg };
  let entries: Record<string, unknown> = {};
  try {
    const keys = Object.keys(context ?? {}).filter((key) => !RESERVED.has(key));
    entries = readEntries(
      context ?? {},
      keys,
      { ancestors: new Set(), budget: MAX_VALUES },
      -1,
    );
  } catch {
    // 文脈の key を列挙できない。head だけを出す。
  }
  try {
    return `${JSON.stringify({ ...head, ...entries })}\n`;
  } catch {
    // 下で key ごとに試す。
  }
  try {
    const safe: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(entries)) {
      try {
        JSON.stringify(value);
        safe[key] = value;
      } catch (err) {
        safe[key] = unreadable(err);
      }
    }
    return `${JSON.stringify({ ...head, ...safe })}\n`;
  } catch {
    return `${JSON.stringify(head)}\n`;
  }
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
