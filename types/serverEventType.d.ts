declare function probe(): {
    type: "approval.resolved";
    approval: {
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
    };
} | {
    type: "question.resolved";
    question: {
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
    };
    answers: {
        labels?: string[] | undefined;
        text?: string | undefined;
    }[];
} | {
    type: "scheduler.triggered";
    scheduler: {
        id: string;
        input: string;
        schedule: string;
        once: boolean;
    };
    trigger: "manual" | "schedule";
} | {
    type: "conversation.running";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
            permissionMode?: "acceptEdits" | "auto" | "bypassPermissions" | "default" | "dontAsk" | "plan" | undefined;
        };
    };
    correlationId?: string | undefined;
} | {
    type: "conversation.idle";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
            permissionMode?: "acceptEdits" | "auto" | "bypassPermissions" | "default" | "dontAsk" | "plan" | undefined;
        };
    };
    correlationId?: string | undefined;
} | {
    type: "conversation.updated";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
            permissionMode?: "acceptEdits" | "auto" | "bypassPermissions" | "default" | "dontAsk" | "plan" | undefined;
        };
    };
} | {
    type: "message.delta";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
            permissionMode?: "acceptEdits" | "auto" | "bypassPermissions" | "default" | "dontAsk" | "plan" | undefined;
        };
    };
    message: {
        id: string;
    };
    text: string;
    correlationId?: string | undefined;
} | {
    type: "message.created";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
            permissionMode?: "acceptEdits" | "auto" | "bypassPermissions" | "default" | "dontAsk" | "plan" | undefined;
        };
    };
    message: {
        id: string;
        text: string;
    };
    correlationId?: string | undefined;
} | {
    type: "message.posted";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
            permissionMode?: "acceptEdits" | "auto" | "bypassPermissions" | "default" | "dontAsk" | "plan" | undefined;
        };
    };
    message: {
        id: string;
        text: string;
    };
} | {
    type: "failure";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
            permissionMode?: "acceptEdits" | "auto" | "bypassPermissions" | "default" | "dontAsk" | "plan" | undefined;
        };
    };
    failure: {
        type: string;
        title: string;
        status: number;
        detail?: string | undefined;
        instance?: string | undefined;
    };
    correlationId?: string | undefined;
} | {
    type: "approval.requested";
    approval: {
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
    };
} | {
    type: "approval.rejected";
    approval: {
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
    };
    reason: "cancelled" | "declined" | "expired";
    comment?: string | undefined;
} | {
    type: "question.requested";
    question: {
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
    };
} | {
    type: "question.rejected";
    question: {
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
    };
    reason: "cancelled" | "declined" | "expired";
    comment?: string | undefined;
};
export type ServerEvent = ReturnType<typeof probe>;
export {};
