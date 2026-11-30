import * as v from "valibot";
export declare const DETAIL_INVALID_ID = "id \u306F\u82F1\u6570\u5B57\u3067\u59CB\u307E\u308A\u3001\u82F1\u6570\u5B57\u3068 . _ : - \u3060\u3051\u3092\u542B\u3080 128 \u6587\u5B57\u4EE5\u5185\u306E\u6587\u5B57\u5217\u3067\u6307\u5B9A\u3059\u308B\u3002";
export declare function validateId<Schema extends v.GenericSchema>(schema: Schema): import("hono").MiddlewareHandler<import("hono").Env, string, {
    in: (undefined extends import("@standard-schema/spec").StandardSchemaV1.InferInput<Schema> ? true : false) extends true ? {
        param?: ([import("@standard-schema/spec").StandardSchemaV1.InferInput<Schema>] extends [Record<string, string>] ? import("@standard-schema/spec").StandardSchemaV1.InferInput<Schema> : import("hono/validator").InferInput<import("@standard-schema/spec").StandardSchemaV1.InferInput<Schema>, "param", import("hono/types").ParsedFormValue>) | undefined;
    } : {
        param: [import("@standard-schema/spec").StandardSchemaV1.InferInput<Schema>] extends [Record<string, string>] ? import("@standard-schema/spec").StandardSchemaV1.InferInput<Schema> : import("hono/validator").InferInput<import("@standard-schema/spec").StandardSchemaV1.InferInput<Schema>, "param", import("hono/types").ParsedFormValue>;
    };
    out: {
        param: import("@standard-schema/spec").StandardSchemaV1.InferOutput<Schema>;
    };
}>;
export declare const requireJson: import("hono").MiddlewareHandler<any, string, {}, Response | (Response & import("hono").TypedResponse<{
    type: string;
    title: string;
    status: number;
    detail?: string | undefined;
    instance?: string | undefined;
}, 400, "json">)>;
export declare function validateBody<Schema extends v.GenericSchema>(schema: Schema, detail: string, check?: (body: v.InferOutput<Schema>) => string | undefined): import("hono").MiddlewareHandler<import("hono").Env, string, {
    in: (undefined extends import("@standard-schema/spec").StandardSchemaV1.InferInput<Schema> ? true : false) extends true ? {
        json?: ([import("@standard-schema/spec").StandardSchemaV1.InferInput<Schema>] extends [any] ? import("@standard-schema/spec").StandardSchemaV1.InferInput<Schema> : import("hono/validator").InferInput<import("@standard-schema/spec").StandardSchemaV1.InferInput<Schema>, "json", import("hono/types").ParsedFormValue>) | undefined;
    } : {
        json: [import("@standard-schema/spec").StandardSchemaV1.InferInput<Schema>] extends [any] ? import("@standard-schema/spec").StandardSchemaV1.InferInput<Schema> : import("hono/validator").InferInput<import("@standard-schema/spec").StandardSchemaV1.InferInput<Schema>, "json", import("hono/types").ParsedFormValue>;
    };
    out: {
        json: import("@standard-schema/spec").StandardSchemaV1.InferOutput<Schema>;
    };
}>;
