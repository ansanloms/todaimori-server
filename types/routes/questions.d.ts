export declare function createQuestionsRoutes(): import("hono/hono-base").HonoBase<import("hono/types").BlankEnv, {
    "/questions": {
        $get: {
            output: {};
            outputFormat: string;
            status: import("hono/utils/http-status").StatusCode;
            input: {};
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 501;
            input: {};
        };
    };
} & {
    "/questions/:id/answer": {
        $post: {
            output: {};
            outputFormat: string;
            status: import("hono/utils/http-status").StatusCode;
            input: {
                param: {
                    id: string;
                };
            };
        } | {
            output: {
                type: string;
                title: string;
                status: number;
                detail?: string | undefined;
                instance?: string | undefined;
            };
            outputFormat: "json";
            status: 501;
            input: {
                param: {
                    id: string;
                };
            };
        };
    };
}, "/", "/questions/:id/answer">;
