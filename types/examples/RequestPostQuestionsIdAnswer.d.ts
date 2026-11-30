export declare const RequestPostQuestionsIdAnswer_decline: {
    answer: "decline";
};
export declare const RequestPostQuestionsIdAnswer_declineWithComment: {
    answer: "decline";
    comment: string;
};
export declare const RequestPostQuestionsIdAnswer_reply: {
    answer: "reply";
    answers: {
        labels: string[];
    }[];
};
export declare const RequestPostQuestionsIdAnswer_replyMultiSelect: {
    answer: "reply";
    answers: {
        labels: string[];
    }[];
};
export declare const RequestPostQuestionsIdAnswer_replyText: {
    answer: "reply";
    answers: ({
        text: string;
        labels?: undefined;
    } | {
        labels: string[];
        text: string;
    })[];
};
