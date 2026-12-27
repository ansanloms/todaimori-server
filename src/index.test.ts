import { readdirSync, readFileSync } from "node:fs";
import { test, expect } from "bun:test";
import type { ExtractSchema } from "hono/types";
import type { AppType as CommittedAppType } from "../types/dist/index.d.ts";
import type { ServerEvent as CommittedServerEvent } from "../types/dist/index.d.ts";
import type { AppType, ServerEvent } from "./index.ts";

// コミット済みの types/dist/ が source とずれると、このファイルの型検査 (bun run check) が落ちる。
// 宣言出力は union の並びが実行ごとに揺れるため、バイト一致ではなく相互の代入可能性で比べる。
type IsAny<T> = 0 extends 1 & T ? true : false;
type Mutual<A, B> =
  IsAny<A> extends true
    ? false
    : IsAny<B> extends true
      ? false
      : [A] extends [B]
        ? [B] extends [A]
          ? true
          : false
        : false;
const same = <_ extends true>() => {};

test("コミット済みの types/dist/ は source と同じ型を export する", () => {
  same<Mutual<CommittedServerEvent, ServerEvent>>();
  // AppType は instance 同士ではなく、route の schema を取り出して比べる。
  same<Mutual<ExtractSchema<CommittedAppType>, ExtractSchema<AppType>>>();
});

// from・import(...)・裸の import・/// <reference ...> を、単引用符も含めて拾う。
// client は package の dependencies を入れない。宣言が相対パスと hono 以外を指すと、client の側で解決できない。
test("types/dist/ の宣言は、相対パスと hono だけを import する", () => {
  const dir = new URL("../types/dist/", import.meta.url);
  const refs: string[] = [];
  for (const name of readdirSync(dir, { recursive: true, encoding: "utf8" })) {
    if (!name.endsWith(".d.ts")) {
      continue;
    }
    const text = readFileSync(new URL(name, dir), "utf8");
    for (const match of text.matchAll(
      /(?:\bfrom|\bimport\(?|\breference\s+(?:types|path|lib)\s*=)\s*["']([^"']+)["']/g,
    )) {
      refs.push(`${name}: ${match[1]}`);
    }
  }
  expect(refs.length).toBeGreaterThan(0);
  const bad = refs.filter((ref) => {
    const specifier = ref.slice(ref.indexOf(": ") + 2);
    return !(
      specifier.startsWith("./") ||
      specifier.startsWith("../") ||
      specifier === "hono" ||
      specifier.startsWith("hono/")
    );
  });
  expect(bad).toStrictEqual([]);
});
