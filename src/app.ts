import { Hono } from "hono";
import type {
  Failure,
  GetSchedulersResponses,
} from "./generated/types/index.ts";
import type { OperationResponse } from "./response.ts";
import type { SchedulerStore } from "./scheduler-store.ts";

export function createApp(deps: { schedulers: SchedulerStore }): Hono {
  const app = new Hono();

  app.get(
    "/schedulers",
    async (c): Promise<OperationResponse<GetSchedulersResponses>> => {
      return c.json(await deps.schedulers.list(), 200);
    },
  );

  // 例外の中身は応答に出さない。原因は onError の差し替えで消える Hono 既定の出力に代えて残す。
  app.onError((err, c) => {
    console.error(err);
    const body: Failure = {
      type: "about:blank",
      title: "Internal Server Error",
      status: 500,
    };
    return c.json(body, 500, { "Content-Type": "application/problem+json" });
  });

  return app;
}
