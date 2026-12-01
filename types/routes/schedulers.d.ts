import type { EventHub } from "../events/events.ts";
import type { Scheduling } from "../scheduling/scheduling.ts";
import type { Scheduler } from "../schemas/Scheduler.ts";
import type { Collection } from "../store/collection.ts";
export declare function createSchedulersRoutes(deps: {
    schedulers: Collection<Scheduler>;
    scheduling: Scheduling;
    events: EventHub;
}): import("hono/hono-base").HonoBase<import("hono/types").BlankEnv, {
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
                query?: {
                    limit?: string | string[] | undefined;
                    offset?: string | string[] | undefined;
                } | undefined;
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
                query?: {
                    limit?: string | string[] | undefined;
                    offset?: string | string[] | undefined;
                } | undefined;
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
                query?: {
                    limit?: string | string[] | undefined;
                    offset?: string | string[] | undefined;
                } | undefined;
            };
        };
    };
} & {
    "/schedulers/:id": {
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
}, "/", "/schedulers/:id/trigger">;
