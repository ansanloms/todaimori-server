export declare const ResponseGetApprovals_default: {
    items: ({
        id: string;
        conversation: {
            id: string;
            config: {
                model: string;
                effort: string;
            };
        };
        toolName: string;
        input: {
            command: string;
        };
        description: string;
        rules: string[];
        requestedAt: string;
        expiresAt: string;
    } | {
        description?: undefined;
        rules?: undefined;
        id: string;
        conversation: {
            id: string;
            config: {
                model: string;
                effort: string;
            };
        };
        toolName: string;
        input: {
            command: string;
        };
        requestedAt: string;
        expiresAt: string;
    })[];
    limit: number;
    offset: number;
    count: number;
};
