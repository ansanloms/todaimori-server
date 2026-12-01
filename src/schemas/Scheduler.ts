import * as v from "valibot";
import { sd, nonBlank, nonEmpty, clientId } from "./common.ts";

export const schedulerInput = () =>
  nonBlank(
    "知らせと一緒に client へ渡す中身。server は解釈しない。空白だけの文字列は受け付けない。",
  );

export const schedulerSchedule = () =>
  nonEmpty(
    "知らせを流す時刻。cron の書式 (分・時・日・月・曜日の 5 欄) で書く。時刻は server の時間帯で解釈する。",
  );

export const schedulerEntries = {
  id: clientId(
    "定期実行の ID。client が決める。英数字で始まり、英数字と `.` `_` `:` `-` を使える。大文字と小文字を区別し、正規化しない。",
  ),
  input: schedulerInput(),
  schedule: schedulerSchedule(),
  once: v.pipe(
    v.boolean(),
    v.description(
      "true なら、時刻が来た時点で定義を消す。受け取る client が居なくても消える。手で発火しても消えない。",
    ),
  ),
};

export const schedulerSchema = v.pipe(
  v.object(schedulerEntries),
  v.description(sd("Scheduler")),
  v.metadata({ ref: "Scheduler" }),
);

export type Scheduler = v.InferOutput<typeof schedulerSchema>;
