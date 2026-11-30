import { Hono } from "hono";
import type {
  DeleteSchedulersIdResponses,
  GetSchedulersIdResponses,
  GetSchedulersResponses,
  PostSchedulersIdTriggerResponses,
  PutSchedulersIdResponses,
  Scheduler,
} from "../generated/types/index.ts";
import {
  putSchedulersIdBodySchema,
  putSchedulersIdPathSchema,
} from "../generated/valibot/index.ts";
import type { EventHub } from "../events.ts";
import type { OperationResponse } from "../response.ts";
import { isValidSchedule } from "../schedule.ts";
import type { Scheduling } from "../scheduling.ts";
import type { Collection } from "../store/collection.ts";
import { problem } from "./problem.ts";
import { requireJson, validateBody, validateId } from "./validate.ts";

const DETAIL_INVALID_SCHEDULE =
  "schedule は cron の書式 (分・時・日・月・曜日の 5 欄) で指定する。";
const DETAIL_INVALID_BODY = "body が定義に合わない。";
const DETAIL_NOT_FOUND = "指定した定期実行が存在しない。";

const validateSchedulerId = validateId(putSchedulersIdPathSchema);
const validateSchedulerBody = validateBody(
  putSchedulersIdBodySchema,
  DETAIL_INVALID_BODY,
  (body) =>
    isValidSchedule(body.schedule) ? undefined : DETAIL_INVALID_SCHEDULE,
);

export function createSchedulersRoutes(deps: {
  schedulers: Collection<Scheduler>;
  scheduling: Scheduling;
  events: EventHub;
}): Hono {
  const app = new Hono();

  app.get(
    "/schedulers",
    async (c): Promise<OperationResponse<GetSchedulersResponses>> => {
      return c.json(await deps.schedulers.list(), 200);
    },
  );

  app.get(
    "/schedulers/:id",
    validateSchedulerId,
    async (c): Promise<OperationResponse<GetSchedulersIdResponses>> => {
      const { id } = c.req.valid("param");
      const found = await deps.schedulers.get(id);
      if (found === undefined) {
        return problem(c, 404, DETAIL_NOT_FOUND);
      }
      return c.json(found, 200);
    },
  );

  app.put(
    "/schedulers/:id",
    validateSchedulerId,
    requireJson,
    validateSchedulerBody,
    async (c): Promise<OperationResponse<PutSchedulersIdResponses>> => {
      const { id } = c.req.valid("param");
      const body = c.req.valid("json");
      const scheduler: Scheduler = { id, ...body };
      const { created } = await deps.schedulers.put(id, scheduler);
      deps.scheduling.set(scheduler);
      return created ? c.json(scheduler, 201) : c.json(scheduler, 200);
    },
  );

  app.delete(
    "/schedulers/:id",
    validateSchedulerId,
    async (c): Promise<OperationResponse<DeleteSchedulersIdResponses>> => {
      const { id } = c.req.valid("param");
      if (!(await deps.schedulers.delete(id))) {
        return problem(c, 404, DETAIL_NOT_FOUND);
      }
      deps.scheduling.remove(id);
      return c.body(null, 204);
    },
  );

  app.post(
    "/schedulers/:id/trigger",
    validateSchedulerId,
    async (c): Promise<OperationResponse<PostSchedulersIdTriggerResponses>> => {
      const { id } = c.req.valid("param");
      const found = await deps.schedulers.get(id);
      if (found === undefined) {
        return problem(c, 404, DETAIL_NOT_FOUND);
      }
      // 定義は変えない。once が true でも消さない。
      // 繋がっている接続へ書き込みを渡した時点で 204 を返す。届いたかは確かめない。
      deps.events.publish({
        type: "scheduler.triggered",
        scheduler: found,
        trigger: "manual",
      });
      return c.body(null, 204);
    },
  );

  return app;
}
