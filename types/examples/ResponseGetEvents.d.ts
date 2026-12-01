export declare const event_approvalRejected: {
    type: "approval.rejected";
    approval: {
        id: string;
        conversation: {
            id: string;
            config: {
                model: string;
                effort: string;
            };
        };
        toolName: string;
        input: {
            command: string;
        };
        requestedAt: string;
        expiresAt: string;
    };
    reason: "declined";
    comment: string;
};
export declare const event_approvalRequested: {
    type: "approval.requested";
    approval: {
        id: string;
        conversation: {
            id: string;
            config: {
                model: string;
                effort: string;
            };
        };
        toolName: string;
        input: {
            command: string;
        };
        description: string;
        rules: string[];
        requestedAt: string;
        expiresAt: string;
    };
};
export declare const event_approvalResolved: {
    type: "approval.resolved";
    approval: {
        id: string;
        conversation: {
            id: string;
            config: {
                model: string;
                effort: string;
            };
        };
        toolName: string;
        input: {
            command: string;
        };
        description: string;
        rules: string[];
        requestedAt: string;
        expiresAt: string;
    };
};
export declare const event_conversationIdle: {
    type: "conversation.idle";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
        };
    };
};
export declare const event_conversationRunning: {
    type: "conversation.running";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
        };
    };
};
export declare const event_conversationUpdated: {
    type: "conversation.updated";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
        };
    };
};
export declare const event_failure: {
    type: "failure";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
        };
    };
    failure: {
        type: string;
        title: string;
        status: number;
        detail: string;
    };
};
export declare const event_messageCreated: {
    type: "message.created";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
        };
    };
    message: {
        id: string;
        text: string;
    };
};
export declare const event_questionRejected: {
    type: "question.rejected";
    question: {
        id: string;
        conversation: {
            id: string;
            config: {
                model: string;
                effort: string;
            };
        };
        questions: ({
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: false;
        } | {
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: true;
        })[];
        requestedAt: string;
        expiresAt: string;
    };
    reason: "declined";
    comment: string;
};
export declare const event_questionRequested: {
    type: "question.requested";
    question: {
        id: string;
        conversation: {
            id: string;
            config: {
                model: string;
                effort: string;
            };
        };
        questions: ({
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: false;
        } | {
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: true;
        })[];
        requestedAt: string;
        expiresAt: string;
    };
};
export declare const event_questionResolved: {
    type: "question.resolved";
    question: {
        id: string;
        conversation: {
            id: string;
            config: {
                model: string;
                effort: string;
            };
        };
        questions: ({
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: false;
        } | {
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: true;
        })[];
        requestedAt: string;
        expiresAt: string;
    };
    answers: {
        labels: string[];
    }[];
};
export declare const event_schedulerTriggered: {
    type: "scheduler.triggered";
    scheduler: {
        id: string;
        input: string;
        schedule: string;
        once: false;
    };
    trigger: "schedule";
};
