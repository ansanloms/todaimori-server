import type { Conversations } from "../conversations/conversations.ts";
export declare function createApprovalsRoutes(deps: {
    conversations: Conversations;
}): import("hono/hono-base").HonoBase<import("hono/types").BlankEnv, {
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
}, "/", "/approvals/:id/answer">;
