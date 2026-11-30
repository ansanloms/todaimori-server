import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import * as yaml from "yaml";
import { setup } from "./http/testing.ts";

// operation として扱う HTTP の method のキー。
const METHODS = [
  "get",
  "put",
  "post",
  "delete",
  "patch",
  "head",
  "options",
  "trace",
];

// 束ねた定義のうち、このテストが読む最小限の形。
type Definition = {
  paths: Record<string, Record<string, { operationId: string } | undefined>>;
};

// 束ねた定義 (npm run generate が作る) を読み、operation を `<METHOD> <path>` の名前と operationId の組にする。
function readOperations() {
  const file = path.join(import.meta.dirname, "../docs/api/dist/api.yaml");
  const definition = yaml.parse(readFileSync(file, "utf8")) as Definition;
  return Object.entries(definition.paths).flatMap(([route, item]) =>
    METHODS.flatMap((method) => {
      const operation = item[method];
      if (operation === undefined) {
        return [];
      }
      return [
        {
          // 定義の {id} は、Hono の :id に当たる。
          name: `${method.toUpperCase()} ${route.replace(/\{(\w+)\}/g, ":$1")}`,
          operationId: operation.operationId,
        },
      ];
    }),
  );
}

// 登録済みの route を `<METHOD> <path>` の名前にする。
// app.routes は Hono の公式ドキュメントに記述が無い (型定義では公開されている)。
function readRoutes() {
  const { app } = setup();
  const names = app.routes
    .filter((route) => route.method !== "ALL")
    .map((route) => `${route.method} ${route.path}`);
  return [...new Set(names)];
}

// 定義にあって、まだ登録していない operation の operationId。
// 実装したら、ここから消す。
const unimplemented = [
  "deleteConversationsId",
  "postConversationsIdStop",
  "getApprovals",
  "postApprovalsIdAnswer",
  "getQuestions",
  "postQuestionsIdAnswer",
];

test("登録済みの route は、すべて定義にある", () => {
  const defined = new Set(readOperations().map(({ name }) => name));
  const missing = readRoutes().filter((name) => !defined.has(name));

  assert.deepEqual(missing, []);
});

test("定義にあって登録されていない operation は、未実装の一覧とちょうど一致する", () => {
  const routes = new Set(readRoutes());
  const operations = readOperations();
  const notRegistered = operations
    .filter(({ name }) => !routes.has(name))
    .map(({ operationId }) => operationId);
  const operationIds = new Set(
    operations.map(({ operationId }) => operationId),
  );

  // 定義にあって、登録も一覧も無い operationId。
  assert.deepEqual(
    notRegistered.filter((id) => !unimplemented.includes(id)).sort(),
    [],
  );
  // 一覧にあるのに、登録済み、または定義に無い operationId。
  assert.deepEqual(
    unimplemented
      .filter((id) => !notRegistered.includes(id) || !operationIds.has(id))
      .sort(),
    [],
  );
});
