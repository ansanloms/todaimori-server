import { Cron } from "croner";

// 欄ごとの値の範囲。曜日は 0 (日曜) から 6 までで、7 は受け付けない。
const FIELD_RANGES: ReadonlyArray<readonly [number, number]> = [
  [0, 59], // 分
  [0, 23], // 時
  [1, 31], // 日
  [1, 12], // 月
  [0, 6], // 曜日
];

const NUMBER = /^\d+$/;

// 1 項目 (数値・`*`・範囲・ステップ) が欄の範囲に収まるかを見る。
function isValidItem(item: string, [min, max]: readonly [number, number]) {
  const [base = "", step, ...rest] = item.split("/");
  if (rest.length > 0) {
    return false;
  }
  // ステップの n は 1 以上、かつ欄の最大値以下。croner が受けるのは欄の値の個数 (分 60、時 24、曜日 7 等) までで、最大値 + 1 から値の個数までを弾くのはこの検査である。
  if (
    step !== undefined &&
    (!NUMBER.test(step) || Number(step) < 1 || Number(step) > max)
  ) {
    return false;
  }
  if (base === "*") {
    return true;
  }
  const bounds = base.split("-");
  if (!bounds.every((bound) => NUMBER.test(bound))) {
    return false;
  }
  const [from = 0, to = from] = bounds.map(Number);
  if (bounds.length === 1) {
    // 数値は単独でだけ置ける。`a/n` は受け付けない。
    return step === undefined && from >= min && from <= max;
  }
  return bounds.length === 2 && from >= min && to <= max && from <= to;
}

// 5 欄の cron の式の書式に合うかを見る。受けるのは数値・`*`・範囲・列挙・ステップだけで、
// 月名・曜日名・`L`・`#`・`W`・`?`・別名・曜日の 7 は croner が受けても弾く。
// 決して来ない式 (`0 0 31 2 *`) は、次の発火が求まらない (nextRun が null) ので弾く。
export function isValidSchedule(pattern: string): boolean {
  // 欄の区切りは半角の空白 1 つ以上。前後の空白は空の欄になり、弾かれる。
  const fields = pattern.split(/ +/);
  if (fields.length !== FIELD_RANGES.length) {
    return false;
  }
  const inRange = fields.every((field, index) => {
    const range = FIELD_RANGES[index];
    return (
      range !== undefined &&
      field.split(",").every((item) => isValidItem(item, range))
    );
  });
  if (!inRange) {
    return false;
  }
  try {
    const job = new Cron(pattern, { paused: true, mode: "5-part" });
    try {
      return job.nextRun() !== null;
    } finally {
      job.stop();
    }
  } catch {
    return false;
  }
}
