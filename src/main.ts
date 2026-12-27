import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { createApp } from "./app.ts";
import { type Config, loadConfig } from "./config.ts";
import {
  createConversations,
  conversationRecordSchema,
} from "./conversations/conversations.ts";
import { createClaudeEngine } from "./engine/engine.ts";
import { createEventHub } from "./events/events.ts";
import { createEventStreams } from "./events/streams.ts";
import { createLogger } from "./logging/logging.ts";
import { schedulerSchema } from "./schemas/Scheduler.ts";
import { createShutdown } from "./shutdown.ts";
import { createScheduling } from "./scheduling/scheduling.ts";
import { createCollection } from "./store/collection.ts";
import { openDatabase } from "./store/database.ts";

let config: Config;
try {
  config = loadConfig(process.env);
} catch (error) {
  // ログレベルが決まる前なので、INFO に固定する。
  createLogger({ out: process.stdout, level: "INFO" }).error(
    "設定の読み込みに失敗した。",
    { err: error },
  );
  process.exit(1);
}
// 出力の出口。1 つ作って配る。
const logger = createLogger({ out: process.stdout, level: config.logLevel });

try {
  const { dataDir, workspaceDir, claudeConfigDir, answerTimeoutMs } = config;

  mkdirSync(dataDir, { recursive: true });
  mkdirSync(workspaceDir, { recursive: true });
  mkdirSync(claudeConfigDir, { recursive: true });

  const db = openDatabase(join(dataDir, "todaimori.sqlite"));
  const schedulers = createCollection(db, "schedulers", schedulerSchema);
  const conversationStore = createCollection(
    db,
    "conversations",
    conversationRecordSchema,
  );
  const events = createEventHub({ logger });
  const conversations = createConversations({
    store: conversationStore,
    events,
    engine: createClaudeEngine({
      cwd: workspaceDir,
      configDir: claudeConfigDir,
      logger,
    }),
    answerTimeoutMs,
    logger,
  });
  const scheduling = createScheduling({ schedulers, events, logger });
  // 保存済みの定義の job を作ってから待ち受ける。
  scheduling.start();
  const streams = createEventStreams({ logger });
  const app = createApp({
    schedulers,
    events,
    scheduling,
    conversations,
    streams,
    logger,
  });

  // idle timeout は全接続で外す。既定の 10 秒は /events の keep-alive (15 秒おき) より短く、実行の終了を待つ handler (会話の stop・DELETE) も応答の前に切られる。
  // 代償として、送りかけの要求の接続と使われない接続は、相手が閉じるまで残る。
  const server = Bun.serve({
    fetch: app.fetch,
    port: config.port,
    hostname: config.hostname,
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
} catch (error) {
  logger.error("server の起動に失敗した。", { err: error });
  process.exit(1);
}
