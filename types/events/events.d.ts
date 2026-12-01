import type { ServerEvent } from "../schemas/ServerEvent.ts";
export interface EventHub {
    subscribe(listener: (event: ServerEvent) => void): () => void;
    publish(event: ServerEvent): void;
}
export declare function createEventHub(): EventHub;
