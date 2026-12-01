// setTimeout が受けられる遅延の上限 (2^31 - 1 ミリ秒) を秒にしたもの。超えると Node は 1 ミリ秒で発火させる。
export const MAX_ANSWER_TIMEOUT_SECONDS = 2_147_483;

// 承認と質問の期限 (秒) を環境変数の値から読む。未設定・空文字・空白だけは既定 (600 秒) に落とす。
export function readAnswerTimeoutSeconds(raw: string | undefined): number {
  const seconds = Number(raw?.trim() || 600);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    throw new Error(
      `環境変数 TODAIMORI_ANSWER_TIMEOUT_SECONDS は正の数でなければならない。受け取った値は "${raw}"。`,
    );
  }
  if (seconds > MAX_ANSWER_TIMEOUT_SECONDS) {
    throw new Error(
      `環境変数 TODAIMORI_ANSWER_TIMEOUT_SECONDS は ${MAX_ANSWER_TIMEOUT_SECONDS} 以下でなければならない。受け取った値は "${raw}"。`,
    );
  }
  return seconds;
}
