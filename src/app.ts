import { STATUS_CODES } from "node:http";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { Failure } from "./schemas/Failure.ts";
import type { Scheduler } from "./schemas/Scheduler.ts";
import type { Conversations } from "./conversations/conversations.ts";
import type { EventHub } from "./events/events.ts";
import { createApprovalsRoutes } from "./routes/approvals.ts";
import { createConversationsRoutes } from "./routes/conversations.ts";
import type { EventStreams } from "./routes/events.ts";
import { createEventsRoutes } from "./routes/events.ts";
import { PROBLEM_JSON, problem } from "./routes/problem.ts";
import { createQuestionsRoutes } from "./routes/questions.ts";
import { createSchedulersRoutes } from "./routes/schedulers.ts";
import type { Scheduling } from "./scheduling/scheduling.ts";
import type { Collection } from "./store/collection.ts";

export function createApp(deps: {
  schedulers: Collection<Scheduler>;
  events: EventHub;
  scheduling: Scheduling;
  conversations: Conversations;
  streams: EventStreams;
}) {
  const app = new Hono()
    .route("/", createSchedulersRoutes(deps))
    .route("/", createConversationsRoutes(deps))
    .route("/", createEventsRoutes(deps))
    .route("/", createApprovalsRoutes(deps))
    .route("/", createQuestionsRoutes(deps));

  // 定義に無い path と、path は在るがメソッドが違う要求は、どちらもここに落ちる。
  app.notFound((c) => problem(c, 404));

  // 例外の中身は応答に出さない。原因は onError の差し替えで消える Hono 既定の出力に代えて残す。
  // Hono の validator が壊れた JSON に投げるような 4xx の HTTPException は、原因を残さず status のまま返す。
  // 5xx の HTTPException は原因を残した上で、その status のまま返す。
  app.onError((err, c) => {
    if (err instanceof HTTPException) {
      const status = err.status;
      if (status >= 500) {
        console.error(err);
      }
      const body: Failure = {
        type: "about:blank",
        title: STATUS_CODES[status] ?? "",
        status,
      };
      return c.json(body, status, PROBLEM_JSON);
    }
    console.error(err);
    const body: Failure = {
      type: "about:blank",
      title: "Internal Server Error",
      status: 500,
    };
    return c.json(body, 500, PROBLEM_JSON);
  });

  return app;
}

export type AppType = ReturnType<typeof createApp>;
