import type {
  CanUseTool,
  PermissionResult,
  PermissionUpdate,
} from "@anthropic-ai/claude-agent-sdk";
import * as v from "valibot";
import { silentLogger } from "../logging/logging.ts";
import type { Logger } from "../logging/logging.ts";
import { questionItemsSchema } from "../schemas/Question.ts";
import type { QuestionAnswer } from "../schemas/QuestionAnswer.ts";
import type { QuestionItem } from "../schemas/QuestionItem.ts";
import type {
  ApprovalAnswer,
  Ask,
  QuestionReply,
  QuestionRequest,
} from "./engine.ts";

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

// session が決まっていれば todaimori.engine.session.id を載せる。
function sessionAttributes(sessionId: () => string | undefined) {
  const session = sessionId();
  return session === undefined
    ? {}
    : { "todaimori.engine.session.id": session };
}

// canUseTool を作る。AskUserQuestion は質問、それ以外は承認として ask に問い合わせる。
// options.signal が abort されたら (close の後)、答えを待たずに deny を返す。中身は使われない。
// sessionId は、実行の session の ID を返す口。ログに載せる。session が決まる前は undefined を返してよい。
export function createCanUseTool(
  ask: Ask,
  logger: Logger = silentLogger,
  sessionId: () => string | undefined = () => undefined,
): CanUseTool {
  return async (toolName, input, options) => {
    const answered =
      toolName === "AskUserQuestion"
        ? askQuestion(ask, input, logger, sessionId)
        : askApproval(ask, toolName, input, options, logger, sessionId);
    let onAbort = () => {};
    const aborted = new Promise<PermissionResult>((resolve) => {
      onAbort = () => {
        // 質問 (AskUserQuestion) の中断には、承認の属性 (tool_name) を載せない。session の ID は載せる。
        if (toolName === "AskUserQuestion") {
          logger.debug(
            "中断したので質問の答えを待たずに断った。",
            sessionAttributes(sessionId),
          );
        } else {
          logger.debug("中断したので答えを待たずに断った。", {
            ...sessionAttributes(sessionId),
            "todaimori.approval.tool_name": toolName,
          });
        }
        resolve({ behavior: "deny", message: "実行を中断した。" });
      };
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
    decisionReason?: string;
  },
  logger: Logger,
  sessionId: () => string | undefined,
): Promise<PermissionResult> {
  // SDK が「常に許可」を出さないよう求めているときは、規則を付けない。
  const rules = options.suppressAlwaysAllowRule
    ? undefined
    : approvalRules(options.suggestions);
  // 「常に許可」が出なかった原因を切り分けるため、SDK が渡した材料を残す。
  logger.debug("SDK から承認の求めを受けた。", {
    ...sessionAttributes(sessionId),
    "todaimori.approval.tool_name": toolName,
    "todaimori.approval.suggestion_count": options.suggestions?.length ?? 0,
    "todaimori.approval.rule_count": rules?.length ?? 0,
    "todaimori.approval.suppress_always_allow_rule":
      options.suppressAlwaysAllowRule ?? false,
    ...(options.decisionReason === undefined || options.decisionReason === ""
      ? {}
      : { "todaimori.approval.decision_reason": options.decisionReason }),
  });
  const answer = await ask.approval({
    toolName,
    input,
    ...(options.description === undefined || options.description === ""
      ? {}
      : { description: options.description }),
    ...(rules === undefined ? {} : { rules }),
  });
  // 規則を出していないときの allowAlways は、規則を保存しない許可として写す。
  const mapped: ApprovalAnswer =
    options.suppressAlwaysAllowRule && answer.answer === "allowAlways"
      ? { answer: "allow" }
      : answer;
  if (mapped !== answer) {
    logger.debug("規則を出していないので allowAlways を allow として返した。", {
      ...sessionAttributes(sessionId),
      "todaimori.approval.tool_name": toolName,
    });
  }
  return toApprovalResult(mapped, input, options.suggestions);
}

async function askQuestion(
  ask: Ask,
  input: Record<string, unknown>,
  logger: Logger,
  sessionId: () => string | undefined,
): Promise<PermissionResult> {
  // input.questions を定義 (questionItemsSchema) の全体に当てて検査する。個数のほか、空の question や label 等も弾く。合わなければ質問を作らずに deny を返す。通ったら input.questions をそのまま流す。
  const result = v.safeParse(questionItemsSchema, input.questions);
  if (!result.success) {
    logger.warn(
      "AskUserQuestion の入力が定義に合わないので断った。",
      sessionAttributes(sessionId),
    );

    // 入力の中身が issue に入りうるので、debug にだけ残す。
    logger.debug("AskUserQuestion の入力が定義に合わないので断った理由。", {
      ...sessionAttributes(sessionId),
      err: new v.ValiError(result.issues),
    });
    return {
      behavior: "deny",
      message: `AskUserQuestion の入力が定義に合わない。\n${v.summarize(result.issues)}`,
    };
  }
  const request: QuestionRequest = {
    questions: input.questions as QuestionItem[],
  };
  return toQuestionResult(await ask.question(request), input, request);
}
