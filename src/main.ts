import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { createEventHub } from "./events.ts";
import { schedulerSchema } from "./generated/valibot/index.ts";
import { createCollection } from "./store/collection.ts";
import { openDatabase } from "./store/database.ts";

// データの置き場。空文字も既定に落とす。無ければ作る。
const dataDir = process.env.TODAIMORI_DATA_DIR || "./data";
mkdirSync(dataDir, { recursive: true });

const db = openDatabase(join(dataDir, "todaimori.sqlite"));
const app = createApp({
  schedulers: createCollection(db, "schedulers", schedulerSchema),
  events: createEventHub(),
});

// API に認証を定義しないため、既定は loopback だけで待ち受ける (HOST が空文字でも既定に落とす)。
serve({
  fetch: app.fetch,
  port: Number(process.env.PORT ?? 3000),
  hostname: process.env.HOST || "127.0.0.1",
});
