import * as v from "valibot";
import { clientId, pd } from "../schemas/common.ts";

export const conversationIdSchema = v.pipe(
  v.object({
    id: clientId(pd("ConversationId")),
  }),
  v.metadata({ ref: "ConversationId" }),
);
