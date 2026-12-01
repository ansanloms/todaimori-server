// ログの水準。下限として使い、これより低い水準は出さない。低い順ではなく重い順に並べる。
export const LOG_LEVELS = ["ERROR", "WARN", "INFO", "DEBUG"] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

function isLogLevel(value: string): value is LogLevel {
  return (LOG_LEVELS as readonly string[]).includes(value);
}

// ログの水準の下限を環境変数の値から読む。未設定・空文字・空白だけは既定 (INFO) に落とす。
// 大文字と小文字を区別せずに受け付け、内部では大文字に直す。
// ASCII の英字だけに限る。toUpperCase は ı (トルコ語の点の無い i) を I に直し、ınfo が INFO になってしまう。
export function readLogLevel(raw: string | undefined): LogLevel {
  const trimmed = raw?.trim() || "INFO";
  const upper = /^[A-Za-z]+$/.test(trimmed) ? trimmed.toUpperCase() : trimmed;
  if (!isLogLevel(upper)) {
    throw new Error(
      `環境変数 LOG_LEVEL は ${LOG_LEVELS.join("・")} のいずれかでなければならない。受け取った値は "${raw}"。`,
    );
  }
  return upper;
}
