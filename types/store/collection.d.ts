import type { DatabaseSync } from "node:sqlite";
import * as v from "valibot";
export interface Collection<T> {
    get(id: string): Promise<T | undefined>;
    list(): Promise<T[]>;
    put(id: string, value: T): Promise<{
        created: boolean;
    }>;
    delete(id: string): Promise<boolean>;
}
type TableName = "schedulers" | "conversations";
export declare function createCollection<T>(db: DatabaseSync, table: TableName, schema: v.GenericSchema<unknown, T>): Collection<T>;
export {};
