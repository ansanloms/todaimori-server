import { Hono } from "hono";
import { describeRoute } from "hono-openapi";
import * as E from "./examples.ts";
import { notImplemented } from "./problem.ts";
import { operationDescription, r500, sseResponse } from "./responses.ts";

// 未実装。定義に応答を出すためだけに、describeRoute を置く。
export function createEventsRoutes(): Hono {
  const app = new Hono();

  app.get(
    "/events",
    notImplemented,
    describeRoute({
      operationId: "getEvents",
      summary: "イベントの購読。",
      tags: ["events"],
      description: operationDescription("getEvents"),
      responses: {
        200: sseResponse("処理に成功した場合。", {
          conversationRunning: E.event_conversationRunning,
          messageCreated: E.event_messageCreated,
          conversationIdle: E.event_conversationIdle,
          failure: E.event_failure,
          conversationUpdated: E.event_conversationUpdated,
          approvalRequested: E.event_approvalRequested,
          approvalResolved: E.event_approvalResolved,
          approvalRejected: E.event_approvalRejected,
          questionRequested: E.event_questionRequested,
          questionResolved: E.event_questionResolved,
          questionRejected: E.event_questionRejected,
          schedulerTriggered: E.event_schedulerTriggered,
        }),
        500: r500,
      },
    }),
  );

  return app;
}
