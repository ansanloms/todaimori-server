import type { Logger } from "../logging/logging.ts";

// 出た行。
export interface LoggedLine {
  level: "info" | "error";
  msg: string;
  context: Record<string, unknown>;
}

// 出た行を覚える logger。文脈は開かずに渡された値のまま持つので、Error は Error のまま読める。
export function recordingLogger(): Logger & {
  lines: LoggedLine[];
  // level が error の行だけ。
  errors(): LoggedLine[];
} {
  const lines: LoggedLine[] = [];
  return {
    lines,
    errors: () => lines.filter((line) => line.level === "error"),
    info: (msg, context = {}) => lines.push({ level: "info", msg, context }),
    error: (msg, context = {}) => lines.push({ level: "error", msg, context }),
  };
}
