import * as v from "valibot";
export declare const questionItemSchema: v.SchemaWithPipe<readonly [v.ObjectSchema<{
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
}>]>;
