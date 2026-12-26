import { describe, it, expect } from "bun:test";
import {
  MAX_ANSWER_TIMEOUT_SECONDS,
  readAnswerTimeoutSeconds,
} from "./answerTimeout.ts";

describe("readAnswerTimeoutSeconds", () => {
  it("未設定と空文字は既定の 600 秒になる", () => {
    expect(readAnswerTimeoutSeconds(undefined)).toBe(600);
    expect(readAnswerTimeoutSeconds("")).toBe(600);
  });

  it("空白だけの値も既定の 600 秒になる", () => {
    expect(readAnswerTimeoutSeconds("  ")).toBe(600);
    expect(readAnswerTimeoutSeconds("\t\n")).toBe(600);
  });

  it("正の数はそのまま返す", () => {
    expect(readAnswerTimeoutSeconds("30")).toBe(30);
    expect(readAnswerTimeoutSeconds("0.5")).toBe(0.5);
  });

  it("上限ちょうどは受け付ける", () => {
    expect(readAnswerTimeoutSeconds(String(MAX_ANSWER_TIMEOUT_SECONDS))).toBe(
      MAX_ANSWER_TIMEOUT_SECONDS,
    );
  });

  it("上限を超える値は例外にする", () => {
    expect(() =>
      readAnswerTimeoutSeconds(String(MAX_ANSWER_TIMEOUT_SECONDS + 1)),
    ).toThrow(/2147483 以下/);
  });

  it("0・負の数・数でない値・無限大は例外にする", () => {
    for (const raw of ["0", "-1", "abc", "Infinity"]) {
      expect(() => readAnswerTimeoutSeconds(raw)).toThrow(/正の数/);
    }
  });
});
