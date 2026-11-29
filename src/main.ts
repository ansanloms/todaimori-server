import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";

// 空の store は、JSON ファイルの保存の実装が入るまでの仮。
const app = createApp({ schedulers: { list: async () => [] } });

// API に認証を定義しないため、既定は loopback だけで待ち受ける (HOST が空文字でも既定に落とす)。
serve({
  fetch: app.fetch,
  port: Number(process.env.PORT ?? 3000),
  hostname: process.env.HOST || "127.0.0.1",
});
