import type { Env, MiddlewareHandler } from "hono";
import type { ParsedFormValue } from "hono/types";
import type { InferInput } from "hono/validator";
import * as v from "valibot";
export declare function validateId<S extends v.GenericSchema<unknown, {
    id: string;
}>>(schema: S): MiddlewareHandler<Env, string, {
    in: (undefined extends import("@standard-schema/spec").StandardSchemaV1.InferInput<S> ? true : false) extends true ? {
        param?: ([import("@standard-schema/spec").StandardSchemaV1.InferInput<S>] extends [Record<string, string>] ? import("@standard-schema/spec").StandardSchemaV1.InferInput<S> : InferInput<import("@standard-schema/spec").StandardSchemaV1.InferInput<S>, "param", ParsedFormValue>) | undefined;
    } : {
        param: [import("@standard-schema/spec").StandardSchemaV1.InferInput<S>] extends [Record<string, string>] ? import("@standard-schema/spec").StandardSchemaV1.InferInput<S> : InferInput<import("@standard-schema/spec").StandardSchemaV1.InferInput<S>, "param", ParsedFormValue>;
    };
    out: {
        param: import("@standard-schema/spec").StandardSchemaV1.InferOutput<S>;
    };
}>;
export declare function validatePage<S extends v.GenericSchema<unknown, {
    limit: number;
    offset: number;
}>>(schema: S): MiddlewareHandler<Env, string, {
    in: {
        query?: InferInput<v.InferInput<S>, "query", ParsedFormValue>;
    };
    out: {
        query: v.InferOutput<S>;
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
        json?: ([import("@standard-schema/spec").StandardSchemaV1.InferInput<S>] extends [any] ? import("@standard-schema/spec").StandardSchemaV1.InferInput<S> : InferInput<import("@standard-schema/spec").StandardSchemaV1.InferInput<S>, "json", ParsedFormValue>) | undefined;
    } : {
        json: [import("@standard-schema/spec").StandardSchemaV1.InferInput<S>] extends [any] ? import("@standard-schema/spec").StandardSchemaV1.InferInput<S> : InferInput<import("@standard-schema/spec").StandardSchemaV1.InferInput<S>, "json", ParsedFormValue>;
    };
    out: {
        json: import("@standard-schema/spec").StandardSchemaV1.InferOutput<S>;
    };
}>;
