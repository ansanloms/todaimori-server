import { spawn } from "node:child_process";
import { deleteSession, query } from "@anthropic-ai/claude-agent-sdk";
import type {
  EffortLevel,
  Options,
  SDKMessage,
  SpawnedProcess,
  SpawnOptions,
} from "@anthropic-ai/claude-agent-sdk";
import type { ConversationConfig } from "./schemas/ConversationConfig.ts";

// エンジンが流す出来事。SDK の語彙はこの外に出さない。
export type EngineEvent =
  | { type: "session"; sessionId: string }
  | { type: "text"; text: string };

// AI の実行 1 回。失敗は throw で表す。
export interface Engine {
  // signal が abort されたら実行を中断する。中断は例外にせず、event の列が正常に終わる。
  run(input: {
    text: string;
    config: ConversationConfig;
    sessionId?: string;
    signal: AbortSignal;
  }): AsyncIterable<EngineEvent>;
  // session を消す。失敗は throw する。
  forget(sessionId: string): Promise<void>;
}

// SDK の message の列を EngineEvent に写す。
// - session_id が前と違えば session を出す (previousSessionId が最初の「前」)。
// - subagent の外で error を持たない assistant message について、空でない text block を 1 つずつ text として出す。
// - result が失敗なら、stream を最後まで回してから throw する。
//   SDK は error の result の後にも throw するので、そのときはその throw が先に抜ける。
// - subagent の外で error を持つ assistant message があった実行は、その文を出さない。
//   result が失敗を報告していなくても、最後まで回してから失敗として throw する。
//   result が失敗を報告していれば、そちらの失敗だけを throw する (2 回数えない)。
export async function* toEngineEvents(
  messages: AsyncIterable<SDKMessage>,
  previousSessionId?: string,
): AsyncGenerator<EngineEvent> {
  let sessionId = previousSessionId;
  let failure: Error | undefined;
  let assistantError: string | undefined;
  for await (const message of messages) {
    const messageSessionId =
      "session_id" in message ? message.session_id : undefined;
    if (messageSessionId !== undefined && messageSessionId !== sessionId) {
      sessionId = messageSessionId;
      yield { type: "session", sessionId };
    }
    // error を持つ assistant message の文は、失敗の原因を含むので出さず、実行の失敗として覚える。
    if (message.type === "assistant" && message.parent_tool_use_id === null) {
      if (message.error !== undefined) {
        assistantError ??= message.error;
        continue;
      }
      for (const block of message.message.content) {
        if (block.type === "text" && block.text !== "") {
          yield { type: "text", text: block.text };
        }
      }
    }
    if (message.type === "result") {
      // success でも is_error が true なら、API の失敗で終わった実行である。
      if (message.subtype !== "success") {
        failure = new Error(
          `実行が失敗した: ${message.subtype}: ${message.errors.join(", ")}`,
        );
      } else if (message.is_error) {
        failure = new Error(`実行が失敗した: ${message.result}`);
      }
    }
  }
  if (failure !== undefined) {
    throw failure;
  }
  if (assistantError !== undefined) {
    throw new Error(
      `実行が失敗した: assistant message の error: ${assistantError}`,
    );
  }
}

// query に渡す options を組み立てる。query は呼ばない。
// canUseTool は渡さない。承認が要る tool は拒否される。
export function buildQueryOptions(
  deps: { cwd: string; configDir: string },
  input: { config: ConversationConfig; sessionId?: string },
): Options {
  const { config, sessionId } = input;
  return {
    cwd: deps.cwd,
    ...(sessionId === undefined ? {} : { resume: sessionId }),
    model: config.model,
    // effort の値は検査しない。SDK は effort を検証せずに渡し、受けない値 (例: turbo) でも失敗せずに実行される。
    // model も検査しない。存在しない model は実行時の失敗になる。
    effort: config.effort as EffortLevel,
    // 土台は常に claude_code の preset にし、config.systemPrompt があれば後ろに足す。
    // snapshot を切り、設定の置き換えを次の実行から効かせる。
    systemPrompt: {
      type: "preset",
      preset: "claude_code",
      snapshot: false,
      ...(config.systemPrompt === undefined
        ? {}
        : { append: config.systemPrompt }),
    },
    settingSources: ["user"],
    permissionMode: "default",
    env: { ...process.env, CLAUDE_CONFIG_DIR: deps.configDir },
  };
}

// 子 process の終了を待つ promise。exit で解ける。
// error で解けるのは、spawn 自体が失敗した場合 (pid が無い) に限る。
// pid が在る子の error は、SDK が猶予の後に signal を abort したときの AbortError など、子がまだ生きている場合がある。
export function exitOf(child: {
  pid?: number;
  once(event: "exit" | "error", listener: () => void): unknown;
}): Promise<void> {
  return new Promise<void>((resolve) => {
    child.once("exit", () => resolve());
    child.once("error", () => {
      if (child.pid === undefined) {
        resolve();
      }
    });
  });
}

// SDK を呼ぶ Engine。入力 1 件ごとに query を 1 回呼び、文脈は resume で引き継ぐ。
export function createClaudeEngine(deps: {
  cwd: string;
  configDir: string;
}): Engine {
  // deleteSession は呼んだ process 自身の env を読み、query の options.env は効かない。
  // 実行が書いた session の置き場と同じ場所を指すように、process の env にも設定する。
  process.env.CLAUDE_CONFIG_DIR = deps.configDir;
  return {
    async *run({ text, config, sessionId, signal }) {
      // 子 process の終了を待てるように、spawn を自前で行う。
      let exited: Promise<void> | undefined;
      const spawnClaudeCodeProcess = (
        options: SpawnOptions,
      ): SpawnedProcess => {
        const child = spawn(options.command, options.args, {
          cwd: options.cwd,
          env: options.env,
          signal: options.signal,
          // SDK は close の猶予の後に signal を abort する。そのとき Node が送る signal を SIGKILL にし、
          // SIGTERM を無視する子でも終了待ちが SDK の猶予で頭打ちになるようにする。
          killSignal: "SIGKILL",
          stdio: ["pipe", "pipe", "inherit"],
        });
        exited = exitOf(child);
        return child;
      };
      const messages = query({
        prompt: text,
        options: {
          ...buildQueryOptions(deps, { config, sessionId }),
          spawnClaudeCodeProcess,
        },
      });
      // close の後、SDK の列は例外も result も出さずに正常に終わる。
      const close = () => messages.close();
      if (signal.aborted) {
        close();
      } else {
        signal.addEventListener("abort", close, { once: true });
      }
      try {
        yield* toEngineEvents(messages, sessionId);
      } finally {
        signal.removeEventListener("abort", close);
        // close の後、列が終わっても子 process が残ることがある。中断した実行に限り、
        // どの出方 (正常終了・throw・呼び出し側の離脱) でも終わるのを待つ。
        if (signal.aborted && exited !== undefined) {
          await exited;
        }
      }
    },
    forget(sessionId) {
      return deleteSession(sessionId, { dir: deps.cwd });
    },
  };
}
