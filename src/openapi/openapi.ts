import { generateSpecs, resolver } from "hono-openapi";
import type { Hono } from "hono";
import type { OpenAPIV3_1 } from "openapi-types";
import { readFileSync } from "node:fs";
import * as path from "node:path";
import { responseGetEventsSchema } from "../schemas/ResponseGetEvents.ts";
import { serverEventSchema } from "../schemas/ServerEvent.ts";
import { createApp } from "../app.ts";
import { silentLogger } from "../logging/logging.ts";

// 版の正本は package.json である。
const { version }: { version: string } = JSON.parse(
  readFileSync(path.join(import.meta.dirname, "../../package.json"), "utf8"),
);

// app の route から OpenAPI の定義を作る。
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
        version,
        title: "todaimori API",
        description: readFileSync(
          path.join(import.meta.dirname, "openapi.md"),
          "utf8",
        ),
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

// 定義の生成のように、handler を呼ばない用途へ渡す偽物。呼ばれたら例外を投げる。
const unused = () => {
  throw new Error("使わない。");
};
const definitionDeps: Parameters<typeof createApp>[0] = {
  schedulers: {
    get: unused,
    list: unused,
    put: unused,
    delete: unused,
  },
  events: { subscribe: unused, publish: unused },
  scheduling: { set: unused, remove: unused },
  streams: { register: unused, closeAll: unused },
  logger: silentLogger,
  conversations: {
    put: unused,
    get: unused,
    input: unused,
    post: unused,
    close: unused,
    stopAll: unused,
    stop: unused,
    delete: unused,
    running: unused,
    approvals: unused,
    questions: unused,
    answerApproval: unused,
    answerQuestion: unused,
  },
};

// 定義の生成に使う app を組む。handler は呼ばれないので、deps は偽物でよい。
export function createDefinitionApp(): Hono {
  return createApp(definitionDeps);
}
