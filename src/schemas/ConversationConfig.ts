import * as v from "valibot";
import { sd, nonBlank, nonEmpty } from "./common.ts";
import { enumPermissionModeSchema } from "./EnumPermissionMode.ts";

export const conversationConfigEntries = {
  model: nonEmpty("モデルの名前。エイリアスでも完全な名前でもよい。"),
  effort: nonEmpty("推論の強さ。値はエンジンごとに違う。"),
  systemPrompt: v.optional(
    nonBlank(
      "追加の指示。エンジンの既定の指示の後ろに足す。server は中身を解釈しない。空白だけの文字列は受け付けない。",
    ),
  ),
  permissionMode: v.optional(enumPermissionModeSchema),
};

export const conversationConfigSchema = v.pipe(
  v.object(conversationConfigEntries),
  v.description(sd("ConversationConfig")),
  v.metadata({ ref: "ConversationConfig" }),
);

export type ConversationConfig = v.InferOutput<typeof conversationConfigSchema>;
