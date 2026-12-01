export declare function paginate<T>(all: T[], { limit, offset }: {
    limit: number;
    offset: number;
}): {
    items: T[];
    limit: number;
    offset: number;
    count: number;
};
