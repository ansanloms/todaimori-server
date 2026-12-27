import { describe, it, expect } from "bun:test";
import { resolve } from "node:path";
import { loadConfig } from "./config.ts";

const defaults = {
  dataDir: "./data",
  workspaceDir: resolve("data/workspace"),
  claudeConfigDir: resolve("data/claude"),
  answerTimeoutMs: 600_000,
  logLevel: "INFO",
  port: 3000,
  hostname: "127.0.0.1",
} as const;

// run が投げた Error の message。
function messageOf(run: () => unknown): string {
  try {
    run();
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error("例外が出なかった。");
}

describe("loadConfig", () => {
  it("何も設定していなければ既定値になる", () => {
    expect(loadConfig({})).toStrictEqual(defaults);
  });

  it("空文字は既定値になる", () => {
    expect(
      loadConfig({
        TODAIMORI_DATA_DIR: "",
        TODAIMORI_WORKSPACE_DIR: "",
        TODAIMORI_CLAUDE_CONFIG_DIR: "",
        TODAIMORI_ANSWER_TIMEOUT_SECONDS: "",
        LOG_LEVEL: "",
        PORT: "",
        HOST: "",
      }),
    ).toStrictEqual(defaults);
  });

  it("各環境変数の値を反映する", () => {
    expect(
      loadConfig({
        TODAIMORI_DATA_DIR: "/srv/data",
        TODAIMORI_WORKSPACE_DIR: "ws",
        TODAIMORI_CLAUDE_CONFIG_DIR: "/srv/claude",
        TODAIMORI_ANSWER_TIMEOUT_SECONDS: "30",
        LOG_LEVEL: "debug",
        PORT: "8080",
        HOST: "0.0.0.0",
      }),
    ).toStrictEqual({
      dataDir: "/srv/data",
      workspaceDir: resolve("ws"),
      claudeConfigDir: "/srv/claude",
      answerTimeoutMs: 30_000,
      logLevel: "DEBUG",
      port: 8080,
      hostname: "0.0.0.0",
    });
  });

  it("workspace とエンジンの設定の置き場の既定は、データ用ディレクトリの下になる", () => {
    const config = loadConfig({ TODAIMORI_DATA_DIR: "/srv/data" });
    expect(config.workspaceDir).toBe("/srv/data/workspace");
    expect(config.claudeConfigDir).toBe("/srv/data/claude");
  });

  it("PORT は 0 と 65535 を受け付ける", () => {
    expect(loadConfig({ PORT: "0" }).port).toBe(0);
    expect(loadConfig({ PORT: "65535" }).port).toBe(65535);
  });

  it("整数でない・範囲外の PORT は例外にする", () => {
    for (const PORT of ["abc", "  ", "3000.5", "-1", "65536", "Infinity"]) {
      expect(() => loadConfig({ PORT }), JSON.stringify(PORT)).toThrow(
        /PORT は 0 から 65535 の整数/,
      );
    }
  });

  it("例外の文面は変数名を含み、受け取った値を含まない", () => {
    for (const name of [
      "TODAIMORI_ANSWER_TIMEOUT_SECONDS",
      "LOG_LEVEL",
      "PORT",
    ]) {
      const message = messageOf(() => loadConfig({ [name]: "secret-value" }));
      expect(message).toContain(name);
      expect(message).not.toContain("secret-value");
    }
  });
});
