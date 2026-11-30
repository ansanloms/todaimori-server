import * as v from "valibot";
import { sd } from "./common.ts";
import {
  conversationConfigSchema,
  conversationConfigEntries,
} from "./ConversationConfig.ts";

// 現行: config: { unevaluatedProperties: false, allOf: [$ref conversationConfigSchema] }。
// intersect([conversationConfigSchema]) が allOf: [$ref] になる。unevaluatedProperties は valibot の機能から出せないので metadata で足す。
// valibot の intersect は未知の項目を弾かないので、検査は v.check で別に足す (v.check は JSON Schema に出ない)。
const configKeys = new Set(Object.keys(conversationConfigEntries));

export const requestPutConversationsIdSchema = v.pipe(
  v.strictObject({
    // v.object・v.looseObject は未知の項目を写すときに constructor・prototype・__proto__ を黙って落とすので、
    // 落とした後の値に check を置くとこの 3 つが見えない。intersect は各 schema に検査前の入力を渡すので、
    // 2 つ目に v.unknown() + v.check を入れて、入力そのものを見る。v.unknown() は JSON Schema で {} になるので、
    // 従来 (looseObject({})) と同じ { type: object, properties: {}, required: [] } を metadata で足す。
    config: v.pipe(
      v.intersect([
        conversationConfigSchema,
        v.pipe(
          v.unknown(),
          v.check(
            (c) =>
              typeof c !== "object" ||
              c === null ||
              Array.isArray(c) ||
              Reflect.ownKeys(c).every(
                (k) => typeof k === "string" && configKeys.has(k),
              ),
            "config に未知の項目がある。",
          ),
          v.metadata({ type: "object", properties: {}, required: [] }),
        ),
      ]),
      v.metadata({ unevaluatedProperties: false }),
    ),
  }),
  v.description(sd("RequestPutConversationsId")),
  v.metadata({ ref: "RequestPutConversationsId" }),
);
