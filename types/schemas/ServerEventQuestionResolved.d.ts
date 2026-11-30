import * as v from "valibot";
export declare const serverEventQuestionResolvedSchema: v.SchemaWithPipe<readonly [v.ObjectSchema<{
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
}>]>;
