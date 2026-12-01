// OpenAPI の定義に載せる例。型は schema から付く。
import type * as v from "valibot";
import type { responseGetSchedulersSchema } from "../schemas/ResponseGetSchedulers.ts";

export const ResponseGetSchedulers_default = {
  items: [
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
  ],
  limit: 100,
  offset: 0,
  count: 2,
} satisfies v.InferOutput<typeof responseGetSchedulersSchema>;
