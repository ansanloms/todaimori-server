import type { Conversations } from "../conversations/conversations.ts";
export declare function createConversationsRoutes(deps: {
    conversations: Conversations;
}): import("hono/hono-base").HonoBase<import("hono/types").BlankEnv, {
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
    "/conversations/:id/stop": {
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
}, "/", "/conversations/:id/stop">;
