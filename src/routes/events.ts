import { Hono } from "hono";
import { describeRoute } from "hono-openapi";
import {
  event_approvalRejected,
  event_approvalRequested,
  event_approvalResolved,
  event_conversationIdle,
  event_conversationRunning,
  event_conversationUpdated,
  event_failure,
  event_messageCreated,
  event_questionRejected,
  event_questionRequested,
  event_questionResolved,
  event_schedulerTriggered,
} from "../examples/ResponseGetEvents.ts";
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
          conversationRunning: event_conversationRunning,
          messageCreated: event_messageCreated,
          conversationIdle: event_conversationIdle,
          failure: event_failure,
          conversationUpdated: event_conversationUpdated,
          approvalRequested: event_approvalRequested,
          approvalResolved: event_approvalResolved,
          approvalRejected: event_approvalRejected,
          questionRequested: event_questionRequested,
          questionResolved: event_questionResolved,
          questionRejected: event_questionRejected,
          schedulerTriggered: event_schedulerTriggered,
        }),
        500: r500,
      },
    }),
  );

  return app;
}
