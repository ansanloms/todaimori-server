import { test } from "node:test";
import type { Context } from "hono";
import type { GetSchedulersResponses } from "./generated/types/index.ts";
import type { OperationResponse } from "./response.ts";

type Handler = (
  c: Context,
) => Promise<OperationResponse<GetSchedulersResponses>>;

// 型の検査。実行時の挙動は見ず、`npm run check` が通ることで確かめる。
test("定義にある status と body の組だけが型を通る", () => {
  const valid: Handler = async (c) => c.json([], 200);
  const failure: Handler = async (c) =>
    c.json({ type: "about:blank", title: "x", status: 500 }, 500);
  // @ts-expect-error 定義に無い status
  const invalidStatus: Handler = async (c) => c.json([], 404);
  // @ts-expect-error body の形が違う
  const invalidBody: Handler = async (c) => c.json({ foo: 1 }, 200);

  void [valid, failure, invalidStatus, invalidBody];
});
