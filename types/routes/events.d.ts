import type { Conversations } from "../conversations/conversations.ts";
import type { EventHub } from "../events/events.ts";
export declare function createEventsRoutes(deps: {
    events: EventHub;
    conversations: Conversations;
}): import("hono/hono-base").HonoBase<import("hono/types").BlankEnv, {
    "/events": {
        $get: {
            output: {};
            outputFormat: string;
            status: import("hono/utils/http-status").StatusCode;
            input: {};
        };
    };
}, "/", "/events">;
