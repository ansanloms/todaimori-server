import * as v from "valibot";
export declare function validateId(schema: v.GenericSchema<unknown, {
    id: string;
}>): import("hono").MiddlewareHandler<import("hono").Env, string, {
    in: {
        param?: {} | undefined;
    };
    out: {
        param: {
            id: string;
        };
    };
}>;
export declare function validatePage(schema: v.GenericSchema<unknown, {
    limit: number;
    offset: number;
}>): import("hono").MiddlewareHandler<import("hono").Env, string, {
    in: {
        query?: {} | undefined;
    };
    out: {
        query: {
            limit: number;
            offset: number;
        };
    };
}>;
export declare const requireJson: import("hono").MiddlewareHandler<any, string, {}, Response | (Response & import("hono").TypedResponse<{
    type: string;
    title: string;
    status: number;
    detail?: string | undefined;
    instance?: string | undefined;
}, 400, "json">)>;
export declare function validateBody<Output>(schema: v.GenericSchema<unknown, Output>, detail: string | ((input: unknown) => string | undefined), check?: (body: Output) => string | undefined): import("hono").MiddlewareHandler<import("hono").Env, string, {
    in: {
        json?: unknown;
    };
    out: {
        json: Output;
    };
}>;
