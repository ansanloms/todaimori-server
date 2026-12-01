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
                query?: {
                    limit?: string | string[] | undefined;
                    offset?: string | string[] | undefined;
                } | undefined;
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
                param: {
                    id: string;
                };
            } & {
                json: {
                    answer: "allow" | "allowAlways" | "deny";
                } & ({
                    answer: "allow";
                } | {
                    answer: "allowAlways";
                } | {
                    answer: "deny";
                    comment?: string | undefined;
                });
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
                    answer: "allow" | "allowAlways" | "deny";
                } & ({
                    answer: "allow";
                } | {
                    answer: "allowAlways";
                } | {
                    answer: "deny";
                    comment?: string | undefined;
                });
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
                    answer: "allow" | "allowAlways" | "deny";
                } & ({
                    answer: "allow";
                } | {
                    answer: "allowAlways";
                } | {
                    answer: "deny";
                    comment?: string | undefined;
                });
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
                    answer: "allow" | "allowAlways" | "deny";
                } & ({
                    answer: "allow";
                } | {
                    answer: "allowAlways";
                } | {
                    answer: "deny";
                    comment?: string | undefined;
                });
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
                    answer: "allow" | "allowAlways" | "deny";
                } & ({
                    answer: "allow";
                } | {
                    answer: "allowAlways";
                } | {
                    answer: "deny";
                    comment?: string | undefined;
                });
            };
        };
    };
}, "/", "/approvals/:id/answer">;
