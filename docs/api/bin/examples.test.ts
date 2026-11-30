import assert from "node:assert/strict";
import * as path from "node:path";
import { test } from "node:test";
import { bundle, loadConfig } from "@redocly/openapi-core";
import { Ajv2020 } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const root = path.join(import.meta.dirname, "..");

// redocly の no-invalid-media-type-examples は text/event-stream の例を検証しないので、ここで検証する。
// redocly.yaml の設定 (preprocessor 含む) で bundle し、例が展開された状態を得る。
const config = await loadConfig({
  configPath: path.join(root, "redocly.yaml"),
});
const { bundle: bundled } = await bundle({
  ref: path.join(root, "api.yaml"),
  config,
  dereference: false,
});
const doc = bundled.parsed as {
  paths: Record<string, any>;
  components: { schemas: Record<string, unknown> };
};

const examples: Record<
  string,
  { dataValue: { data: string }; serializedValue: string }
> =
  doc.paths["/events"].get.responses["200"].content["text/event-stream"]
    .examples;

// ServerEvent の oneOf を、components を同梱した形でそのまま検証に使う。
const ajv = addFormats(new Ajv2020({ strict: false, allErrors: true }));
const validate = ajv.compile({
  $ref: "#/components/schemas/ServerEvent",
  components: doc.components,
});

test("SSE の例が 1 件以上ある", () => {
  assert.ok(Object.keys(examples).length > 0);
});

for (const [name, example] of Object.entries(examples)) {
  test(`${name}: data が ServerEvent の oneOf のちょうど 1 つに適合する`, () => {
    const value = JSON.parse(example.dataValue.data);
    assert.ok(validate(value), JSON.stringify(validate.errors ?? [], null, 2));
  });

  test(`${name}: serializedValue が data から組み立てた形と一致する`, () => {
    assert.equal(
      example.serializedValue,
      `data: ${example.dataValue.data}\n\n`,
    );
  });
}
