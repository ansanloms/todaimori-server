import { resolver } from "hono-openapi";
import type { OpenAPIV3_1 } from "openapi-types";
import type * as v from "valibot";
import type { Declared } from "./response.ts";
import type { ServerEvent } from "../schemas/ServerEvent.ts";
import { readFileSync } from "node:fs";
import * as path from "node:path";
import { refOf } from "../schemas/common.ts";
import { responseFailureSchema } from "../schemas/ResponseFailure.ts";
import { responseGetEventsSchema } from "../schemas/ResponseGetEvents.ts";
import {
  ResponseFailure_default,
  ResponseFailure_invalidId,
  ResponseFailure_invalidJson,
  ResponseFailure_invalidQuery,
} from "../examples/ResponseFailure.ts";

// route の describeRoute に書く定義の部品。
// json()・problemResponse()・empty() の戻り値は responses の宣言になり、handler の戻り値の型も導く (ResponsesOf)。
type Examples = Record<string, OpenAPIV3_1.ExampleObject>;

export const ex = (value: unknown): OpenAPIV3_1.ExampleObject => ({ value });

type Schema = Parameters<typeof resolver>[0];

export const json = <S extends Schema & v.GenericSchema>(
  description: string,
  schema: S,
  examples: Examples,
): Declared<v.InferOutput<S>> & {
  description: string;
  content: {
    "application/json": {
      schema: ReturnType<typeof resolver>;
      examples: Examples;
    };
  };
} => ({
  description,
  content: { "application/json": { schema: resolver(schema), examples } },
});

export const problemResponse = (
  description: string,
  examples: Examples,
): Declared<v.InferOutput<typeof responseFailureSchema>> & {
  description: string;
  content: {
    "application/problem+json": {
      schema: ReturnType<typeof resolver>;
      examples: Examples;
    };
  };
} => ({
  description,
  content: {
    "application/problem+json": {
      schema: resolver(responseFailureSchema),
      examples,
    },
  },
});

// body を持たない応答。
export const empty = (
  description: string,
): Declared<unknown> & { description: string } => ({
  description,
});

// describeRoute の requestBody。
export const body = (schema: Schema, examples: Examples) => ({
  required: true,
  content: { "application/json": { schema: resolver(schema), examples } },
});

// SSE の 1 イベントの例。data は JSON 文字列で、本文は data 行 1 つと空行になる。
const sseExample = (event: ServerEvent) => {
  const data = JSON.stringify(event);
  return { dataValue: { data }, serializedValue: `data: ${data}\n\n` };
};

// text/event-stream の 200。型の回避は次の 2 つで、この関数の中に閉じ込める。
// - itemSchema は MediaTypeObjectWithResolver の型に無い (直に書くと TS2353)。spread で書くと excess property の検査から外れる。
//   as object は tsc には要らないが、無いと oxlint の unicorn/no-useless-spread が spread を外すよう求める。
// - Example Object の dataValue・serializedValue は openapi-types の型に無い。
// itemSchema に resolver() を置くと解決されない ({ vendor: "valibot" } が出る) ので、$ref を組んで置く。名前は refOf で schema から引く。
export const sseResponse = (
  description: string,
  events: Record<string, ServerEvent>,
): OpenAPIV3_1.ResponseObject => ({
  description,
  content: {
    "text/event-stream": {
      ...({ itemSchema: refOf(responseGetEventsSchema) } as object),
      // @ts-expect-error dataValue・serializedValue は openapi-types の ExampleObject (3.1) に無い。
      examples: Object.fromEntries(
        Object.entries(events).map(([name, event]) => [
          name,
          sseExample(event),
        ]),
      ),
    },
  },
});

// 複数の route が使う応答と例。
export const r500 = problemResponse("処理に失敗した場合。", {
  processingFailed: ex(ResponseFailure_default),
});
export const invalidId = ex(ResponseFailure_invalidId);
export const invalidJson = ex(ResponseFailure_invalidJson);
export const invalidQuery = ex(ResponseFailure_invalidQuery);

// operation の説明 (md)。
export const operationDescription = (operationId: string) =>
  readFileSync(
    path.join(import.meta.dirname, `descriptions/${operationId}.md`),
    "utf8",
  );
