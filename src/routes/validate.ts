import type { Env, MiddlewareHandler } from "hono";
import { createMiddleware } from "hono/factory";
import type { ParsedFormValue } from "hono/types";
import type { InferInput } from "hono/validator";
import { validator } from "hono-openapi";
import * as v from "valibot";
import { problem } from "./problem.ts";

const DETAIL_INVALID_ID =
  "id は英数字で始まり、英数字と . _ : - だけを含む 128 文字以内の文字列で指定する。";

const DETAIL_INVALID_QUERY = "limit と offset は 0 以上の整数で指定する。";

// path の id は、定期実行も会話も同じ形である。schema は route の operation のものを渡す。
export function validateId<S extends v.GenericSchema<unknown, { id: string }>>(
  schema: S,
) {
  return validator("param", schema, (result, c) => {
    if (!result.success) {
      return problem(c, 400, DETAIL_INVALID_ID);
    }
  });
}

// 一覧の query。schema は parameters/Page.ts のものを渡す。
// typeMode: "output" で、定義に integer・minimum・default を出す。
export function validatePage<
  S extends v.GenericSchema<unknown, { limit: number; offset: number }>,
>(schema: S) {
  const middleware = validator(
    "query",
    schema,
    (result, c) => {
      if (!result.success) {
        return problem(c, 400, DETAIL_INVALID_QUERY);
      }
    },
    { options: { typeMode: "output" } },
  );
  // limit と offset は省ける (既定値がある) ので、client の入力では query ごと省けるようにする。
  // validator の入力型は schema が全 key 省略可でも query を必須にする。
  return middleware as unknown as MiddlewareHandler<
    Env,
    string,
    {
      in: { query?: InferInput<v.InferInput<S>, "query", ParsedFormValue> };
      out: { query: v.InferOutput<S> };
    }
  >;
}

// body を取る route で、body の検査の前に Content-Type のメディアタイプを見る。
// Hono の json の検証は application/*+json も JSON として受けるので、定義どおり application/json に絞る。
// パラメータ (charset 等) は許し、メディアタイプの大文字小文字は区別しない。
export const requireJson = createMiddleware(async (c, next) => {
  const mediaType = c.req.header("Content-Type")?.split(";")[0]?.trim();
  if (mediaType?.toLowerCase() !== "application/json") {
    return problem(c, 400);
  }
  await next();
});

// schema に合わなければ detail を付けて 400 を返す。detail が関数なら、検査前の入力から選ぶ (undefined なら detail 無し)。check は schema の外の検査で、問題があれば detail を返す。
// hook の result.data は成功のときも検査前の入力なので、check へは schema の出力を渡すために、もう一度 schema を通す。
// validator を 1 つの middleware のまま返すのは、describeRoute が validator の持つ requestBody の定義を読むため。
export function validateBody<S extends v.GenericSchema>(
  schema: S,
  detail: string | ((input: unknown) => string | undefined),
  check?: (body: v.InferOutput<S>) => string | undefined,
) {
  const detailOf = (input: unknown) =>
    typeof detail === "function" ? detail(input) : detail;
  return validator("json", schema, (result, c) => {
    if (!result.success) {
      return problem(c, 400, detailOf(result.data));
    }
    if (check === undefined) {
      return;
    }
    const parsed = v.safeParse(schema, result.data);
    if (!parsed.success) {
      return problem(c, 400, detailOf(result.data));
    }
    const problemDetail = check(parsed.output);
    if (problemDetail !== undefined) {
      return problem(c, 400, problemDetail);
    }
  });
}
