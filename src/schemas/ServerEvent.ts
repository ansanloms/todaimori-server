import * as v from "valibot";
import { sd } from "./common.ts";
import { serverEventConversationRunningSchema } from "./ServerEventConversationRunning.ts";
import { serverEventConversationIdleSchema } from "./ServerEventConversationIdle.ts";
import { serverEventConversationUpdatedSchema } from "./ServerEventConversationUpdated.ts";
import { serverEventMessageCreatedSchema } from "./ServerEventMessageCreated.ts";
import { serverEventMessagePostedSchema } from "./ServerEventMessagePosted.ts";
import { serverEventMessageDeltaSchema } from "./ServerEventMessageDelta.ts";
import { serverEventFailureSchema } from "./ServerEventFailure.ts";
import { serverEventApprovalRequestedSchema } from "./ServerEventApprovalRequested.ts";
import { serverEventApprovalResolvedSchema } from "./ServerEventApprovalResolved.ts";
import { serverEventApprovalRejectedSchema } from "./ServerEventApprovalRejected.ts";
import { serverEventQuestionRequestedSchema } from "./ServerEventQuestionRequested.ts";
import { serverEventQuestionResolvedSchema } from "./ServerEventQuestionResolved.ts";
import { serverEventQuestionRejectedSchema } from "./ServerEventQuestionRejected.ts";
import { serverEventSchedulerTriggeredSchema } from "./ServerEventSchedulerTriggered.ts";

export const serverEventSchema = v.pipe(
  v.variant("type", [
    serverEventConversationRunningSchema,
    serverEventConversationIdleSchema,
    serverEventConversationUpdatedSchema,
    serverEventMessageDeltaSchema,
    serverEventMessageCreatedSchema,
    serverEventMessagePostedSchema,
    serverEventFailureSchema,
    serverEventApprovalRequestedSchema,
    serverEventApprovalResolvedSchema,
    serverEventApprovalRejectedSchema,
    serverEventQuestionRequestedSchema,
    serverEventQuestionResolvedSchema,
    serverEventQuestionRejectedSchema,
    serverEventSchedulerTriggeredSchema,
  ]),
  v.description(sd("ServerEvent")),
  v.metadata({ ref: "ServerEvent" }),
);

export type ServerEvent = v.InferOutput<typeof serverEventSchema>;
