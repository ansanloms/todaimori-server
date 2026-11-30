import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import * as yaml from "yaml";
import { setup } from "./routes/testing.ts";
import { generateDefinition } from "./openapi.ts";

// 実装から生成した定義を、docs/api の手書きの定義 (npm run generate が束ねる) と突き合わせる。
// PR 2 で docs/api の yaml を消すとき、このテストも消す。

type Json = unknown;
type Obj = Record<string, any>;
type Diff = {
  path: string;
  kind: "missing" | "added" | "changed";
  current?: Json;
  generated?: Json;
};

const METHODS = ["get", "put", "post", "delete", "patch"];
const isObj = (x: unknown): x is Obj =>
  typeof x === "object" && x !== null && !Array.isArray(x);
const escape = (key: string) => key.replace(/~/g, "~0").replace(/\//g, "~1");
const lastKey = (d: Diff) => d.path.split("/").at(-1);

// key の順序は比べない。required は集合で比べる。
function walk(a: Json, b: Json, at: string, diffs: Diff[]) {
  if (isObj(a) && isObj(b)) {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const next = `${at}/${escape(key)}`;
      if (!(key in b)) {
        diffs.push({ path: next, kind: "missing", current: a[key] });
      } else if (!(key in a)) {
        diffs.push({ path: next, kind: "added", generated: b[key] });
      } else {
        walk(a[key], b[key], next, diffs);
      }
    }
    return;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (lastKey({ path: at } as Diff) === "required") {
      const sa = a.map(String).sort();
      const sb = b.map(String).sort();
      if (JSON.stringify(sa) !== JSON.stringify(sb)) {
        diffs.push({ path: at, kind: "changed", current: a, generated: b });
      }
      return;
    }
    if (a.length !== b.length) {
      diffs.push({ path: at, kind: "changed", current: a, generated: b });
      return;
    }
    a.forEach((item, i) => walk(item, b[i], `${at}/${i}`, diffs));
    return;
  }
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    diffs.push({ path: at, kind: "changed", current: a, generated: b });
  }
}

// path の階層の parameters を operation へ下ろす。張り方の差は別に数える。
function hoistParameters(current: Obj) {
  const hoisted: string[] = [];
  for (const [route, item] of Object.entries<Obj>(current.paths)) {
    if (item.parameters === undefined) {
      continue;
    }
    for (const method of METHODS) {
      if (item[method] === undefined) {
        continue;
      }
      item[method].parameters = [
        ...item.parameters,
        ...(item[method].parameters ?? []),
      ];
      hoisted.push(`${method} ${route}`);
    }
    delete item.parameters;
  }
  return hoisted;
}

const sorted = (x: Json) =>
  JSON.stringify(x, (_key, value) =>
    isObj(value) ? Object.fromEntries(Object.entries(value).sort()) : value,
  );

// RequestPost*IdAnswer は、現行の type/required/properties と oneOf が、生成では allOf の 2 つになる。
// 中身が一致することを確かめる。
function answerShapeSame(current: Obj, generated: Obj, name: string) {
  const c = current.components.schemas[name];
  const g = generated.components.schemas[name];
  return (
    g.allOf?.length === 2 &&
    sorted({ type: c.type, required: c.required, properties: c.properties }) ===
      sorted(g.allOf[0]) &&
    sorted(c.oneOf) === sorted(g.allOf[1]?.oneOf)
  );
}

type Rule = { category: string; test: (d: Diff) => boolean };

function rules(current: Obj, generated: Obj): Rule[] {
  return [
    {
      // valibot の object は、必須の項目が無くても required: [] を出す。
      category: "added",
      test: (d) =>
        d.kind === "added" &&
        lastKey(d) === "required" &&
        Array.isArray(d.generated) &&
        d.generated.length === 0,
    },
    {
      // v.record(v.string(), v.unknown()) は propertyNames と additionalProperties: {} を出す。
      category: "added",
      test: (d) =>
        d.kind === "added" &&
        d.path.startsWith("/components/schemas/Approval/properties/input/") &&
        ["propertyNames", "additionalProperties"].includes(lastKey(d) ?? ""),
    },
    {
      // 未知の項目を弾くために intersect の 2 つ目へ入れた looseObject({}) が、allOf の 2 つ目に出る。
      category: "added",
      test: (d) =>
        d.path ===
          "/components/schemas/RequestPutConversationsId/properties/config/allOf" &&
        JSON.stringify((d.generated as Json[])?.[1]) ===
          JSON.stringify({ type: "object", properties: {}, required: [] }) &&
        JSON.stringify((d.generated as Json[])?.[0]) ===
          JSON.stringify((d.current as Json[])?.[0]),
    },
    {
      // v.literal は const だけを出し、隣の type: string を出さない。const が型も決める。
      category: "literal",
      test: (d) =>
        d.kind === "missing" &&
        lastKey(d) === "type" &&
        d.current === "string" &&
        /\/properties\/(type|answer)\/type$/.test(d.path),
    },
    {
      // v.intersect([v.object, v.variant]) が allOf になる。
      category: "allOf",
      test: (d) =>
        /^\/components\/schemas\/RequestPost(Approvals|Questions)IdAnswer\/(type|required|properties|oneOf|allOf)$/.test(
          d.path,
        ) && answerShapeSame(current, generated, d.path.split("/")[3] ?? ""),
    },
  ];
}

test("生成した定義は、現行の定義との差が既知の差だけである", async () => {
  const current = yaml.parse(
    readFileSync(
      path.join(import.meta.dirname, "../docs/api/dist/api.yaml"),
      "utf8",
    ),
  ) as Obj;
  const generated = JSON.parse(
    JSON.stringify(await generateDefinition(setup().app)),
  ) as Obj;

  const hoisted = hoistParameters(structuredClone(current));
  const normalized = structuredClone(current);
  hoistParameters(normalized);
  const diffs: Diff[] = [];
  walk(normalized, generated, "", diffs);

  const counts = new Map<string, number>();
  const unclassified: Diff[] = [];
  const ruleList = rules(current, generated);
  for (const diff of diffs) {
    const rule = ruleList.find((r) => r.test(diff));
    if (rule === undefined) {
      unclassified.push(diff);
    } else {
      counts.set(rule.category, (counts.get(rule.category) ?? 0) + 1);
    }
  }

  assert.deepEqual(unclassified, []);
  assert.equal(counts.get("literal"), 12);
  assert.equal(counts.get("allOf"), 10);
  assert.equal(counts.get("added"), 4);
  assert.equal(hoisted.length, 10);
});

// 登録済みの route は、すべて生成した定義にある。describeRoute も validator も付け忘れた route を落とす。
// app.routes は Hono の公式ドキュメントに記述が無い (型定義では公開されている)。
test("登録済みの route は、すべて生成した定義にある", async () => {
  const { app } = setup();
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
