import { describe, it, expect } from "bun:test";
import { LOG_LEVELS, readLogLevel } from "./logLevel.ts";

describe("readLogLevel", () => {
  it("未設定と空文字は既定の INFO になる", () => {
    expect(readLogLevel(undefined)).toBe("INFO");
    expect(readLogLevel("")).toBe("INFO");
  });

  it("空白だけの値も既定の INFO になる", () => {
    expect(readLogLevel("  ")).toBe("INFO");
    expect(readLogLevel("\t\n")).toBe("INFO");
  });

  it("4 つの値をそれぞれ受け付ける", () => {
    for (const level of LOG_LEVELS) {
      expect(readLogLevel(level)).toBe(level);
    }
  });

  it("大文字と小文字を区別しない", () => {
    expect(readLogLevel("error")).toBe("ERROR");
    expect(readLogLevel("Warn")).toBe("WARN");
    expect(readLogLevel(" debug ")).toBe("DEBUG");
  });

  it("大文字にすると値に一致する非 ASCII の文字も受け付ける", () => {
    expect(readLogLevel("ınfo")).toBe("INFO");
  });

  it("不正な値は、変数名を含み受け取った値を含まない例外にする", () => {
    for (const raw of ["x", "trace", "INFO!"]) {
      let error: unknown;
      try {
        readLogLevel(raw);
      } catch (e) {
        error = e;
      }
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toContain("LOG_LEVEL");
      expect((error as Error).message).not.toContain(raw);
    }
  });
});
