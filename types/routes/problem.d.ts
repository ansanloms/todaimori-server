import type { Context } from "hono";
export declare const PROBLEM_JSON: {
    "Content-Type": string;
};
export declare function problem<Status extends 400 | 404 | 503>(c: Context, status: Status, detail?: string): Response & import("hono").TypedResponse<{
    type: string;
    title: string;
    status: number;
    detail?: string | undefined;
    instance?: string | undefined;
}, Status, "json">;
