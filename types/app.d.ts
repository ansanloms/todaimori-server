import type { Scheduler } from "./schemas/Scheduler.ts";
import type { Conversations } from "./conversations/conversations.ts";
import type { EventHub } from "./events/events.ts";
import type { EventStreams } from "./routes/events.ts";
import type { Scheduling } from "./scheduling/scheduling.ts";
import type { Collection } from "./store/collection.ts";
export declare function createApp(deps: {
    schedulers: Collection<Scheduler>;
    events: EventHub;
    scheduling: Scheduling;
    conversations: Conversations;
    streams: EventStreams;
}): import("hono/hono-base").HonoBase<import("hono/types").BlankEnv, import("hono/types").BlankSchema | import("hono/types").MergeSchemaPath<{
    "/events": {
        $get: {
            output: {};
            outputFormat: string;
            status: import("hono/utils/http-status").StatusCode;
            input: {};
        };
    };
}, "/"> | import("hono/types").MergeSchemaPath<{
    "/approvals": {
        $get: {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 400;
            input: {
                query?: {} | undefined;
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 500;
            input: {
                query?: {} | undefined;
            };
        } | {
            output: {
                items: {
                    id: string;
                    conversation: {
                        id: string;
                        config: {
                            model: string;
                            effort: string;
                            systemPrompt?: string | undefined;
                        };
                    };
                    toolName: string;
                    input: {
                        [x: string]: unknown;
                    };
                    description?: string | undefined;
                    rules?: string[] | undefined;
                    requestedAt: string;
                    expiresAt: string;
                }[];
                limit: number;
                offset: number;
                count: number;
            };
            outputFormat: "json";
            status: 200;
            input: {
                query?: {} | undefined;
            };
        };
    };
} & {
    "/approvals/:id/answer": {
        $post: {
            output: null;
            outputFormat: "body";
            status: 204;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 400;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 400;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 404;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 500;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        };
    };
}, "/"> | import("hono/types").MergeSchemaPath<{
    "/questions": {
        $get: {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 400;
            input: {
                query?: {} | undefined;
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 500;
            input: {
                query?: {} | undefined;
            };
        } | {
            output: {
                items: {
                    id: string;
                    conversation: {
                        id: string;
                        config: {
                            model: string;
                            effort: string;
                            systemPrompt?: string | undefined;
                        };
                    };
                    questions: {
                        question: string;
                        header: string;
                        options: {
                            label: string;
                            description: string;
                        }[];
                        multiSelect: boolean;
                    }[];
                    requestedAt: string;
                    expiresAt: string;
                }[];
                limit: number;
                offset: number;
                count: number;
            };
            outputFormat: "json";
            status: 200;
            input: {
                query?: {} | undefined;
            };
        };
    };
} & {
    "/questions/:id/answer": {
        $post: {
            output: null;
            outputFormat: "body";
            status: 204;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 400;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 400;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 404;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 500;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        };
    };
}, "/"> | import("hono/types").MergeSchemaPath<{
    "/conversations/:id": {
        $put: {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 400;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                id: string;
                config: {
                    model: string;
                    effort: string;
                    systemPrompt?: string | undefined;
                };
            };
            outputFormat: "json";
            status: 200;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                id: string;
                config: {
                    model: string;
                    effort: string;
                    systemPrompt?: string | undefined;
                };
            };
            outputFormat: "json";
            status: 201;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 400;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 500;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        };
    };
} & {
    "/conversations/:id/inputs": {
        $post: {
            output: null;
            outputFormat: "body";
            status: 202;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 400;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 400;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 404;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 500;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 503;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        };
    };
} & {
    "/conversations/:id": {
        $delete: {
            output: null;
            outputFormat: "body";
            status: 204;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 400;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 404;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 500;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        };
    };
} & {
    "/conversations/:id/stop": {
        $post: {
            output: null;
            outputFormat: "body";
            status: 204;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 400;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 404;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 500;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        };
    };
}, "/"> | import("hono/types").MergeSchemaPath<{
    "/schedulers": {
        $get: {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 400;
            input: {
                query?: {} | undefined;
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 500;
            input: {
                query?: {} | undefined;
            };
        } | {
            output: {
                items: {
                    id: string;
                    input: string;
                    schedule: string;
                    once: boolean;
                }[];
                limit: number;
                offset: number;
                count: number;
            };
            outputFormat: "json";
            status: 200;
            input: {
                query?: {} | undefined;
            };
        };
    };
} & {
    "/schedulers/:id": {
        $get: {
            output: {
                id: string;
                input: string;
                schedule: string;
                once: boolean;
            };
            outputFormat: "json";
            status: 200;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 400;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 404;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 500;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        };
    };
} & {
    "/schedulers/:id": {
        $put: {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 400;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                id: string;
                input: string;
                schedule: string;
                once: boolean;
            };
            outputFormat: "json";
            status: 200;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                id: string;
                input: string;
                schedule: string;
                once: boolean;
            };
            outputFormat: "json";
            status: 201;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 400;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 500;
            input: {
                param?: {} | undefined;
            } & {
                json?: unknown;
            } & {
                param: {
                    id: string;
                };
            };
        };
    };
} & {
    "/schedulers/:id": {
        $delete: {
            output: null;
            outputFormat: "body";
            status: 204;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 400;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 404;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 500;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        };
    };
} & {
    "/schedulers/:id/trigger": {
        $post: {
            output: null;
            outputFormat: "body";
            status: 204;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 400;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 404;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 500;
            input: {
                param?: {} | undefined;
            } & {
                param: {
                    id: string;
                };
            };
        };
    };
}, "/">, "/", "/">;
export type AppType = ReturnType<typeof createApp>;
