import { test } from "node:test";
import type { ExtractSchema } from "hono/types";
import type { AppType as CommittedAppType } from "../types/index.d.ts";
import type { ServerEvent as CommittedServerEvent } from "../types/index.d.ts";
import type { AppType, ServerEvent } from "./index.ts";

// コミット済みの types/ が source とずれると、このファイルの型検査 (npm run check) が落ちる。
// 宣言出力は union の並びが実行ごとに揺れるため、バイト一致ではなく相互の代入可能性で比べる。
type IsAny<T> = 0 extends 1 & T ? true : false;
type Mutual<A, B> =
  IsAny<A> extends true
    ? false
    : IsAny<B> extends true
      ? false
      : [A] extends [B]
        ? [B] extends [A]
          ? true
          : false
        : false;
const same = <_ extends true>() => {};

test("コミット済みの types/ は source と同じ型を export する", () => {
  same<Mutual<CommittedServerEvent, ServerEvent>>();
  // AppType は instance 同士ではなく、route の schema を取り出して比べる。
  same<Mutual<ExtractSchema<CommittedAppType>, ExtractSchema<AppType>>>();
});
