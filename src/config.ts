import { join, resolve } from "node:path";
import { readAnswerTimeoutSeconds } from "./answerTimeout.ts";
import { readLogLevel, type LogLevel } from "./logLevel.ts";

export type Config = {
  dataDir: string;
  workspaceDir: string;
  claudeConfigDir: string;
  answerTimeoutMs: number;
  logLevel: LogLevel;
  port: number;
  hostname: string;
};

// 環境変数を検査して設定にする。空文字は未設定と同じに扱い、不正なら例外にする。
// 例外の文面は起動失敗のログに載るので、受け取った値を含めない。
export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const dataDir = env.TODAIMORI_DATA_DIR || "./data";
  const workspaceDir = resolve(
    env.TODAIMORI_WORKSPACE_DIR || join(dataDir, "workspace"),
  );
  // 資格情報の置き場を、データ用ディレクトリ (既定は cwd 相対) から切り離して 1 か所に置けるようにする。
  const claudeConfigDir = resolve(
    env.TODAIMORI_CLAUDE_CONFIG_DIR || join(dataDir, "claude"),
  );

  const answerTimeoutMs =
    readAnswerTimeoutSeconds(env.TODAIMORI_ANSWER_TIMEOUT_SECONDS) * 1000;

  const logLevel = readLogLevel(env.LOG_LEVEL);

  const rawPort = env.PORT || "3000";
  const port = Number(rawPort);
  // Number は空白だけの文字列を 0 にするので、別に弾く。
  if (
    rawPort.trim() === "" ||
    !Number.isInteger(port) ||
    port < 0 ||
    port > 65535
  ) {
    throw new Error("環境変数 PORT は 0 から 65535 の整数でなければならない。");
  }

  return {
    dataDir,
    workspaceDir,
    claudeConfigDir,
    answerTimeoutMs,
    logLevel,
    port,
    // API に認証を定義しないため、既定は loopback にする。
    hostname: env.HOST || "127.0.0.1",
  };
}
