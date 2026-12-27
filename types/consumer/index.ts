import { hc } from "hono/client";
import type { AppType, ServerEvent } from "@ansanloms/todaimori-server";

// client が型だけを import して hc に渡す使い方。package の名前で引き、exports の解決も通す。
const client = hc<AppType>("http://localhost");

export const listSchedulers = () => client.schedulers.$get({ query: {} });
export type Event = ServerEvent;
