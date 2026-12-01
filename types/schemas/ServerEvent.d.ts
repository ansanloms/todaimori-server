import * as v from "valibot";
export declare const serverEventSchema: v.SchemaWithPipe<readonly [v.VariantSchema<"type", [v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly type: v.SchemaWithPipe<readonly [v.LiteralSchema<"conversation.running", undefined>, v.DescriptionAction<"conversation.running", "イベントの種別。">]>;
    readonly conversation: v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
        readonly config: v.SchemaWithPipe<readonly [v.ObjectSchema<{
            model: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
            effort: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
            systemPrompt: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
        }, undefined>, v.DescriptionAction<{
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        }, string>, v.MetadataAction<{
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        }, {
            readonly ref: "ConversationConfig";
        }>]>;
    }, undefined>, v.DescriptionAction<{
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    }, string>, v.MetadataAction<{
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    }, {
        readonly ref: "Conversation";
    }>]>;
}, undefined>, v.DescriptionAction<{
    type: "conversation.running";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
}, string>, v.MetadataAction<{
    type: "conversation.running";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
}, {
    readonly ref: "ServerEventConversationRunning";
}>]>, v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly type: v.SchemaWithPipe<readonly [v.LiteralSchema<"conversation.idle", undefined>, v.DescriptionAction<"conversation.idle", "イベントの種別。">]>;
    readonly conversation: v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
        readonly config: v.SchemaWithPipe<readonly [v.ObjectSchema<{
            model: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
            effort: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
            systemPrompt: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
        }, undefined>, v.DescriptionAction<{
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        }, string>, v.MetadataAction<{
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        }, {
            readonly ref: "ConversationConfig";
        }>]>;
    }, undefined>, v.DescriptionAction<{
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    }, string>, v.MetadataAction<{
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    }, {
        readonly ref: "Conversation";
    }>]>;
}, undefined>, v.DescriptionAction<{
    type: "conversation.idle";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
}, string>, v.MetadataAction<{
    type: "conversation.idle";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
}, {
    readonly ref: "ServerEventConversationIdle";
}>]>, v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly type: v.SchemaWithPipe<readonly [v.LiteralSchema<"conversation.updated", undefined>, v.DescriptionAction<"conversation.updated", "イベントの種別。">]>;
    readonly conversation: v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
        readonly config: v.SchemaWithPipe<readonly [v.ObjectSchema<{
            model: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
            effort: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
            systemPrompt: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
        }, undefined>, v.DescriptionAction<{
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        }, string>, v.MetadataAction<{
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        }, {
            readonly ref: "ConversationConfig";
        }>]>;
    }, undefined>, v.DescriptionAction<{
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    }, string>, v.MetadataAction<{
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    }, {
        readonly ref: "Conversation";
    }>]>;
}, undefined>, v.DescriptionAction<{
    type: "conversation.updated";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
}, string>, v.MetadataAction<{
    type: "conversation.updated";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
}, {
    readonly ref: "ServerEventConversationUpdated";
}>]>, v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly type: v.SchemaWithPipe<readonly [v.LiteralSchema<"message.created", undefined>, v.DescriptionAction<"message.created", "イベントの種別。">]>;
    readonly conversation: v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
        readonly config: v.SchemaWithPipe<readonly [v.ObjectSchema<{
            model: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
            effort: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
            systemPrompt: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
        }, undefined>, v.DescriptionAction<{
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        }, string>, v.MetadataAction<{
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        }, {
            readonly ref: "ConversationConfig";
        }>]>;
    }, undefined>, v.DescriptionAction<{
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    }, string>, v.MetadataAction<{
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    }, {
        readonly ref: "Conversation";
    }>]>;
    readonly message: v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
        readonly text: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "応答の本文。まとまりの全文である。">]>;
    }, undefined>, v.DescriptionAction<{
        id: string;
        text: string;
    }, string>, v.MetadataAction<{
        id: string;
        text: string;
    }, {
        readonly ref: "Message";
    }>]>;
}, undefined>, v.DescriptionAction<{
    type: "message.created";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
    message: {
        id: string;
        text: string;
    };
}, string>, v.MetadataAction<{
    type: "message.created";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
    message: {
        id: string;
        text: string;
    };
}, {
    readonly ref: "ServerEventMessageCreated";
}>]>, v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly type: v.SchemaWithPipe<readonly [v.LiteralSchema<"failure", undefined>, v.DescriptionAction<"failure", "イベントの種別。">]>;
    readonly conversation: v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
        readonly config: v.SchemaWithPipe<readonly [v.ObjectSchema<{
            model: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
            effort: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
            systemPrompt: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
        }, undefined>, v.DescriptionAction<{
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        }, string>, v.MetadataAction<{
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        }, {
            readonly ref: "ConversationConfig";
        }>]>;
    }, undefined>, v.DescriptionAction<{
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    }, string>, v.MetadataAction<{
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    }, {
        readonly ref: "Conversation";
    }>]>;
    readonly failure: v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly type: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "常に `about:blank` である。失敗の種別を識別する値は持たない。">, v.MetadataAction<string, {
            readonly format: "uri-reference";
        }>]>;
        readonly title: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "問題の種別の短い要約。人が読むための文である。">]>;
        readonly status: v.SchemaWithPipe<readonly [v.NumberSchema<undefined>, v.IntegerAction<number, undefined>, v.MinValueAction<number, 100, undefined>, v.MaxValueAction<number, 599, undefined>, v.DescriptionAction<number, "HTTP ステータスコード。failure イベントの `failure` では 500 である。">]>;
        readonly detail: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "今回起きた問題に固有の説明。">]>, undefined>;
        readonly instance: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "今回起きた問題を識別する URI reference。">, v.MetadataAction<string, {
            readonly format: "uri-reference";
        }>]>, undefined>;
    }, undefined>, v.DescriptionAction<{
        type: string;
        title: string;
        status: number;
        detail?: string | undefined;
        instance?: string | undefined;
    }, string>, v.MetadataAction<{
        type: string;
        title: string;
        status: number;
        detail?: string | undefined;
        instance?: string | undefined;
    }, {
        readonly ref: "Failure";
    }>]>;
}, undefined>, v.DescriptionAction<{
    type: "failure";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
    failure: {
        type: string;
        title: string;
        status: number;
        detail?: string | undefined;
        instance?: string | undefined;
    };
}, string>, v.MetadataAction<{
    type: "failure";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
    failure: {
        type: string;
        title: string;
        status: number;
        detail?: string | undefined;
        instance?: string | undefined;
    };
}, {
    readonly ref: "ServerEventFailure";
}>]>, v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly type: v.SchemaWithPipe<readonly [v.LiteralSchema<"approval.requested", undefined>, v.DescriptionAction<"approval.requested", "イベントの種別。">]>;
    readonly approval: v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
        readonly conversation: v.SchemaWithPipe<readonly [v.SchemaWithPipe<readonly [v.ObjectSchema<{
            readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
            readonly config: v.SchemaWithPipe<readonly [v.ObjectSchema<{
                model: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
                effort: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
                systemPrompt: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
            }, undefined>, v.DescriptionAction<{
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            }, string>, v.MetadataAction<{
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            }, {
                readonly ref: "ConversationConfig";
            }>]>;
        }, undefined>, v.DescriptionAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, string>, v.MetadataAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, {
            readonly ref: "Conversation";
        }>]>, v.DescriptionAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, "承認を求めている会話。">]>;
        readonly toolName: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
        readonly input: v.SchemaWithPipe<readonly [v.RecordSchema<v.StringSchema<undefined>, v.UnknownSchema, undefined>, v.DescriptionAction<{
            [x: string]: unknown;
        }, "ツールへの入力。中身はツールごとに違うので定めない。">]>;
        readonly description: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "承認の説明。">]>, undefined>;
        readonly rules: v.OptionalSchema<v.SchemaWithPipe<readonly [v.ArraySchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>]>, undefined>, v.MinLengthAction<string[], 1, undefined>, v.DescriptionAction<string[], "「今後は聞かない」で答えたときに覚える規則の表示用の文字列。例は `Bash(npm run *)` である。この項目が無い承認には「今後は聞かない」で答えられない。`allowAlways` で答えると、ここに挙げた規則をすべて覚える。client は中身を解釈せず、表示だけに使う。">]>, undefined>;
        readonly requestedAt: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.IsoTimestampAction<string, undefined>, v.DescriptionAction<string, string>]>;
        readonly expiresAt: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.IsoTimestampAction<string, undefined>, v.DescriptionAction<string, string>]>;
    }, undefined>, v.DescriptionAction<{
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
    }, string>, v.MetadataAction<{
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
    }, {
        readonly ref: "Approval";
    }>]>;
}, undefined>, v.DescriptionAction<{
    type: "approval.requested";
    approval: {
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
    };
}, string>, v.MetadataAction<{
    type: "approval.requested";
    approval: {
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
    };
}, {
    readonly ref: "ServerEventApprovalRequested";
}>]>, v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly type: v.SchemaWithPipe<readonly [v.LiteralSchema<"approval.resolved", undefined>, v.DescriptionAction<"approval.resolved", "イベントの種別。">]>;
    readonly approval: v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
        readonly conversation: v.SchemaWithPipe<readonly [v.SchemaWithPipe<readonly [v.ObjectSchema<{
            readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
            readonly config: v.SchemaWithPipe<readonly [v.ObjectSchema<{
                model: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
                effort: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
                systemPrompt: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
            }, undefined>, v.DescriptionAction<{
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            }, string>, v.MetadataAction<{
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            }, {
                readonly ref: "ConversationConfig";
            }>]>;
        }, undefined>, v.DescriptionAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, string>, v.MetadataAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, {
            readonly ref: "Conversation";
        }>]>, v.DescriptionAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, "承認を求めている会話。">]>;
        readonly toolName: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
        readonly input: v.SchemaWithPipe<readonly [v.RecordSchema<v.StringSchema<undefined>, v.UnknownSchema, undefined>, v.DescriptionAction<{
            [x: string]: unknown;
        }, "ツールへの入力。中身はツールごとに違うので定めない。">]>;
        readonly description: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "承認の説明。">]>, undefined>;
        readonly rules: v.OptionalSchema<v.SchemaWithPipe<readonly [v.ArraySchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>]>, undefined>, v.MinLengthAction<string[], 1, undefined>, v.DescriptionAction<string[], "「今後は聞かない」で答えたときに覚える規則の表示用の文字列。例は `Bash(npm run *)` である。この項目が無い承認には「今後は聞かない」で答えられない。`allowAlways` で答えると、ここに挙げた規則をすべて覚える。client は中身を解釈せず、表示だけに使う。">]>, undefined>;
        readonly requestedAt: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.IsoTimestampAction<string, undefined>, v.DescriptionAction<string, string>]>;
        readonly expiresAt: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.IsoTimestampAction<string, undefined>, v.DescriptionAction<string, string>]>;
    }, undefined>, v.DescriptionAction<{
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
    }, string>, v.MetadataAction<{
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
    }, {
        readonly ref: "Approval";
    }>]>;
}, undefined>, v.DescriptionAction<{
    type: "approval.resolved";
    approval: {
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
    };
}, string>, v.MetadataAction<{
    type: "approval.resolved";
    approval: {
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
    };
}, {
    readonly ref: "ServerEventApprovalResolved";
}>]>, v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly type: v.SchemaWithPipe<readonly [v.LiteralSchema<"approval.rejected", undefined>, v.DescriptionAction<"approval.rejected", "イベントの種別。">]>;
    readonly approval: v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
        readonly conversation: v.SchemaWithPipe<readonly [v.SchemaWithPipe<readonly [v.ObjectSchema<{
            readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
            readonly config: v.SchemaWithPipe<readonly [v.ObjectSchema<{
                model: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
                effort: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
                systemPrompt: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
            }, undefined>, v.DescriptionAction<{
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            }, string>, v.MetadataAction<{
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            }, {
                readonly ref: "ConversationConfig";
            }>]>;
        }, undefined>, v.DescriptionAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, string>, v.MetadataAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, {
            readonly ref: "Conversation";
        }>]>, v.DescriptionAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, "承認を求めている会話。">]>;
        readonly toolName: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
        readonly input: v.SchemaWithPipe<readonly [v.RecordSchema<v.StringSchema<undefined>, v.UnknownSchema, undefined>, v.DescriptionAction<{
            [x: string]: unknown;
        }, "ツールへの入力。中身はツールごとに違うので定めない。">]>;
        readonly description: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "承認の説明。">]>, undefined>;
        readonly rules: v.OptionalSchema<v.SchemaWithPipe<readonly [v.ArraySchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>]>, undefined>, v.MinLengthAction<string[], 1, undefined>, v.DescriptionAction<string[], "「今後は聞かない」で答えたときに覚える規則の表示用の文字列。例は `Bash(npm run *)` である。この項目が無い承認には「今後は聞かない」で答えられない。`allowAlways` で答えると、ここに挙げた規則をすべて覚える。client は中身を解釈せず、表示だけに使う。">]>, undefined>;
        readonly requestedAt: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.IsoTimestampAction<string, undefined>, v.DescriptionAction<string, string>]>;
        readonly expiresAt: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.IsoTimestampAction<string, undefined>, v.DescriptionAction<string, string>]>;
    }, undefined>, v.DescriptionAction<{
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
    }, string>, v.MetadataAction<{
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
    }, {
        readonly ref: "Approval";
    }>]>;
    readonly reason: v.SchemaWithPipe<readonly [v.PicklistSchema<["declined", "expired", "cancelled"], undefined>, v.DescriptionAction<"cancelled" | "declined" | "expired", string>, v.MetadataAction<"cancelled" | "declined" | "expired", {
        readonly ref: "EnumApprovalRejectReason";
    }>]>;
    readonly comment: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
}, undefined>, v.DescriptionAction<{
    type: "approval.rejected";
    approval: {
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
    };
    reason: "cancelled" | "declined" | "expired";
    comment?: string | undefined;
}, string>, v.MetadataAction<{
    type: "approval.rejected";
    approval: {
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
    };
    reason: "cancelled" | "declined" | "expired";
    comment?: string | undefined;
}, {
    readonly ref: "ServerEventApprovalRejected";
}>]>, v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly type: v.SchemaWithPipe<readonly [v.LiteralSchema<"question.requested", undefined>, v.DescriptionAction<"question.requested", "イベントの種別。">]>;
    readonly question: v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
        readonly conversation: v.SchemaWithPipe<readonly [v.SchemaWithPipe<readonly [v.ObjectSchema<{
            readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
            readonly config: v.SchemaWithPipe<readonly [v.ObjectSchema<{
                model: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
                effort: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
                systemPrompt: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
            }, undefined>, v.DescriptionAction<{
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            }, string>, v.MetadataAction<{
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            }, {
                readonly ref: "ConversationConfig";
            }>]>;
        }, undefined>, v.DescriptionAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, string>, v.MetadataAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, {
            readonly ref: "Conversation";
        }>]>, v.DescriptionAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, "質問を投げている会話。">]>;
        readonly questions: v.SchemaWithPipe<readonly [v.ArraySchema<v.SchemaWithPipe<readonly [v.ObjectSchema<{
            readonly question: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
            readonly header: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 12, undefined>, v.DescriptionAction<string, "質問を表す短いラベル。">]>;
            readonly options: v.SchemaWithPipe<readonly [v.ArraySchema<v.SchemaWithPipe<readonly [v.ObjectSchema<{
                readonly label: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
                readonly description: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "選択肢の説明。">]>;
            }, undefined>, v.DescriptionAction<{
                label: string;
                description: string;
            }, string>, v.MetadataAction<{
                label: string;
                description: string;
            }, {
                readonly ref: "QuestionOption";
            }>]>, undefined>, v.MinLengthAction<{
                label: string;
                description: string;
            }[], 2, undefined>, v.MaxLengthAction<{
                label: string;
                description: string;
            }[], 4, undefined>, v.DescriptionAction<{
                label: string;
                description: string;
            }[], "選択肢。自由入力は必ず受け付けるので、「その他」の選択肢は含めない。">]>;
            readonly multiSelect: v.SchemaWithPipe<readonly [v.BooleanSchema<undefined>, v.DescriptionAction<boolean, "複数の選択肢を選べるかどうか。`false` なら選択肢を 1 つだけ選ぶか、自由入力で答える。">]>;
        }, undefined>, v.DescriptionAction<{
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: boolean;
        }, string>, v.MetadataAction<{
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: boolean;
        }, {
            readonly ref: "QuestionItem";
        }>]>, undefined>, v.MinLengthAction<{
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: boolean;
        }[], 1, undefined>, v.MaxLengthAction<{
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: boolean;
        }[], 4, undefined>, v.DescriptionAction<{
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: boolean;
        }[], "利用者に聞く個々の質問。どの質問にも自由入力の答えを必ず受け付けるので、`options` に「その他」の選択肢は含めない。自由入力の欄は client が自分で用意する。">]>;
        readonly requestedAt: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.IsoTimestampAction<string, undefined>, v.DescriptionAction<string, string>]>;
        readonly expiresAt: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.IsoTimestampAction<string, undefined>, v.DescriptionAction<string, string>]>;
    }, undefined>, v.DescriptionAction<{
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
    }, string>, v.MetadataAction<{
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
    }, {
        readonly ref: "Question";
    }>]>;
}, undefined>, v.DescriptionAction<{
    type: "question.requested";
    question: {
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
    };
}, string>, v.MetadataAction<{
    type: "question.requested";
    question: {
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
    };
}, {
    readonly ref: "ServerEventQuestionRequested";
}>]>, v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly type: v.SchemaWithPipe<readonly [v.LiteralSchema<"question.resolved", undefined>, v.DescriptionAction<"question.resolved", "イベントの種別。">]>;
    readonly question: v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
        readonly conversation: v.SchemaWithPipe<readonly [v.SchemaWithPipe<readonly [v.ObjectSchema<{
            readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
            readonly config: v.SchemaWithPipe<readonly [v.ObjectSchema<{
                model: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
                effort: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
                systemPrompt: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
            }, undefined>, v.DescriptionAction<{
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            }, string>, v.MetadataAction<{
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            }, {
                readonly ref: "ConversationConfig";
            }>]>;
        }, undefined>, v.DescriptionAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, string>, v.MetadataAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, {
            readonly ref: "Conversation";
        }>]>, v.DescriptionAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, "質問を投げている会話。">]>;
        readonly questions: v.SchemaWithPipe<readonly [v.ArraySchema<v.SchemaWithPipe<readonly [v.ObjectSchema<{
            readonly question: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
            readonly header: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 12, undefined>, v.DescriptionAction<string, "質問を表す短いラベル。">]>;
            readonly options: v.SchemaWithPipe<readonly [v.ArraySchema<v.SchemaWithPipe<readonly [v.ObjectSchema<{
                readonly label: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
                readonly description: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "選択肢の説明。">]>;
            }, undefined>, v.DescriptionAction<{
                label: string;
                description: string;
            }, string>, v.MetadataAction<{
                label: string;
                description: string;
            }, {
                readonly ref: "QuestionOption";
            }>]>, undefined>, v.MinLengthAction<{
                label: string;
                description: string;
            }[], 2, undefined>, v.MaxLengthAction<{
                label: string;
                description: string;
            }[], 4, undefined>, v.DescriptionAction<{
                label: string;
                description: string;
            }[], "選択肢。自由入力は必ず受け付けるので、「その他」の選択肢は含めない。">]>;
            readonly multiSelect: v.SchemaWithPipe<readonly [v.BooleanSchema<undefined>, v.DescriptionAction<boolean, "複数の選択肢を選べるかどうか。`false` なら選択肢を 1 つだけ選ぶか、自由入力で答える。">]>;
        }, undefined>, v.DescriptionAction<{
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: boolean;
        }, string>, v.MetadataAction<{
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: boolean;
        }, {
            readonly ref: "QuestionItem";
        }>]>, undefined>, v.MinLengthAction<{
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: boolean;
        }[], 1, undefined>, v.MaxLengthAction<{
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: boolean;
        }[], 4, undefined>, v.DescriptionAction<{
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: boolean;
        }[], "利用者に聞く個々の質問。どの質問にも自由入力の答えを必ず受け付けるので、`options` に「その他」の選択肢は含めない。自由入力の欄は client が自分で用意する。">]>;
        readonly requestedAt: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.IsoTimestampAction<string, undefined>, v.DescriptionAction<string, string>]>;
        readonly expiresAt: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.IsoTimestampAction<string, undefined>, v.DescriptionAction<string, string>]>;
    }, undefined>, v.DescriptionAction<{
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
    }, string>, v.MetadataAction<{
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
    }, {
        readonly ref: "Question";
    }>]>;
    readonly answers: v.SchemaWithPipe<readonly [v.ArraySchema<v.SchemaWithPipe<readonly [v.StrictObjectSchema<{
        readonly labels: v.OptionalSchema<v.SchemaWithPipe<readonly [v.ArraySchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>]>, undefined>, v.MinLengthAction<string[], 1, undefined>, v.CheckAction<string[], "labels に重複がある。">, v.DescriptionAction<string[], "選んだ選択肢の `label`。">, v.MetadataAction<string[], {
            readonly uniqueItems: true;
        }>]>, undefined>;
        readonly text: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
    }, undefined>, v.MinEntriesAction<{
        labels?: string[] | undefined;
        text?: string | undefined;
    }, 1, undefined>, v.DescriptionAction<{
        labels?: string[] | undefined;
        text?: string | undefined;
    }, string>, v.MetadataAction<{
        labels?: string[] | undefined;
        text?: string | undefined;
    }, {
        readonly ref: "QuestionAnswer";
    }>]>, undefined>, v.MinLengthAction<{
        labels?: string[] | undefined;
        text?: string | undefined;
    }[], 1, undefined>, v.MaxLengthAction<{
        labels?: string[] | undefined;
        text?: string | undefined;
    }[], 4, undefined>, v.DescriptionAction<{
        labels?: string[] | undefined;
        text?: string | undefined;
    }[], "確定した答え。`question` の `questions` と同じ順序・同じ個数である。">]>;
}, undefined>, v.DescriptionAction<{
    type: "question.resolved";
    question: {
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
    };
    answers: {
        labels?: string[] | undefined;
        text?: string | undefined;
    }[];
}, string>, v.MetadataAction<{
    type: "question.resolved";
    question: {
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
    };
    answers: {
        labels?: string[] | undefined;
        text?: string | undefined;
    }[];
}, {
    readonly ref: "ServerEventQuestionResolved";
}>]>, v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly type: v.SchemaWithPipe<readonly [v.LiteralSchema<"question.rejected", undefined>, v.DescriptionAction<"question.rejected", "イベントの種別。">]>;
    readonly question: v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
        readonly conversation: v.SchemaWithPipe<readonly [v.SchemaWithPipe<readonly [v.ObjectSchema<{
            readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
            readonly config: v.SchemaWithPipe<readonly [v.ObjectSchema<{
                model: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
                effort: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
                systemPrompt: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
            }, undefined>, v.DescriptionAction<{
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            }, string>, v.MetadataAction<{
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            }, {
                readonly ref: "ConversationConfig";
            }>]>;
        }, undefined>, v.DescriptionAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, string>, v.MetadataAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, {
            readonly ref: "Conversation";
        }>]>, v.DescriptionAction<{
            id: string;
            config: {
                model: string;
                effort: string;
                systemPrompt?: string | undefined;
            };
        }, "質問を投げている会話。">]>;
        readonly questions: v.SchemaWithPipe<readonly [v.ArraySchema<v.SchemaWithPipe<readonly [v.ObjectSchema<{
            readonly question: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
            readonly header: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 12, undefined>, v.DescriptionAction<string, "質問を表す短いラベル。">]>;
            readonly options: v.SchemaWithPipe<readonly [v.ArraySchema<v.SchemaWithPipe<readonly [v.ObjectSchema<{
                readonly label: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
                readonly description: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.DescriptionAction<string, "選択肢の説明。">]>;
            }, undefined>, v.DescriptionAction<{
                label: string;
                description: string;
            }, string>, v.MetadataAction<{
                label: string;
                description: string;
            }, {
                readonly ref: "QuestionOption";
            }>]>, undefined>, v.MinLengthAction<{
                label: string;
                description: string;
            }[], 2, undefined>, v.MaxLengthAction<{
                label: string;
                description: string;
            }[], 4, undefined>, v.DescriptionAction<{
                label: string;
                description: string;
            }[], "選択肢。自由入力は必ず受け付けるので、「その他」の選択肢は含めない。">]>;
            readonly multiSelect: v.SchemaWithPipe<readonly [v.BooleanSchema<undefined>, v.DescriptionAction<boolean, "複数の選択肢を選べるかどうか。`false` なら選択肢を 1 つだけ選ぶか、自由入力で答える。">]>;
        }, undefined>, v.DescriptionAction<{
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: boolean;
        }, string>, v.MetadataAction<{
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: boolean;
        }, {
            readonly ref: "QuestionItem";
        }>]>, undefined>, v.MinLengthAction<{
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: boolean;
        }[], 1, undefined>, v.MaxLengthAction<{
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: boolean;
        }[], 4, undefined>, v.DescriptionAction<{
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: boolean;
        }[], "利用者に聞く個々の質問。どの質問にも自由入力の答えを必ず受け付けるので、`options` に「その他」の選択肢は含めない。自由入力の欄は client が自分で用意する。">]>;
        readonly requestedAt: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.IsoTimestampAction<string, undefined>, v.DescriptionAction<string, string>]>;
        readonly expiresAt: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.IsoTimestampAction<string, undefined>, v.DescriptionAction<string, string>]>;
    }, undefined>, v.DescriptionAction<{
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
    }, string>, v.MetadataAction<{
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
    }, {
        readonly ref: "Question";
    }>]>;
    readonly reason: v.SchemaWithPipe<readonly [v.PicklistSchema<["declined", "expired", "cancelled"], undefined>, v.DescriptionAction<"cancelled" | "declined" | "expired", string>, v.MetadataAction<"cancelled" | "declined" | "expired", {
        readonly ref: "EnumQuestionRejectReason";
    }>]>;
    readonly comment: v.OptionalSchema<v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>, undefined>;
}, undefined>, v.DescriptionAction<{
    type: "question.rejected";
    question: {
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
    };
    reason: "cancelled" | "declined" | "expired";
    comment?: string | undefined;
}, string>, v.MetadataAction<{
    type: "question.rejected";
    question: {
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
    };
    reason: "cancelled" | "declined" | "expired";
    comment?: string | undefined;
}, {
    readonly ref: "ServerEventQuestionRejected";
}>]>, v.SchemaWithPipe<readonly [v.ObjectSchema<{
    readonly type: v.SchemaWithPipe<readonly [v.LiteralSchema<"scheduler.triggered", undefined>, v.DescriptionAction<"scheduler.triggered", "イベントの種別。">]>;
    readonly scheduler: v.SchemaWithPipe<readonly [v.ObjectSchema<{
        readonly id: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.MaxLengthAction<string, 128, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
        readonly input: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.RegexAction<string, undefined>, v.DescriptionAction<string, string>]>;
        readonly schedule: v.SchemaWithPipe<readonly [v.StringSchema<undefined>, v.MinLengthAction<string, 1, undefined>, v.DescriptionAction<string, string>]>;
        readonly once: v.SchemaWithPipe<readonly [v.BooleanSchema<undefined>, v.DescriptionAction<boolean, "true なら、時刻が来た時点で定義を消す。受け取る client が居なくても消える。手で発火しても消えない。">]>;
    }, undefined>, v.DescriptionAction<{
        id: string;
        input: string;
        schedule: string;
        once: boolean;
    }, string>, v.MetadataAction<{
        id: string;
        input: string;
        schedule: string;
        once: boolean;
    }, {
        readonly ref: "Scheduler";
    }>]>;
    readonly trigger: v.SchemaWithPipe<readonly [v.PicklistSchema<["schedule", "manual"], undefined>, v.DescriptionAction<"manual" | "schedule", string>, v.MetadataAction<"manual" | "schedule", {
        readonly ref: "EnumSchedulerTrigger";
    }>]>;
}, undefined>, v.DescriptionAction<{
    type: "scheduler.triggered";
    scheduler: {
        id: string;
        input: string;
        schedule: string;
        once: boolean;
    };
    trigger: "manual" | "schedule";
}, string>, v.MetadataAction<{
    type: "scheduler.triggered";
    scheduler: {
        id: string;
        input: string;
        schedule: string;
        once: boolean;
    };
    trigger: "manual" | "schedule";
}, {
    readonly ref: "ServerEventSchedulerTriggered";
}>]>], undefined>, v.DescriptionAction<{
    type: "conversation.updated";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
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
    type: "conversation.running";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
} | {
    type: "conversation.idle";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
} | {
    type: "message.created";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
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
        };
    };
    failure: {
        type: string;
        title: string;
        status: number;
        detail?: string | undefined;
        instance?: string | undefined;
    };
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
    type: "approval.resolved";
    approval: {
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
    };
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
    type: "question.resolved";
    question: {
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
    };
    answers: {
        labels?: string[] | undefined;
        text?: string | undefined;
    }[];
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
} | {
    type: "scheduler.triggered";
    scheduler: {
        id: string;
        input: string;
        schedule: string;
        once: boolean;
    };
    trigger: "manual" | "schedule";
}, string>, v.MetadataAction<{
    type: "conversation.updated";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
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
    type: "conversation.running";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
} | {
    type: "conversation.idle";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
        };
    };
} | {
    type: "message.created";
    conversation: {
        id: string;
        config: {
            model: string;
            effort: string;
            systemPrompt?: string | undefined;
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
        };
    };
    failure: {
        type: string;
        title: string;
        status: number;
        detail?: string | undefined;
        instance?: string | undefined;
    };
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
    type: "approval.resolved";
    approval: {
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
    };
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
    type: "question.resolved";
    question: {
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
    };
    answers: {
        labels?: string[] | undefined;
        text?: string | undefined;
    }[];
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
} | {
    type: "scheduler.triggered";
    scheduler: {
        id: string;
        input: string;
        schedule: string;
        once: boolean;
    };
    trigger: "manual" | "schedule";
}, {
    readonly ref: "ServerEvent";
}>]>;
export type ServerEvent = v.InferOutput<typeof serverEventSchema>;
