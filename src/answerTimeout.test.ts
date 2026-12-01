import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_ANSWER_TIMEOUT_SECONDS,
  readAnswerTimeoutSeconds,
} from "./answerTimeout.ts";

describe("readAnswerTimeoutSeconds", () => {
  it("未設定と空文字は既定の 600 秒になる", () => {
    assert.equal(readAnswerTimeoutSeconds(undefined), 600);
    assert.equal(readAnswerTimeoutSeconds(""), 600);
  });

  it("空白だけの値も既定の 600 秒になる", () => {
    assert.equal(readAnswerTimeoutSeconds("  "), 600);
    assert.equal(readAnswerTimeoutSeconds("\t\n"), 600);
  });

  it("正の数はそのまま返す", () => {
    assert.equal(readAnswerTimeoutSeconds("30"), 30);
    assert.equal(readAnswerTimeoutSeconds("0.5"), 0.5);
  });

  it("上限ちょうどは受け付ける", () => {
    assert.equal(
      readAnswerTimeoutSeconds(String(MAX_ANSWER_TIMEOUT_SECONDS)),
      MAX_ANSWER_TIMEOUT_SECONDS,
    );
  });

  it("上限を超える値は例外にする", () => {
    assert.throws(
      () => readAnswerTimeoutSeconds(String(MAX_ANSWER_TIMEOUT_SECONDS + 1)),
      /2147483 以下/,
    );
  });

  it("0・負の数・数でない値・無限大は例外にする", () => {
    for (const raw of ["0", "-1", "abc", "Infinity"]) {
      assert.throws(() => readAnswerTimeoutSeconds(raw), /正の数/);
    }
  });
});
