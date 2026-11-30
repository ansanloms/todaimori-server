import * as v from "valibot";
import { ID_PATTERN, pd } from "../schemas/common.ts";

export const conversationIdSchema = v.pipe(
  v.object({
    id: v.pipe(
      v.string(),
      v.minLength(1),
      v.maxLength(128),
      v.regex(ID_PATTERN),
      v.description(pd("ConversationId")),
    ),
  }),
  v.metadata({ ref: "ConversationId" }),
);
