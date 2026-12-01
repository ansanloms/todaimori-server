import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import {
  createConversations,
  conversationRecordSchema,
} from "./conversations/conversations.ts";
import { createClaudeEngine } from "./engine/engine.ts";
import { createEventHub } from "./events/events.ts";
import { createEventStreams } from "./routes/events.ts";
import { schedulerSchema } from "./schemas/Scheduler.ts";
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

// 承認と質問の期限 (秒)。空文字も既定に落とす。
const answerTimeoutSeconds = Number(
  process.env.TODAIMORI_ANSWER_TIMEOUT_SECONDS || 600,
);
if (!Number.isFinite(answerTimeoutSeconds) || answerTimeoutSeconds <= 0) {
  throw new Error(
    `環境変数 TODAIMORI_ANSWER_TIMEOUT_SECONDS は正の数でなければならない。受け取った値は "${process.env.TODAIMORI_ANSWER_TIMEOUT_SECONDS}"。`,
  );
}

const db = openDatabase(join(dataDir, "todaimori.sqlite"));
const schedulers = createCollection(db, "schedulers", schedulerSchema);
const conversationStore = createCollection(
  db,
  "conversations",
  conversationRecordSchema,
);
const events = createEventHub();
const conversations = createConversations({
  store: conversationStore,
  events,
  engine: createClaudeEngine({ cwd: workspaceDir, configDir }),
  answerTimeoutMs: answerTimeoutSeconds * 1000,
});
const scheduling = createScheduling({ schedulers, events });
// 保存済みの定義の job を作ってから待ち受ける。
await scheduling.start();
const streams = createEventStreams();
const app = createApp({
  schedulers,
  events,
  scheduling,
  conversations,
  streams,
});

// API に認証を定義しないため、既定は loopback だけで待ち受ける (HOST・PORT が空文字でも既定に落とす)。
const server = serve({
  fetch: app.fetch,
  port: Number(process.env.PORT || 3000),
  hostname: process.env.HOST || "127.0.0.1",
});

// 1 回目の signal で graceful に止まる。実行が終わるのを待ち (上限なし)、そのイベントを流し切ってから接続を閉じる。
// graceful の間にもう 1 回受けたら、実行を中断し、流し切りを待たずにすぐ止まる。3 回目以降は何もしない。
// graceful になるのは、server の process だけに signal が届く止め方 (`kill <PID>` 等) に限る。
// 端末の Ctrl-C は、同じ process group に居る子 process (claude) にも届くので、1 回で実行が打ち切られる。
let signals = 0;
function exitNow(): void {
  server.close();
  // serve の戻り値の型は HTTP/2 の server も含む。HTTP/1 の server だけが持つ。
  if ("closeAllConnections" in server) {
    server.closeAllConnections();
  }
  process.exit(0);
}
async function shutdown(): Promise<void> {
  signals += 1;
  if (signals > 2) {
    return;
  }
  try {
    if (signals === 1) {
      scheduling.stop();
      await conversations.close();
      // 新しい接続を止め、開いている接続を流し切って閉じ、全部が終わるのを待つ。
      // 待っている間に 2 回目の signal が来たら、そちらの経路 (exitNow) で抜ける。
      const closed = new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
      await streams.closeAll();
      await closed;
      process.exit(0);
    } else {
      await conversations.stopAll();
      exitNow();
    }
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}
process.on("SIGTERM", () => void shutdown());
process.on("SIGINT", () => void shutdown());
