import { Hono } from "hono";
import { createApprovalsRoutes } from "./routes/approvals.ts";
import { createConversationsRoutes } from "./routes/conversations.ts";
import { createEventsRoutes } from "./routes/events.ts";
import { createQuestionsRoutes } from "./routes/questions.ts";
import { createSchedulersRoutes } from "./routes/schedulers.ts";

export function createApp(): Hono {
  const app = new Hono();

  app.route("/", createSchedulersRoutes());
  app.route("/", createConversationsRoutes());
  app.route("/", createEventsRoutes());
  app.route("/", createApprovalsRoutes());
  app.route("/", createQuestionsRoutes());

  return app;
}
