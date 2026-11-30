import * as v from "valibot";
import { sd, refOf } from "./common.ts";
import { serverEventSchema } from "./ServerEvent.ts";

// SSE の 1 イベント。data は JSON 文字列。
// contentMediaType と contentSchema は valibot の機能から出せない。metadata で keyword を足し、$ref は手書きする。
// v.parseJson() を pipe に入れると、応答 (output) の向きでは data が serverEventSchema の object として出てしまうので使わない。
export const responseGetEventsSchema = v.pipe(
  v.object({
    data: v.pipe(
      v.string(),
      v.description("イベントの本体。JSON 文字列である。"),
      v.metadata({
        contentMediaType: "application/json",
        contentSchema: refOf(serverEventSchema),
      }),
    ),
  }),
  v.description(sd("ResponseGetEvents")),
  v.metadata({ ref: "ResponseGetEvents" }),
);
