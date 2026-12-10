import { randomUUID } from "node:crypto";
import { deleteSession, query } from "@anthropic-ai/claude-agent-sdk";
import type {
  EffortLevel,
  Options,
  SDKMessage,
  SDKUserMessage,
} from "@anthropic-ai/claude-agent-sdk";
import { silentLogger } from "../logging/logging.ts";
import type { Logger } from "../logging/logging.ts";
import type { ConversationConfig } from "../schemas/ConversationConfig.ts";
import type { QuestionAnswer } from "../schemas/QuestionAnswer.ts";
import type { QuestionItem } from "../schemas/QuestionItem.ts";
import { createCanUseTool } from "./canUseTool.ts";

// エンジンが流す出来事。SDK の語彙はこの外に出さない。
export type EngineEvent =
  | { type: "session"; sessionId: string }
  | { type: "delta"; messageId: string; text: string }
  | { type: "text"; messageId: string; text: string };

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
  // files は入力に添えた画像と PDF。mediaType が application/pdf なら PDF、それ以外は画像として渡す。
  run(input: {
    text: string;
    files?: readonly { mediaType: string; data: string }[];
    // true なら利用者の発言ではない入力として渡す。SDK が本文の先頭に利用者の入力ではない旨の注記を付ける。
    synthetic?: boolean;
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
// - subagent の外の stream_event について、text block の text_delta を delta として出す。text block ごとに ID を振る。
// - subagent の外で error を持たない assistant message について、空でない text block を 1 つずつ text として出す。
//   text の messageId は、同じ text block の delta の ID と同じである。
//   SDK が assistant message を block ごとに出すか message 単位で出すかに依らないよう、
//   ID は text block の開始順に待ち行列へ積み、完成した text block が content の順に先頭から取る。
//   stream_event が無ければ待ち行列は空で、ID は text ごとに新しく振る。
// - result が失敗なら、stream を最後まで回してから throw する。
//   SDK は error の result の後にも throw するので、そのときはその throw が先に抜ける。
// - subagent の外で error を持つ assistant message があった実行は、その文を出さない。
//   result が失敗を報告していなくても、最後まで回してから失敗として throw する。
//   result が失敗を報告していれば、そちらの失敗だけを throw する (2 回数えない)。
// result が来たら、logger に debug で残す (SDK の message 1 件ごとには出さない)。
export async function* toEngineEvents(
  messages: AsyncIterable<SDKMessage>,
  previousSessionId?: string,
  logger: Logger = silentLogger,
): AsyncGenerator<EngineEvent> {
  let sessionId = previousSessionId;
  let failure: Error | undefined;
  let assistantError: string | undefined;
  // delta に振った ID のうち、完成した text block がまだ取っていないもの。message_start で空にする。
  let pendingIds: string[] = [];
  // いま流れている message の text block の index と、その ID。
  let blockIds = new Map<number, string>();
  for await (const message of messages) {
    const messageSessionId =
      "session_id" in message ? message.session_id : undefined;
    if (messageSessionId !== undefined && messageSessionId !== sessionId) {
      sessionId = messageSessionId;
      yield { type: "session", sessionId };
    }
    if (
      message.type === "stream_event" &&
      message.parent_tool_use_id === null
    ) {
      const event = message.event;
      if (event.type === "message_start") {
        pendingIds = [];
        blockIds = new Map();
      } else if (
        event.type === "content_block_start" &&
        event.content_block.type === "text"
      ) {
        const id = randomUUID();
        pendingIds.push(id);
        blockIds.set(event.index, id);
      } else if (
        event.type === "content_block_delta" &&
        event.delta.type === "text_delta" &&
        event.delta.text !== ""
      ) {
        const id = blockIds.get(event.index);
        if (id !== undefined) {
          yield { type: "delta", messageId: id, text: event.delta.text };
        }
      }
    }
    // error を持つ assistant message の文は、失敗の原因を含むので出さず、実行の失敗として覚える。
    if (message.type === "assistant" && message.parent_tool_use_id === null) {
      if (message.error !== undefined) {
        assistantError ??= message.error;
        continue;
      }
      for (const block of message.message.content) {
        if (block.type !== "text") {
          continue;
        }
        // 空の text block も ID を 1 つ取って捨てる。
        const messageId = pendingIds.shift() ?? randomUUID();
        if (block.text !== "") {
          yield { type: "text", messageId, text: block.text };
        }
      }
    }
    if (message.type === "result") {
      logger.debug("SDK の実行が終わった。", {
        "todaimori.engine.result.subtype": message.subtype,
        "todaimori.engine.result.num_turns": message.num_turns,
        "todaimori.engine.result.duration_ms": message.duration_ms,
        "todaimori.engine.result.is_error": message.is_error,
      });
      // success でも is_error が true なら、API の失敗で終わった実行である。
      if (message.subtype !== "success") {
        failure = new Error(
          `実行が失敗した: ${message.subtype}: ${message.errors.join(", ")}`,
        );
      } else if (message.is_error) {
        // 文に載せるのは固定の値の terminal_reason と api_error_status だけにする。
        // result は応答の文が入りうるので、例外の文に埋めない (#167)。
        failure = new Error(
          `実行が失敗した: ${message.terminal_reason ?? "不明"} (status: ${message.api_error_status ?? "なし"})`,
        );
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
    // text が完成する前の断片を stream_event で受け、delta として流す。
    includePartialMessages: true,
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
    // user は設定用ディレクトリを読む (覚えた許可の規則が在る)。
    // project は cwd である workspace の CLAUDE.md と .claude/ (rules・skills・settings.json) を読む。
    settingSources: ["user", "project"],
    // 省くと SDK は settings の permissions.defaultMode か auto を選ぶので、無ければ default を明示する。
    permissionMode: config.permissionMode ?? "default",
    // bypassPermissions は、この項目が無いと SDK が受け付けない。
    ...(config.permissionMode === "bypassPermissions"
      ? { allowDangerouslySkipPermissions: true }
      : {}),
    env: { ...process.env, CLAUDE_CONFIG_DIR: deps.configDir },
  };
}

// files があるか synthetic のときの prompt。file の block を先に、本文を最後に並べた user message 1 件を流して終わる。
// mediaType は検査せず、受けた文字列をそのまま渡す (対応外の扱いは server では定めない。AI が読めなかった旨を応答で伝えることがある)。
async function* userMessageOf(
  text: string,
  files: readonly { mediaType: string; data: string }[],
  synthetic: boolean,
): AsyncGenerator<SDKUserMessage> {
  const blocks = files.map(({ mediaType, data }) =>
    mediaType === "application/pdf"
      ? ({
          type: "document",
          source: { type: "base64", media_type: "application/pdf", data },
        } as const)
      : ({
          type: "image",
          source: {
            type: "base64",
            media_type: mediaType as "image/png",
            data,
          },
        } as const),
  );
  yield {
    type: "user",
    message: { role: "user", content: [...blocks, { type: "text", text }] },
    parent_tool_use_id: null,
    ...(synthetic ? { isSynthetic: true as const } : {}),
  };
}

// SDK を呼ぶ Engine。入力 1 件ごとに query を 1 回呼び、文脈は resume で引き継ぐ。
export function createClaudeEngine(deps: {
  cwd: string;
  configDir: string;
  logger: Logger;
}): Engine {
  const { logger } = deps;
  // deleteSession は呼んだ process 自身の env を読み、query の options.env は効かない。
  // 実行が書いた session の置き場と同じ場所を指すように、process の env にも設定する。
  process.env.CLAUDE_CONFIG_DIR = deps.configDir;
  return {
    async *run({
      text,
      files = [],
      synthetic,
      config,
      sessionId,
      signal,
      ask,
    }) {
      // 実行の session の ID。新しい session は、最初の message で決まる。
      let currentSessionId = sessionId;
      const messages = query({
        prompt:
          files.length === 0 && synthetic !== true
            ? text
            : userMessageOf(text, files, synthetic === true),
        options: {
          ...buildQueryOptions(deps, { config, sessionId }),
          canUseTool: createCanUseTool(ask, logger, () => currentSessionId),
        },
      });
      logger.debug("SDK の実行を始めた。", {
        "todaimori.engine.session.id": sessionId,
        "todaimori.conversation.model": config.model,
        "todaimori.input.file_count": files.length,
      });
      // close の後、SDK の列は例外も result も出さずに正常に終わる。
      // その時点で子 process が 1〜2 秒生きていることがあるが、待たない。
      const close = () => {
        logger.debug("中断したので SDK の列を閉じた。", {
          "todaimori.engine.session.id": sessionId,
        });
        messages.close();
      };
      if (signal.aborted) {
        close();
      } else {
        signal.addEventListener("abort", close, { once: true });
      }
      try {
        for await (const event of toEngineEvents(messages, sessionId, logger)) {
          if (event.type === "session") {
            currentSessionId = event.sessionId;
          }
          yield event;
        }
      } finally {
        signal.removeEventListener("abort", close);
      }
    },
    forget(sessionId) {
      return deleteSession(sessionId, { dir: deps.cwd });
    },
  };
}
