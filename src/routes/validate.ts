import type { Env, MiddlewareHandler } from "hono";
import { createMiddleware } from "hono/factory";
import { validator } from "hono-openapi";
import * as v from "valibot";
import {
  ResponseFailure_invalidId,
  ResponseFailure_invalidQuery,
} from "../examples/ResponseFailure.ts";
import { pageSchema } from "../parameters/Page.ts";
import { problem } from "./problem.ts";

// path の id は、定期実行も会話も同じ形である。schema は route の operation のものを渡す。
export function validateId<S extends v.GenericSchema<unknown, { id: string }>>(
  schema: S,
) {
  return validator("param", schema, (result, c) => {
    if (!result.success) {
      return problem(c, 400, ResponseFailure_invalidId.detail);
    }
  });
}

// server が発行する id (承認・質問) 用。id の形の文言は client が決める id 向けなので付けない。
// validator を残すのは、型付きの param と OpenAPI の parameter を出すため。
export function validateIssuedId<
  S extends v.GenericSchema<unknown, { id: string }>,
>(schema: S) {
  return validator("param", schema, (result, c) => {
    if (!result.success) {
      return problem(c, 400);
    }
  });
}

// 一覧の query。3 つの一覧の route が共有する。
// typeMode: "output" で、定義に integer・minimum・default を出す。
const pageValidator = validator(
  "query",
  pageSchema,
  (result, c) => {
    if (!result.success) {
      return problem(c, 400, ResponseFailure_invalidQuery.detail);
    }
  },
  { options: { typeMode: "output" } },
);

// limit と offset は省ける (既定値がある) ので、client の入力では query ごと省けるようにする。
// validator の入力型は schema が全 key 省略可でも query を必須にするので、入力型だけを差し替える。
// key を直書きにするのは、宣言出力に valibot を出さないため。pageSchema の key とのずれは validate.test.ts が型で検出する。
export const validatePage = pageValidator as MiddlewareHandler<
  Env,
  string,
  {
    in: {
      query?: {
        [K in "limit" | "offset"]?: string | string[];
      };
    };
    out: { query: v.InferOutput<typeof pageSchema> };
  }
>;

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
