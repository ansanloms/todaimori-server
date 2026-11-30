import type { TypedResponse } from "hono";
import type { ContentlessStatusCode, StatusCode } from "hono/utils/http-status";
export type OperationResponse<Responses extends Record<string, unknown>> = {
    [Status in keyof Responses & string]: Status extends `${infer Code extends StatusCode}` ? Code extends ContentlessStatusCode ? TypedResponse<null, Code, "body"> : unknown extends Responses[Status] ? TypedResponse<null, Code, "body"> : TypedResponse<Responses[Status], Code, "json"> : never;
}[keyof Responses & string];
declare const bodyType: unique symbol;
export type Declared<Body> = {
    readonly [bodyType]?: Body;
};
export type ResponsesOf<R> = OperationResponse<{
    [K in keyof R & (string | number) as `${K}`]: R[K] extends Declared<infer Body> ? Body : unknown;
}>;
export {};
