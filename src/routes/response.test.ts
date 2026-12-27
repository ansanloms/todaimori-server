import { test } from "bun:test";
import type { Context } from "hono";
import { empty, json, problemResponse } from "./responses.ts";
import type { ResponsesOf } from "./response.ts";
import { responseGetSchedulersSchema } from "../schemas/ResponseGetSchedulers.ts";

// 応答の宣言。route の describeRoute に書くものと同じ形で、handler の戻り値の型を導く。
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- 型としてだけ使う。
const getSchedulersResponses = {
  200: json("", responseGetSchedulersSchema, {}),
  500: problemResponse("", {}),
};
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- 型としてだけ使う。
const deleteSchedulersIdResponses = {
  204: empty(""),
  400: problemResponse("", {}),
  404: problemResponse("", {}),
  500: problemResponse("", {}),
};
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- 型としてだけ使う。
const postConversationsIdInputsResponses = {
  202: empty(""),
  400: problemResponse("", {}),
  404: problemResponse("", {}),
  500: problemResponse("", {}),
};

type Handler = (
  c: Context,
) => Promise<ResponsesOf<typeof getSchedulersResponses>>;

// 型の検査。実行時の挙動は見ず、`bun run check` が通ることで確かめる。
test("定義にある status と body の組だけが型を通る", () => {
  const valid: Handler = async (c) =>
    c.json({ items: [], limit: 100, offset: 0, count: 0 }, 200);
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
) => Promise<ResponsesOf<typeof deleteSchedulersIdResponses>>;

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

type InputsHandler = (
  c: Context,
) => Promise<ResponsesOf<typeof postConversationsIdInputsResponses>>;

// body が unknown の status (202 等) も "body" の応答で受ける。
test("body が unknown の status は c.body(null, 202) だけが型を通る", () => {
  const valid: InputsHandler = async (c) => c.body(null, 202);
  const failure: InputsHandler = async (c) =>
    c.json({ type: "about:blank", title: "x", status: 404 }, 404);
  // @ts-expect-error 202 は c.json では返せない
  const jsonAccepted: InputsHandler = async (c) => c.json({ foo: 1 }, 202);
  // @ts-expect-error 定義に無い status
  const invalidStatus: InputsHandler = async (c) => c.body(null, 200);

  void [valid, failure, jsonAccepted, invalidStatus];
});
