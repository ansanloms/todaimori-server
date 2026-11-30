// docs/api/examples の例を TypeScript に写したもの。型は schema から付く。
import type * as v from "valibot";
import type { responseGetSchedulersSchema } from "../schemas/ResponseGetSchedulers.ts";

export const ResponseGetSchedulers_default = [
  {
    id: "discord:morning-brief",
    input: "今日の予定を教えてほしい。",
    schedule: "0 8 * * *",
    once: false,
  },
  {
    id: "discord:memory-digest",
    input: "昨日の記録を読み、memory を整理してほしい。",
    schedule: "30 4 * * *",
    once: false,
  },
] satisfies v.InferOutput<typeof responseGetSchedulersSchema>;
