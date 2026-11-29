import { defineConfig } from "kubb/config";
import { adapterOas } from "@kubb/adapter-oas";
import { parserTs } from "@kubb/parser-ts";
import { pluginTs } from "@kubb/plugin-ts";
import { pluginZod } from "@kubb/plugin-zod";

export default defineConfig({
  input: "./docs/api/dist/api.yaml",
  output: { path: "./src/generated", clean: true },
  adapter: adapterOas({ validate: false }),
  parsers: [parserTs({ extension: { ".ts": ".ts" } })],
  plugins: [pluginTs(), pluginZod()],
});
