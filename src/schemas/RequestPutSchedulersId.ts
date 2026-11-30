import * as v from "valibot";
import { sd } from "./common.ts";
import { schedulerInput, schedulerSchedule } from "./Scheduler.ts";

export const requestPutSchedulersIdSchema = v.pipe(
  v.strictObject({
    input: schedulerInput(),
    schedule: schedulerSchedule(),
    once: v.optional(
      v.pipe(
        v.boolean(),
        v.description(
          "true なら、時刻が来た時点で定義を消す。受け取る client が居なくても消える。手で発火しても消えない。省くと false である。",
        ),
      ),
      false,
    ),
  }),
  v.description(sd("RequestPutSchedulersId")),
  v.metadata({ ref: "RequestPutSchedulersId" }),
);
