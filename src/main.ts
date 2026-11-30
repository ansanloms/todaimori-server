import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";

// API に認証を定義しないため、既定は loopback だけで待ち受ける (HOST が空文字でも既定に落とす)。
serve({
  fetch: createApp().fetch,
  port: Number(process.env.PORT ?? 3000),
  hostname: process.env.HOST || "127.0.0.1",
});
