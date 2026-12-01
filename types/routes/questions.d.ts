import type { Conversations } from "../conversations/conversations.ts";
export declare function createQuestionsRoutes(deps: {
    conversations: Conversations;
}): import("hono/hono-base").HonoBase<import("hono/types").BlankEnv, {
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
                query?: {
                    limit?: string | string[] | undefined;
                    offset?: string | string[] | undefined;
                } | undefined;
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
}, "/", "/questions/:id/answer">;
