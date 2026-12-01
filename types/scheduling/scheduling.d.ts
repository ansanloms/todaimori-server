import type { EventHub } from "../events/events.ts";
import type { Scheduler } from "../schemas/Scheduler.ts";
import type { Collection } from "../store/collection.ts";
export interface Scheduling {
    set(scheduler: Scheduler): void;
    remove(id: string): void;
}
export declare function createScheduling(deps: {
    schedulers: Collection<Scheduler>;
    events: EventHub;
}): Scheduling & {
    start(): Promise<void>;
    stop(): void;
};
export declare function isValidSchedule(pattern: string): boolean;
