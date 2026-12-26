import type { Context, Env, MiddlewareHandler } from "hono";
import { createMiddleware } from "hono/factory";
import { validator } from "hono-openapi";
import * as v from "valibot";
import {
  ResponseFailure_invalidId,
  ResponseFailure_invalidQuery,
} from "../examples/ResponseFailure.ts";
import type { Logger } from "../logging/logging.ts";
import { pageSchema } from "../parameters/Page.ts";
import { problem } from "./problem.ts";

// body の検査前の入力 (unknown) を、key を読める object にする。object でなければ undefined。
export const asRecord = (
  input: unknown,
): Record<string, unknown> | undefined =>
  typeof input === "object" && input !== null
    ? (input as Record<string, unknown>)
    : undefined;

// 検査で断った要求を debug で残す。logger が無ければ残さない。
function logRejected(
  logger: Logger | undefined,
  c: Context,
  detail: string | undefined,
): void {
  logger?.debug("要求が定義に合わなかったので断った。", {
    "url.path": c.req.path,
    ...(detail === undefined ? {} : { "todaimori.failure.detail": detail }),
  });
}

// path の id は、定期実行も会話も同じ形である。schema は route の operation のものを渡す。
export function validateId<S extends v.GenericSchema<unknown, { id: string }>>(
  schema: S,
  logger?: Logger,
) {
  return validator("param", schema, (result, c) => {
    if (!result.success) {
      logRejected(logger, c, ResponseFailure_invalidId.detail);
      return problem(c, 400, ResponseFailure_invalidId.detail);
    }
  });
}

// server が発行する id (承認・質問) 用。id の形の文言は client が決める id 向けなので付けない。
// validator を残すのは、型付きの param と OpenAPI の parameter を出すため。
export function validateIssuedId<
  S extends v.GenericSchema<unknown, { id: string }>,
>(schema: S, logger?: Logger) {
  return validator("param", schema, (result, c) => {
    if (!result.success) {
      logRejected(logger, c, undefined);
      return problem(c, 400);
    }
  });
}

// 一覧の query。3 つの一覧の route が共有する。
// typeMode: "output" で、定義に integer・minimum・default を出す。
const pageValidator = (logger?: Logger) =>
  validator(
    "query",
    pageSchema,
    (result, c) => {
      if (!result.success) {
        logRejected(logger, c, ResponseFailure_invalidQuery.detail);
        return problem(c, 400, ResponseFailure_invalidQuery.detail);
      }
    },
    { options: { typeMode: "output" } },
  );

// limit と offset は省ける (既定値がある) ので、client の入力では query ごと省けるようにする。
// validator の入力型は schema が全 key 省略可でも query を必須にするので、入力型だけを差し替える。
// key を直書きにするのは、宣言出力に valibot を出さないため。pageSchema の key とのずれは validate.test.ts が型で検出する。
type PageValidator = MiddlewareHandler<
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
// logger を渡すと、断った要求を debug で残す。
export const validatePageWith = (logger?: Logger) =>
  pageValidator(logger) as PageValidator;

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
// logger を渡すと、断った要求を debug で残す。
// hook の result.data は成功のときも検査前の入力なので、check へは schema の出力を渡すために、もう一度 schema を通す。検査を通った同じ入力なので、2 回目は失敗しない。
// validator を 1 つの middleware のまま返すのは、describeRoute が validator の持つ requestBody の定義を読むため。
export function validateBody<S extends v.GenericSchema>(
  schema: S,
  detail: string | ((input: unknown) => string | undefined),
  check?: (body: v.InferOutput<S>) => string | undefined,
  logger?: Logger,
) {
  const detailOf = (input: unknown) =>
    typeof detail === "function" ? detail(input) : detail;
  return validator("json", schema, (result, c) => {
    if (!result.success) {
      const failureDetail = detailOf(result.data);
      logRejected(logger, c, failureDetail);
      return problem(c, 400, failureDetail);
    }
    if (check === undefined) {
      return;
    }
    const problemDetail = check(v.parse(schema, result.data));
    if (problemDetail !== undefined) {
      logRejected(logger, c, problemDetail);
      return problem(c, 400, problemDetail);
    }
  });
}
