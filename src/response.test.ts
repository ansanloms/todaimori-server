import { test } from "node:test";
import type { Context } from "hono";
import type {
  DeleteSchedulersIdResponses,
  GetSchedulersResponses,
  PostSchedulersIdTriggerResponses,
} from "./generated/types/index.ts";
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

type DeleteHandler = (
  c: Context,
) => Promise<OperationResponse<DeleteSchedulersIdResponses>>;

// body を持たない status は "body" の応答で受ける。
test("body を持たない status は c.body(null, 204) だけが型を通る", () => {
  const valid: DeleteHandler = async (c) => c.body(null, 204);
  const failure: DeleteHandler = async (c) =>
    c.json({ type: "about:blank", title: "x", status: 404 }, 404);
  // @ts-expect-error 204 は c.json では返せない
  const jsonNoContent: DeleteHandler = async (c) => c.json(null, 204);
  // @ts-expect-error 定義に無い status
  const invalidStatus: DeleteHandler = async (c) => c.body(null, 202);

  void [valid, failure, jsonNoContent, invalidStatus];
});

type TriggerHandler = (
  c: Context,
) => Promise<OperationResponse<PostSchedulersIdTriggerResponses>>;

// Kubb が body を unknown で出す status (202 等) も "body" の応答で受ける。
test("body が unknown の status は c.body(null, 202) だけが型を通る", () => {
  const valid: TriggerHandler = async (c) => c.body(null, 202);
  const failure: TriggerHandler = async (c) =>
    c.json({ type: "about:blank", title: "x", status: 404 }, 404);
  // @ts-expect-error 202 は c.json では返せない
  const jsonAccepted: TriggerHandler = async (c) => c.json({ foo: 1 }, 202);
  // @ts-expect-error 定義に無い status
  const invalidStatus: TriggerHandler = async (c) => c.body(null, 200);

  void [valid, failure, jsonAccepted, invalidStatus];
});
