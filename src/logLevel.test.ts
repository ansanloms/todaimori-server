import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LOG_LEVELS, readLogLevel } from "./logLevel.ts";

describe("readLogLevel", () => {
  it("未設定と空文字は既定の INFO になる", () => {
    assert.equal(readLogLevel(undefined), "INFO");
    assert.equal(readLogLevel(""), "INFO");
  });

  it("空白だけの値も既定の INFO になる", () => {
    assert.equal(readLogLevel("  "), "INFO");
    assert.equal(readLogLevel("\t\n"), "INFO");
  });

  it("4 つの値をそれぞれ受け付ける", () => {
    for (const level of LOG_LEVELS) {
      assert.equal(readLogLevel(level), level);
    }
  });

  it("大文字と小文字を区別しない", () => {
    assert.equal(readLogLevel("error"), "ERROR");
    assert.equal(readLogLevel("Warn"), "WARN");
    assert.equal(readLogLevel(" debug "), "DEBUG");
  });

  it("不正な値は変数名と受け取った値を含む例外にする", () => {
    for (const raw of ["x", "trace", "ınfo", "INFO!"]) {
      assert.throws(
        () => readLogLevel(raw),
        (err: unknown) =>
          err instanceof Error &&
          err.message.includes("LOG_LEVEL") &&
          err.message.includes(`"${raw}"`),
      );
    }
  });
});
