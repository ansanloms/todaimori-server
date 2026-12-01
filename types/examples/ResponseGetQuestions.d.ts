export declare const ResponseGetQuestions_default: {
    items: {
        id: string;
        conversation: {
            id: string;
            config: {
                model: string;
                effort: string;
            };
        };
        questions: ({
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: false;
        } | {
            question: string;
            header: string;
            options: {
                label: string;
                description: string;
            }[];
            multiSelect: true;
        })[];
        requestedAt: string;
        expiresAt: string;
    }[];
    limit: number;
    offset: number;
    count: number;
};
