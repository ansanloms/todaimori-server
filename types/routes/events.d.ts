import type { Conversations } from "../conversations/conversations.ts";
import type { EventHub } from "../events/events.ts";
export declare const MAX_PENDING_WRITES = 1000;
export interface EventStreams {
    register(close: () => Promise<void>): () => void;
    closeAll(): Promise<void>;
}
export declare function createEventStreams(): EventStreams;
export declare function createEventsRoutes(deps: {
    events: EventHub;
    conversations: Conversations;
    streams: EventStreams;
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
