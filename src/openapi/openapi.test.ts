import assert from "node:assert/strict";
import { test } from "node:test";
import { createApp } from "../app.ts";
import { generateDefinition } from "./openapi.ts";
import { unusedDeps } from "../routes/unused.ts";

type Obj = Record<string, any>;

const METHODS = ["get", "put", "post", "delete", "patch"];

// 登録済みの route は、すべて生成した定義にある。describeRoute も validator も付け忘れた route を落とす。
// app.routes は Hono の公式ドキュメントに記述が無い (型定義では公開されている)。
test("登録済みの route は、すべて生成した定義にある", async () => {
  const app = createApp(unusedDeps);
  const generated = JSON.parse(JSON.stringify(await generateDefinition(app)));
  const defined = new Set(
    Object.entries<Obj>(generated.paths).flatMap(([route, item]) =>
      METHODS.filter((method) => item[method] !== undefined).map(
        // 定義の {id} は、Hono の :id に当たる。
        (method) =>
          `${method.toUpperCase()} ${route.replace(/\{(\w+)\}/g, ":$1")}`,
      ),
    ),
  );
  const registered = [
    ...new Set(
      app.routes
        .filter((route) => route.method !== "ALL")
        .map((route) => `${route.method} ${route.path}`),
    ),
  ];

  assert.deepEqual(
    registered.filter((name) => !defined.has(name)),
    [],
  );
});
