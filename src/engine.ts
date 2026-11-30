import { spawn } from "node:child_process";
import { deleteSession, query } from "@anthropic-ai/claude-agent-sdk";
import type {
  CanUseTool,
  EffortLevel,
  Options,
  PermissionResult,
  PermissionUpdate,
  SDKMessage,
  SpawnedProcess,
  SpawnOptions,
} from "@anthropic-ai/claude-agent-sdk";
import type * as v from "valibot";
import type { ConversationConfig } from "./schemas/ConversationConfig.ts";
import type { questionAnswerSchema } from "./schemas/QuestionAnswer.ts";
import type { questionItemSchema } from "./schemas/QuestionItem.ts";

export type QuestionItem = v.InferOutput<typeof questionItemSchema>;
export type QuestionAnswer = v.InferOutput<typeof questionAnswerSchema>;

// エンジンが流す出来事。SDK の語彙はこの外に出さない。
export type EngineEvent =
  | { type: "session"; sessionId: string }
  | { type: "text"; text: string };

// 実行が利用者に求める承認。rules は「今後は聞かない」で覚える規則の表示用の文字列で、無ければ覚えられない。
export type ApprovalRequest = {
  toolName: string;
  input: Record<string, unknown>;
  description?: string;
  rules?: string[];
};
// 承認への答え。理由の無い拒否は engine に返さない (呼び出し側が signal を abort して実行を終える)。
export type ApprovalAnswer =
  | { answer: "allow" }
  | { answer: "allowAlways" }
  | { answer: "deny"; comment: string };
// 実行が利用者に聞く質問。
export type QuestionRequest = { questions: QuestionItem[] };
// 質問への答え。answers は questions と同じ順序・同じ個数である。
export type QuestionReply =
  | { answer: "reply"; answers: QuestionAnswer[] }
  | { answer: "decline"; comment?: string };
// 実行が外へ問い合わせる callback。答えが返るまで実行は止まる。
export type Ask = {
  approval(request: ApprovalRequest): Promise<ApprovalAnswer>;
  question(request: QuestionRequest): Promise<QuestionReply>;
};

// AI の実行 1 回。失敗は throw で表す。
export interface Engine {
  // signal が abort されたら実行を中断する。中断は例外にせず、event の列が正常に終わる。
  // 承認と質問は ask で問い合わせる。中断した実行の問い合わせの答えは使われない。
  run(input: {
    text: string;
    config: ConversationConfig;
    sessionId?: string;
    signal: AbortSignal;
    ask: Ask;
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
// canUseTool は渡さない。run が足す。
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

// suggestions のうち、許可の規則を足すもの。
function allowRuleUpdates(suggestions: PermissionUpdate[] | undefined) {
  return (suggestions ?? []).flatMap((suggestion) =>
    suggestion.type === "addRules" && suggestion.behavior === "allow"
      ? [suggestion]
      : [],
  );
}

// 「今後は聞かない」で覚える規則の表示用の文字列。ruleContent が在れば `toolName(ruleContent)`、無ければ toolName。
// 1 つも無ければ undefined を返す。
export function approvalRules(
  suggestions: PermissionUpdate[] | undefined,
): string[] | undefined {
  const rules = allowRuleUpdates(suggestions).flatMap((suggestion) =>
    suggestion.rules.map((rule) =>
      rule.ruleContent === undefined
        ? rule.toolName
        : `${rule.toolName}(${rule.ruleContent})`,
    ),
  );
  return rules.length === 0 ? undefined : rules;
}

// 承認への答えを SDK の PermissionResult に写す。
// allowAlways は、許可の規則の suggestion を保存先 userSettings にして返す。設定用ディレクトリに残り、別の実行でも効く。
export function toApprovalResult(
  answer: ApprovalAnswer,
  input: Record<string, unknown>,
  suggestions: PermissionUpdate[] | undefined,
): PermissionResult {
  switch (answer.answer) {
    case "allow":
      return { behavior: "allow", updatedInput: input };
    case "allowAlways":
      return {
        behavior: "allow",
        updatedInput: input,
        updatedPermissions: allowRuleUpdates(suggestions).map((suggestion) => ({
          ...suggestion,
          destination: "userSettings" as const,
        })),
      };
    case "deny":
      return { behavior: "deny", message: answer.comment };
  }
}

// 質問の 1 つへの答えを、SDK が受ける文字列にする。選んだ label と自由入力を ", " で繋ぐ。
function answerText(answer: QuestionAnswer): string {
  return [
    ...(answer.labels ?? []),
    ...(answer.text === undefined ? [] : [answer.text]),
  ].join(", ");
}

// 質問への答えを SDK の PermissionResult に写す。answers は質問の文面をキーにする。
export function toQuestionResult(
  reply: QuestionReply,
  input: Record<string, unknown>,
  request: QuestionRequest,
): PermissionResult {
  if (reply.answer === "decline") {
    return {
      behavior: "deny",
      message:
        reply.comment === undefined
          ? "利用者は質問に答えるのを断った。"
          : `利用者は質問に答えるのを断った。理由: ${reply.comment}`,
    };
  }
  const answers: Record<string, string> = {};
  request.questions.forEach((item, index) => {
    const answer = reply.answers[index];
    if (answer !== undefined) {
      answers[item.question] = answerText(answer);
    }
  });
  return {
    behavior: "allow",
    updatedInput: { questions: input.questions, answers },
  };
}

// canUseTool を作る。AskUserQuestion は質問、それ以外は承認として ask に問い合わせる。
// options.signal が abort されたら (close の後)、答えを待たずに deny を返す。中身は使われない。
export function createCanUseTool(ask: Ask): CanUseTool {
  return async (toolName, input, options) => {
    const answered =
      toolName === "AskUserQuestion"
        ? askQuestion(ask, input)
        : askApproval(ask, toolName, input, options);
    let onAbort = () => {};
    const aborted = new Promise<PermissionResult>((resolve) => {
      onAbort = () =>
        resolve({ behavior: "deny", message: "実行を中断した。" });
      if (options.signal.aborted) {
        onAbort();
      } else {
        options.signal.addEventListener("abort", onAbort, { once: true });
      }
    });
    try {
      // race は両方の promise に handler を付けるので、負けた側の reject は未処理にならない。
      return await Promise.race([answered, aborted]);
    } finally {
      options.signal.removeEventListener("abort", onAbort);
    }
  };
}

async function askApproval(
  ask: Ask,
  toolName: string,
  input: Record<string, unknown>,
  options: {
    suggestions?: PermissionUpdate[];
    description?: string;
    suppressAlwaysAllowRule?: boolean;
  },
): Promise<PermissionResult> {
  // SDK が「常に許可」を出さないよう求めているときは、規則を付けない。
  const rules = options.suppressAlwaysAllowRule
    ? undefined
    : approvalRules(options.suggestions);
  const answer = await ask.approval({
    toolName,
    input,
    ...(options.description === undefined || options.description === ""
      ? {}
      : { description: options.description }),
    ...(rules === undefined ? {} : { rules }),
  });
  // 規則を出していないときの allowAlways は、規則を保存しない許可として写す。
  return toApprovalResult(
    options.suppressAlwaysAllowRule && answer.answer === "allowAlways"
      ? { answer: "allow" }
      : answer,
    input,
    options.suggestions,
  );
}

async function askQuestion(
  ask: Ask,
  input: Record<string, unknown>,
): Promise<PermissionResult> {
  // 形は検査せず、そのまま流す。
  const request: QuestionRequest = {
    questions: input.questions as QuestionItem[],
  };
  return toQuestionResult(await ask.question(request), input, request);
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
    async *run({ text, config, sessionId, signal, ask }) {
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
          canUseTool: createCanUseTool(ask),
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
