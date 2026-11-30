import type { Hono } from "hono";
import type { OpenAPIV3_1 } from "openapi-types";
export declare function generateDefinition(app: Hono): Promise<{
    components: NonNullable<Omit<OpenAPIV3_1.ComponentsObject, "callbacks" | "pathItems"> & {
        callbacks?: Record<string, {
            [x: string]: OpenAPIV3_1.ReferenceObject | import("hono-openapi").OpenAPIPathItem;
        } | OpenAPIV3_1.ReferenceObject>;
        pathItems?: Record<string, import("hono-openapi").OpenAPIPathItem | OpenAPIV3_1.ReferenceObject>;
    }>;
    webhooks: Record<string, OpenAPIV3_1.ReferenceObject | import("hono-openapi").OpenAPIPathItem>;
    tags: import("openapi-types").OpenAPIV3.TagObject[];
    info: {
        title: string;
        description: string;
        termsOfService?: string;
        contact?: import("openapi-types").OpenAPIV3.ContactObject;
        version: string;
        summary?: string;
        license?: OpenAPIV3_1.LicenseObject;
    };
    paths: {
        [x: string]: import("hono-openapi").OpenAPIPathItem;
    };
    openapi: string;
    servers?: OpenAPIV3_1.ServerObject[];
    security?: import("openapi-types").OpenAPIV3.SecurityRequirementObject[];
    externalDocs?: import("openapi-types").OpenAPIV3.ExternalDocumentationObject;
    jsonSchemaDialect?: string;
}>;
