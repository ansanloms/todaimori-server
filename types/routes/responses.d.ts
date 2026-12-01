import { resolver } from "hono-openapi";
import type { OpenAPIV3_1 } from "openapi-types";
import type * as v from "valibot";
import type { Declared } from "../response.ts";
import type { ServerEvent } from "../schemas/ServerEvent.ts";
import { responseFailureSchema } from "../schemas/ResponseFailure.ts";
type Examples = Record<string, OpenAPIV3_1.ExampleObject>;
export declare const ex: (value: unknown) => OpenAPIV3_1.ExampleObject;
type Schema = Parameters<typeof resolver>[0];
export declare const json: <S extends Schema & v.GenericSchema>(description: string, schema: S, examples: Examples) => Declared<v.InferOutput<S>> & {
    description: string;
    content: {
        "application/json": {
            schema: ReturnType<typeof resolver>;
            examples: Examples;
        };
    };
};
export declare const problem: (description: string, examples: Examples) => Declared<v.InferOutput<typeof responseFailureSchema>> & {
    description: string;
    content: {
        "application/problem+json": {
            schema: ReturnType<typeof resolver>;
            examples: Examples;
        };
    };
};
export declare const empty: (description: string) => Declared<unknown> & {
    description: string;
};
export declare const body: (schema: Schema, examples: Examples) => {
    required: boolean;
    content: {
        "application/json": {
            schema: {
                vendor: string;
                validate: (value: unknown) => import("@standard-schema/spec").StandardSchemaV1.Result<unknown> | Promise<import("@standard-schema/spec").StandardSchemaV1.Result<unknown>>;
                toJSONSchema: (customOptions?: Record<string, unknown>) => import("json-schema").JSONSchema7 | Promise<import("json-schema").JSONSchema7>;
                toOpenAPISchema: (customOptions?: Record<string, unknown>, direction?: import("hono-openapi").SchemaDirection) => Promise<{
                    schema: import("@standard-community/standard-openapi").SchemaOrReference;
                    components: OpenAPIV3_1.ComponentsObject | undefined;
                }>;
            };
            examples: Examples;
        };
    };
};
export declare const sseResponse: (description: string, events: Record<string, ServerEvent>) => OpenAPIV3_1.ResponseObject;
export declare const r500: Declared<{
    type: string;
    title: string;
    status: number;
    detail?: string | undefined;
    instance?: string | undefined;
}> & {
    description: string;
    content: {
        "application/problem+json": {
            schema: ReturnType<typeof resolver>;
            examples: Examples;
        };
    };
};
export declare const invalidId: import("openapi-types").OpenAPIV3.ExampleObject;
export declare const invalidJson: import("openapi-types").OpenAPIV3.ExampleObject;
export declare const invalidQuery: import("openapi-types").OpenAPIV3.ExampleObject;
export declare const operationDescription: (operationId: string) => string;
export {};
