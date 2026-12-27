import type { Engine } from "../engine/engine.ts";

// 中断されるまで待つ。
export function aborted(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
    } else {
      signal.addEventListener("abort", () => resolve(), { once: true });
    }
  });
}

// run に届いた入力を runs に記録する偽の Engine。
export function fakeEngine(
  run: Engine["run"],
  forget: Engine["forget"] = async () => {},
) {
  const runs: Parameters<Engine["run"]>[0][] = [];
  const engine: Engine = {
    run(input) {
      runs.push(input);
      return run(input);
    },
    forget,
  };
  return { engine, runs };
}
