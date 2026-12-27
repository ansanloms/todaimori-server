import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { readAnswerTimeoutSeconds } from "./answerTimeout.ts";
import { createApp } from "./app.ts";
import {
  createConversations,
  conversationRecordSchema,
} from "./conversations/conversations.ts";
import { createClaudeEngine } from "./engine/engine.ts";
import { createEventHub } from "./events/events.ts";
import { createEventStreams } from "./events/streams.ts";
import { readLogLevel } from "./logLevel.ts";
import { createLogger } from "./logging/logging.ts";
import { schedulerSchema } from "./schemas/Scheduler.ts";
import { createShutdown } from "./shutdown.ts";
import { createScheduling } from "./scheduling/scheduling.ts";
import { createCollection } from "./store/collection.ts";
import { openDatabase } from "./store/database.ts";

// データの置き場。空文字も既定に落とす。無ければ作る。
const dataDir = process.env.TODAIMORI_DATA_DIR || "./data";
mkdirSync(dataDir, { recursive: true });

// AI が読み書きする workspace と、エンジンの設定用ディレクトリ。絶対 path にして、無ければ作る。
const workspaceDir = resolve(
  process.env.TODAIMORI_WORKSPACE_DIR || join(dataDir, "workspace"),
);
// 資格情報の置き場を、データ用ディレクトリ (既定は cwd 相対) から切り離して 1 か所に置けるようにする。
const configDir = resolve(
  process.env.TODAIMORI_CLAUDE_CONFIG_DIR || join(dataDir, "claude"),
);
mkdirSync(workspaceDir, { recursive: true });
mkdirSync(configDir, { recursive: true });

// 承認と質問の期限 (秒)。
const answerTimeoutSeconds = readAnswerTimeoutSeconds(
  process.env.TODAIMORI_ANSWER_TIMEOUT_SECONDS,
);
const answerTimeoutMs = answerTimeoutSeconds * 1000;

// ログの水準の下限。
const logLevel = readLogLevel(process.env.LOG_LEVEL);

const db = openDatabase(join(dataDir, "todaimori.sqlite"));
const schedulers = createCollection(db, "schedulers", schedulerSchema);
const conversationStore = createCollection(
  db,
  "conversations",
  conversationRecordSchema,
);
// 出力の出口。1 つ作って配る。
const logger = createLogger({ out: process.stdout, level: logLevel });
const events = createEventHub({ logger });
const conversations = createConversations({
  store: conversationStore,
  events,
  engine: createClaudeEngine({ cwd: workspaceDir, configDir, logger }),
  answerTimeoutMs,
  logger,
});
const scheduling = createScheduling({ schedulers, events, logger });
// 保存済みの定義の job を作ってから待ち受ける。
await scheduling.start();
const streams = createEventStreams({ logger });
const app = createApp({
  schedulers,
  events,
  scheduling,
  conversations,
  streams,
  logger,
});

// API に認証を定義しないため、既定は loopback だけで待ち受ける (HOST・PORT が空文字でも既定に落とす)。
// idle timeout は全接続で外す。既定の 10 秒は /events の keep-alive (15 秒おき) より短く、実行の終了を待つ handler (会話の stop・DELETE) も応答の前に切られる。
// 代償として、送りかけの要求の接続と使われない接続は、相手が閉じるまで残る。
const server = Bun.serve({
  fetch: app.fetch,
  port: Number(process.env.PORT || 3000),
  hostname: process.env.HOST || "127.0.0.1",
  idleTimeout: 0,
});
logger.info("待ち受けを始めた。", {
  "server.address": server.hostname,
  "server.port": server.port,
  "todaimori.answer_timeout_ms": answerTimeoutMs,
});

// signal の受け口と段階的な停止は createShutdown が持つ。
createShutdown({
  server,
  scheduling,
  conversations,
  streams,
  exit: (code) => process.exit(code),
  on: (signal, listener) => process.on(signal, listener),
  logger,
});
