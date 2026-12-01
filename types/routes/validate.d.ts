import type { Env, MiddlewareHandler } from "hono";
import * as v from "valibot";
import { pageSchema } from "../parameters/Page.ts";
export declare function validateId<S extends v.GenericSchema<unknown, {
    id: string;
}>>(schema: S): MiddlewareHandler<Env, string, {
    in: (undefined extends import("@standard-schema/spec").StandardSchemaV1.InferInput<S> ? true : false) extends true ? {
        param?: ([import("@standard-schema/spec").StandardSchemaV1.InferInput<S>] extends [Record<string, string>] ? import("@standard-schema/spec").StandardSchemaV1.InferInput<S> : import("hono/validator").InferInput<import("@standard-schema/spec").StandardSchemaV1.InferInput<S>, "param", import("hono/types").ParsedFormValue>) | undefined;
    } : {
        param: [import("@standard-schema/spec").StandardSchemaV1.InferInput<S>] extends [Record<string, string>] ? import("@standard-schema/spec").StandardSchemaV1.InferInput<S> : import("hono/validator").InferInput<import("@standard-schema/spec").StandardSchemaV1.InferInput<S>, "param", import("hono/types").ParsedFormValue>;
    };
    out: {
        param: import("@standard-schema/spec").StandardSchemaV1.InferOutput<S>;
    };
}>;
export declare function validateIssuedId<S extends v.GenericSchema<unknown, {
    id: string;
}>>(schema: S): MiddlewareHandler<Env, string, {
    in: (undefined extends import("@standard-schema/spec").StandardSchemaV1.InferInput<S> ? true : false) extends true ? {
        param?: ([import("@standard-schema/spec").StandardSchemaV1.InferInput<S>] extends [Record<string, string>] ? import("@standard-schema/spec").StandardSchemaV1.InferInput<S> : import("hono/validator").InferInput<import("@standard-schema/spec").StandardSchemaV1.InferInput<S>, "param", import("hono/types").ParsedFormValue>) | undefined;
    } : {
        param: [import("@standard-schema/spec").StandardSchemaV1.InferInput<S>] extends [Record<string, string>] ? import("@standard-schema/spec").StandardSchemaV1.InferInput<S> : import("hono/validator").InferInput<import("@standard-schema/spec").StandardSchemaV1.InferInput<S>, "param", import("hono/types").ParsedFormValue>;
    };
    out: {
        param: import("@standard-schema/spec").StandardSchemaV1.InferOutput<S>;
    };
}>;
export declare const validatePage: MiddlewareHandler<Env, string, {
    in: {
        query?: { [K in keyof v.InferInput<typeof pageSchema>]?: string | string[]; };
    };
    out: {
        query: v.InferOutput<typeof pageSchema>;
    };
}>;
export declare const requireJson: MiddlewareHandler<any, string, {}, Response | (Response & import("hono").TypedResponse<{
    type: string;
    title: string;
    status: number;
    detail?: string | undefined;
    instance?: string | undefined;
}, 400, "json">)>;
export declare function validateBody<S extends v.GenericSchema>(schema: S, detail: string | ((input: unknown) => string | undefined), check?: (body: v.InferOutput<S>) => string | undefined): MiddlewareHandler<Env, string, {
    in: (undefined extends import("@standard-schema/spec").StandardSchemaV1.InferInput<S> ? true : false) extends true ? {
        json?: ([import("@standard-schema/spec").StandardSchemaV1.InferInput<S>] extends [any] ? import("@standard-schema/spec").StandardSchemaV1.InferInput<S> : import("hono/validator").InferInput<import("@standard-schema/spec").StandardSchemaV1.InferInput<S>, "json", import("hono/types").ParsedFormValue>) | undefined;
    } : {
        json: [import("@standard-schema/spec").StandardSchemaV1.InferInput<S>] extends [any] ? import("@standard-schema/spec").StandardSchemaV1.InferInput<S> : import("hono/validator").InferInput<import("@standard-schema/spec").StandardSchemaV1.InferInput<S>, "json", import("hono/types").ParsedFormValue>;
    };
    out: {
        json: import("@standard-schema/spec").StandardSchemaV1.InferOutput<S>;
    };
}>;
