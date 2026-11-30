import { generateSpecs, resolver } from "hono-openapi";
import type { Hono } from "hono";
import type { OpenAPIV3_1 } from "openapi-types";
import { readDoc } from "./schemas/common.ts";
import { responseGetEventsSchema } from "./schemas/ResponseGetEvents.ts";
import { serverEventSchema } from "./schemas/ServerEvent.ts";

// app の route から OpenAPI の定義を作る。値は docs/api/api.yaml と同じにする。
export async function generateDefinition(app: Hono) {
  // route から辿れない schema (ResponseGetEvents と、その contentSchema の ServerEvent) は、先に解いて渡す。
  let schemas: OpenAPIV3_1.ComponentsObject["schemas"] = {};
  for (const schema of [responseGetEventsSchema, serverEventSchema]) {
    const resolved = await resolver(schema).toOpenAPISchema(
      undefined,
      "output",
    );
    schemas = { ...schemas, ...resolved.components?.schemas };
  }

  return generateSpecs(app, {
    documentation: {
      openapi: "3.2.1",
      info: {
        version: "0.0.1",
        title: "todaimori API",
        description: readDoc("README.md"),
      },
      servers: [
        { url: "https://api.example.org", description: "Production Server" },
      ],
      security: [],
      tags: [
        { name: "approvals", description: "承認の取得と答えの送信。" },
        {
          name: "conversations",
          description: "会話の入力・設定・停止・削除。",
        },
        { name: "events", description: "会話と定期実行のイベントの購読。" },
        { name: "questions", description: "質問の取得と答えの送信。" },
        {
          name: "schedulers",
          description: "定期実行の登録・取得・発火・削除。",
        },
      ],
      components: { schemas },
    },
  });
}
