import type { Scheduler } from "./schemas/Scheduler.ts";
import type { Conversations } from "./conversations.ts";
import type { EventHub } from "./events.ts";
import type { Scheduling } from "./scheduling.ts";
import type { Collection } from "./store/collection.ts";
export declare function createApp(deps: {
    schedulers: Collection<Scheduler>;
    events: EventHub;
    scheduling: Scheduling;
    conversations: Conversations;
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
            output: {};
            outputFormat: string;
            status: import("hono/utils/http-status").StatusCode;
            input: {};
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 501;
            input: {};
        };
    };
} & {
    "/approvals/:id/answer": {
        $post: {
            output: {};
            outputFormat: string;
            status: import("hono/utils/http-status").StatusCode;
            input: {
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
            status: 501;
            input: {
                param: {
                    id: string;
                };
            };
        };
    };
}, "/"> | import("hono/types").MergeSchemaPath<{
    "/questions": {
        $get: {
            output: {};
            outputFormat: string;
            status: import("hono/utils/http-status").StatusCode;
            input: {};
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 501;
            input: {};
        };
    };
} & {
    "/questions/:id/answer": {
        $post: {
            output: {};
            outputFormat: string;
            status: import("hono/utils/http-status").StatusCode;
            input: {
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
            status: 501;
            input: {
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
                param: {
                    id: string;
                };
            } & {
                json: {
                    config: {
                        model: string;
                        effort: string;
                        systemPrompt?: string | undefined;
                    };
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
                param: {
                    id: string;
                };
            } & {
                json: {
                    config: {
                        model: string;
                        effort: string;
                        systemPrompt?: string | undefined;
                    };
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
                param: {
                    id: string;
                };
            } & {
                json: {
                    config: {
                        model: string;
                        effort: string;
                        systemPrompt?: string | undefined;
                    };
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
                param: {
                    id: string;
                };
            } & {
                json: {
                    config: {
                        model: string;
                        effort: string;
                        systemPrompt?: string | undefined;
                    };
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
                param: {
                    id: string;
                };
            } & {
                json: {
                    config: {
                        model: string;
                        effort: string;
                        systemPrompt?: string | undefined;
                    };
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
                param: {
                    id: string;
                };
            } & {
                json: {
                    text: string;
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
                param: {
                    id: string;
                };
            } & {
                json: {
                    text: string;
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
                param: {
                    id: string;
                };
            } & {
                json: {
                    text: string;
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
                param: {
                    id: string;
                };
            } & {
                json: {
                    text: string;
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
                param: {
                    id: string;
                };
            } & {
                json: {
                    text: string;
                };
            };
        };
    };
} & {
    "/conversations/:id": {
        $delete: {
            output: {};
            outputFormat: string;
            status: import("hono/utils/http-status").StatusCode;
            input: {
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
            status: 501;
            input: {
                param: {
                    id: string;
                };
            };
        };
    };
} & {
    "/conversations/:id/stop": {
        $post: {
            output: {};
            outputFormat: string;
            status: import("hono/utils/http-status").StatusCode;
            input: {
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
            status: 501;
            input: {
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
                id: string;
                input: string;
                schedule: string;
                once: boolean;
            }[];
            outputFormat: "json";
            status: 200;
            input: {};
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
            input: {};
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
                param: {
                    id: string;
                };
            } & {
                json: {
                    input: string;
                    schedule: string;
                    once?: boolean | undefined;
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
                param: {
                    id: string;
                };
            } & {
                json: {
                    input: string;
                    schedule: string;
                    once?: boolean | undefined;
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
                param: {
                    id: string;
                };
            } & {
                json: {
                    input: string;
                    schedule: string;
                    once?: boolean | undefined;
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
                param: {
                    id: string;
                };
            } & {
                json: {
                    input: string;
                    schedule: string;
                    once?: boolean | undefined;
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
                param: {
                    id: string;
                };
            } & {
                json: {
                    input: string;
                    schedule: string;
                    once?: boolean | undefined;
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
                param: {
                    id: string;
                };
            };
        };
    };
}, "/">, "/", "/">;
export type AppType = ReturnType<typeof createApp>;
