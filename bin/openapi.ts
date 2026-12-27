// 実装から OpenAPI の定義を作り、dist/openapi.json に書く。
import * as path from "node:path";
import {
  createDefinitionApp,
  generateDefinition,
} from "../src/openapi/openapi.ts";

const out = path.join(import.meta.dirname, "../dist/openapi.json");
await Bun.write(
  out,
  `${JSON.stringify(await generateDefinition(createDefinitionApp()), null, 2)}\n`,
);
