import * as v from "valibot";
import { sd, nonEmpty, timestamp } from "./common.ts";
import { conversationSchema } from "./Conversation.ts";

export const approvalSchema = v.pipe(
  v.object({
    id: nonEmpty("承認の ID。server が発行する不透明な文字列である。"),
    conversation: v.pipe(
      conversationSchema,
      v.description("承認を求めている会話。"),
    ),
    toolName: nonEmpty("ツールの名前。"),
    // 現行は type: object だけ。v.looseObject({}) は properties: {} を出し、Redocly の no-invalid-media-type-examples が
    // それを閉じた object とみなして例を落とす (試した)。v.record は propertyNames と additionalProperties: {} を出し、通る。
    input: v.pipe(
      v.record(v.string(), v.unknown()),
      v.description("ツールへの入力。中身はツールごとに違うので定めない。"),
    ),
    description: v.optional(v.pipe(v.string(), v.description("承認の説明。"))),
    rules: v.optional(
      v.pipe(
        v.array(v.pipe(v.string(), v.minLength(1))),
        v.minLength(1),
        v.description(
          "「今後は聞かない」で答えたときに覚える規則の表示用の文字列。例は `Bash(npm run *)` である。この項目が無い承認には「今後は聞かない」で答えられない。`allowAlways` で答えると、ここに挙げた規則をすべて覚える。client は中身を解釈せず、表示だけに使う。",
        ),
      ),
    ),
    requestedAt: timestamp("承認を求めた時刻。"),
    expiresAt: timestamp("承認の期限。"),
  }),
  v.description(sd("Approval")),
  v.metadata({ ref: "Approval" }),
);

export type Approval = v.InferOutput<typeof approvalSchema>;
