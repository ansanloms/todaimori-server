declare function probe(): import("hono/hono-base").HonoBase<import("hono/types").BlankEnv, import("hono/types").BlankSchema | import("hono/types").MergeSchemaPath<{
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
                query?: { [K in "limit" | "offset"]?: string | string[]; };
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
                query?: { [K in "limit" | "offset"]?: string | string[]; };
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
                            permissionMode?: "acceptEdits" | "auto" | "bypassPermissions" | "default" | "dontAsk" | "plan" | undefined;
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
                query?: { [K in "limit" | "offset"]?: string | string[]; };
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
                query?: { [K in "limit" | "offset"]?: string | string[]; };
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
                query?: { [K in "limit" | "offset"]?: string | string[]; };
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
                            permissionMode?: "acceptEdits" | "auto" | "bypassPermissions" | "default" | "dontAsk" | "plan" | undefined;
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
                query?: { [K in "limit" | "offset"]?: string | string[]; };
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
                param: {
                    id: string;
                };
            } & {
                json: {
                    answer: "decline" | "reply";
                } & ({
                    answer: "reply";
                    answers: {
                        labels?: string[] | undefined;
                        text?: string | undefined;
                    }[];
                } | {
                    answer: "decline";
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
                    answer: "decline" | "reply";
                } & ({
                    answer: "reply";
                    answers: {
                        labels?: string[] | undefined;
                        text?: string | undefined;
                    }[];
                } | {
                    answer: "decline";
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
                    answer: "decline" | "reply";
                } & ({
                    answer: "reply";
                    answers: {
                        labels?: string[] | undefined;
                        text?: string | undefined;
                    }[];
                } | {
                    answer: "decline";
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
                    answer: "decline" | "reply";
                } & ({
                    answer: "reply";
                    answers: {
                        labels?: string[] | undefined;
                        text?: string | undefined;
                    }[];
                } | {
                    answer: "decline";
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
                    answer: "decline" | "reply";
                } & ({
                    answer: "reply";
                    answers: {
                        labels?: string[] | undefined;
                        text?: string | undefined;
                    }[];
                } | {
                    answer: "decline";
                    comment?: string | undefined;
                });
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
                query?: { [K in "limit" | "offset"]?: string | string[]; };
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
                query?: { [K in "limit" | "offset"]?: string | string[]; };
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
                query?: { [K in "limit" | "offset"]?: string | string[]; };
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
                        permissionMode?: "acceptEdits" | "auto" | "bypassPermissions" | "default" | "dontAsk" | "plan" | undefined;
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
                    permissionMode?: "acceptEdits" | "auto" | "bypassPermissions" | "default" | "dontAsk" | "plan" | undefined;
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
                        permissionMode?: "acceptEdits" | "auto" | "bypassPermissions" | "default" | "dontAsk" | "plan" | undefined;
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
                    permissionMode?: "acceptEdits" | "auto" | "bypassPermissions" | "default" | "dontAsk" | "plan" | undefined;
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
                        permissionMode?: "acceptEdits" | "auto" | "bypassPermissions" | "default" | "dontAsk" | "plan" | undefined;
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
                        permissionMode?: "acceptEdits" | "auto" | "bypassPermissions" | "default" | "dontAsk" | "plan" | undefined;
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
                        permissionMode?: "acceptEdits" | "auto" | "bypassPermissions" | "default" | "dontAsk" | "plan" | undefined;
                    };
                };
            };
        };
    };
} & {
    "/conversations/:id": {
        $get: {
            output: {
                id: string;
                config: {
                    model: string;
                    effort: string;
                    systemPrompt?: string | undefined;
                    permissionMode?: "acceptEdits" | "auto" | "bypassPermissions" | "default" | "dontAsk" | "plan" | undefined;
                };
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
                    files?: {
                        mediaType: string;
                        data: string;
                    }[] | undefined;
                    correlationId?: string | undefined;
                    synthetic?: boolean | undefined;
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
                    files?: {
                        mediaType: string;
                        data: string;
                    }[] | undefined;
                    correlationId?: string | undefined;
                    synthetic?: boolean | undefined;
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
                    files?: {
                        mediaType: string;
                        data: string;
                    }[] | undefined;
                    correlationId?: string | undefined;
                    synthetic?: boolean | undefined;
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
                    files?: {
                        mediaType: string;
                        data: string;
                    }[] | undefined;
                    correlationId?: string | undefined;
                    synthetic?: boolean | undefined;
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
            status: 413;
            input: {
                param: {
                    id: string;
                };
            } & {
                json: {
                    text: string;
                    files?: {
                        mediaType: string;
                        data: string;
                    }[] | undefined;
                    correlationId?: string | undefined;
                    synthetic?: boolean | undefined;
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
                    files?: {
                        mediaType: string;
                        data: string;
                    }[] | undefined;
                    correlationId?: string | undefined;
                    synthetic?: boolean | undefined;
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
                    files?: {
                        mediaType: string;
                        data: string;
                    }[] | undefined;
                    correlationId?: string | undefined;
                    synthetic?: boolean | undefined;
                };
            };
        };
    };
} & {
    "/conversations/:id/messages": {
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
}, "/">, "/", "/">;
export type AppType = ReturnType<typeof probe>;
export {};
