import { query } from "@anthropic-ai/claude-agent-sdk";
import type {
  EffortLevel,
  Options,
  SDKMessage,
} from "@anthropic-ai/claude-agent-sdk";
import type { ConversationConfig } from "./generated/types/index.ts";

// エンジンが流す出来事。SDK の語彙はこの外に出さない。
export type EngineEvent =
  | { type: "session"; sessionId: string }
  | { type: "text"; text: string };

// SDK が受ける effort の値。SDK は実行時の値として export していないので、ここに 1 か所だけ持つ。
// SDK の型 EffortLevel とずれたら型検査が落ちる。
// - 余計な値: satisfies が落とす。
// - 足りない値: 下の AssertNoMissingEffort が never にならず落ちる。
const EFFORT_LEVELS = [
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
] as const satisfies readonly EffortLevel[];
type AssertNoMissingEffort =
  Exclude<EffortLevel, (typeof EFFORT_LEVELS)[number]> extends never
    ? true
    : never;
const _assertNoMissingEffort: AssertNoMissingEffort = true;
void _assertNoMissingEffort;

// effort が SDK の受ける値か。大文字小文字は区別する。
export function isValidEffort(value: string): value is EffortLevel {
  return (EFFORT_LEVELS as readonly string[]).includes(value);
}

// AI の実行 1 回。失敗は throw で表す。
export interface Engine {
  run(input: {
    text: string;
    config: ConversationConfig;
    sessionId?: string;
  }): AsyncIterable<EngineEvent>;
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
    // effort の値は PUT の時点で isValidEffort が検査済みで、ここでは検査し直さない。
    // 保存済みの記録には検査をすり抜けた値がありうる。
    // model は検査しない。存在しない model は実行時の失敗になる。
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

// SDK を呼ぶ Engine。入力 1 件ごとに query を 1 回呼び、文脈は resume で引き継ぐ。
export function createClaudeEngine(deps: {
  cwd: string;
  configDir: string;
}): Engine {
  return {
    run({ text, config, sessionId }) {
      const messages = query({
        prompt: text,
        options: buildQueryOptions(deps, { config, sessionId }),
      });
      return toEngineEvents(messages, sessionId);
    },
  };
}
