import assert from "node:assert/strict";
import { test } from "node:test";
import type { PermissionUpdate } from "@anthropic-ai/claude-agent-sdk";
import {
  approvalRules,
  createCanUseTool,
  toApprovalResult,
  toQuestionResult,
} from "./canUseTool.ts";
import type { QuestionItem } from "../schemas/QuestionItem.ts";
import { recordingLogger } from "../testing/logger.ts";
import type { Ask } from "./engine.ts";

const bashSuggestions: PermissionUpdate[] = [
  {
    type: "addRules",
    rules: [{ toolName: "Bash", ruleContent: "mkdir -p t4dir" }],
    behavior: "allow",
    destination: "localSettings",
  },
  { type: "addDirectories", directories: ["/x"], destination: "session" },
  { type: "setMode", mode: "acceptEdits", destination: "session" },
];

test("approvalRules: allow の addRules だけを、ruleContent が在れば toolName(ruleContent)、無ければ toolName にする", () => {
  assert.deepEqual(approvalRules(bashSuggestions), ["Bash(mkdir -p t4dir)"]);
  assert.deepEqual(
    approvalRules([
      {
        type: "addRules",
        rules: [
          { toolName: "WebFetch" },
          { toolName: "Read", ruleContent: "a" },
        ],
        behavior: "allow",
        destination: "session",
      },
      {
        type: "addRules",
        rules: [{ toolName: "Bash", ruleContent: "rm" }],
        behavior: "deny",
        destination: "session",
      },
    ]),
    ["WebFetch", "Read(a)"],
  );
});

test("approvalRules: addRules の allow が無ければ undefined を返す", () => {
  assert.equal(approvalRules(undefined), undefined);
  assert.equal(approvalRules([]), undefined);
  assert.equal(
    approvalRules([
      { type: "setMode", mode: "acceptEdits", destination: "session" },
    ]),
    undefined,
  );
});

test("toApprovalResult: allow は入力のまま許可する", () => {
  const input = { command: "ls" };
  assert.deepEqual(
    toApprovalResult({ answer: "allow" }, input, bashSuggestions),
    {
      behavior: "allow",
      updatedInput: input,
    },
  );
});

test("toApprovalResult: allowAlways は addRules の allow を userSettings に書き換えて返す", () => {
  const input = { command: "mkdir -p t4dir" };
  assert.deepEqual(
    toApprovalResult({ answer: "allowAlways" }, input, bashSuggestions),
    {
      behavior: "allow",
      updatedInput: input,
      updatedPermissions: [
        {
          type: "addRules",
          rules: [{ toolName: "Bash", ruleContent: "mkdir -p t4dir" }],
          behavior: "allow",
          destination: "userSettings",
        },
      ],
    },
  );
});

test("toApprovalResult: deny は理由を message にし、interrupt を付けない", () => {
  const result = toApprovalResult(
    { answer: "deny", comment: "だめ" },
    {},
    undefined,
  );

  assert.deepEqual(result, { behavior: "deny", message: "だめ" });
});

const item: QuestionItem = {
  question: "どちらか。",
  header: "選択",
  options: [
    { label: "a", description: "A" },
    { label: "b", description: "B" },
  ],
  multiSelect: true,
};
const item2: QuestionItem = {
  ...item,
  question: "もう 1 つ。",
  multiSelect: false,
};

test("toQuestionResult: reply は質問の文面をキーに、labels と text を ', ' で繋いだ文字列にする", () => {
  const input = { questions: [item, item2] };

  assert.deepEqual(
    toQuestionResult(
      {
        answer: "reply",
        answers: [{ labels: ["a", "b"], text: "他" }, { text: "自由" }],
      },
      input,
      { questions: [item, item2] },
    ),
    {
      behavior: "allow",
      updatedInput: {
        questions: input.questions,
        answers: { "どちらか。": "a, b, 他", "もう 1 つ。": "自由" },
      },
    },
  );
});

test("toQuestionResult: decline は断りの文を deny にし、comment が在れば理由を続ける", () => {
  const request = { questions: [item] };

  assert.deepEqual(toQuestionResult({ answer: "decline" }, {}, request), {
    behavior: "deny",
    message: "利用者は質問に答えるのを断った。",
  });
  assert.deepEqual(
    toQuestionResult({ answer: "decline", comment: "不要" }, {}, request),
    {
      behavior: "deny",
      message: "利用者は質問に答えるのを断った。理由: 不要",
    },
  );
});

function canUseToolOptions(signal = new AbortController().signal) {
  return { signal, toolUseID: "t", requestId: "r" };
}

test("createCanUseTool: AskUserQuestion 以外は承認として問い合わせ、description と rules を渡す", async () => {
  const requests: unknown[] = [];
  const ask: Ask = {
    approval: async (request) => {
      requests.push(request);
      return { answer: "allowAlways" };
    },
    question: async () => {
      throw new Error("使わない。");
    },
  };

  const result = await createCanUseTool(ask)(
    "Bash",
    { command: "mkdir -p t4dir" },
    {
      ...canUseToolOptions(),
      suggestions: bashSuggestions,
      description: "作る",
    },
  );

  assert.deepEqual(requests, [
    {
      toolName: "Bash",
      input: { command: "mkdir -p t4dir" },
      description: "作る",
      rules: ["Bash(mkdir -p t4dir)"],
    },
  ]);
  assert.deepEqual(result, {
    behavior: "allow",
    updatedInput: { command: "mkdir -p t4dir" },
    updatedPermissions: [
      {
        type: "addRules",
        rules: [{ toolName: "Bash", ruleContent: "mkdir -p t4dir" }],
        behavior: "allow",
        destination: "userSettings",
      },
    ],
  });
});

test("createCanUseTool: suppressAlwaysAllowRule が true なら rules を付けない", async () => {
  const requests: unknown[] = [];
  const ask: Ask = {
    approval: async (request) => {
      requests.push(request);
      return { answer: "allow" };
    },
    question: async () => {
      throw new Error("使わない。");
    },
  };

  await createCanUseTool(ask)(
    "Bash",
    { command: "mkdir -p t4dir" },
    {
      ...canUseToolOptions(),
      suggestions: bashSuggestions,
      suppressAlwaysAllowRule: true,
    },
  );

  assert.deepEqual(requests, [
    { toolName: "Bash", input: { command: "mkdir -p t4dir" } },
  ]);
});

test("createCanUseTool: suppressAlwaysAllowRule が true なら allowAlways でも規則を保存しない", async () => {
  const ask: Ask = {
    approval: async () => ({ answer: "allowAlways" }),
    question: async () => {
      throw new Error("使わない。");
    },
  };

  const result = await createCanUseTool(ask)(
    "Bash",
    { command: "mkdir -p t4dir" },
    {
      ...canUseToolOptions(),
      suggestions: bashSuggestions,
      suppressAlwaysAllowRule: true,
    },
  );

  assert.deepEqual(result, {
    behavior: "allow",
    updatedInput: { command: "mkdir -p t4dir" },
  });
});

test("createCanUseTool: suppressAlwaysAllowRule が true でも deny は deny のまま返す", async () => {
  const ask: Ask = {
    approval: async () => ({ answer: "deny", comment: "だめ" }),
    question: async () => {
      throw new Error("使わない。");
    },
  };

  const result = await createCanUseTool(ask)(
    "Bash",
    { command: "mkdir -p t4dir" },
    {
      ...canUseToolOptions(),
      suggestions: bashSuggestions,
      suppressAlwaysAllowRule: true,
    },
  );

  assert.deepEqual(result, { behavior: "deny", message: "だめ" });
});

test("createCanUseTool: 空の description と、規則の無い suggestions は項目にしない", async () => {
  const requests: unknown[] = [];
  const ask: Ask = {
    approval: async (request) => {
      requests.push(request);
      return { answer: "allow" };
    },
    question: async () => {
      throw new Error("使わない。");
    },
  };

  await createCanUseTool(ask)(
    "Write",
    { file_path: "a" },
    {
      ...canUseToolOptions(),
      description: "",
      suggestions: [
        { type: "setMode", mode: "acceptEdits", destination: "session" },
      ],
    },
  );

  assert.deepEqual(requests, [
    { toolName: "Write", input: { file_path: "a" } },
  ]);
});

test("createCanUseTool: AskUserQuestion は、質問と選択肢の個数が範囲外なら deny を返し、質問を作らない", async () => {
  const make = (n: number, optionCount = 2) =>
    Array.from({ length: n }, (_, i) => ({
      question: `q${i}`,
      header: "h",
      options: Array.from({ length: optionCount }, (_, k) => ({
        label: `l${k}`,
        description: "d",
      })),
      multiSelect: false,
    }));
  const inputs: Record<string, unknown>[] = [
    {},
    { questions: [] },
    { questions: make(5) },
    { questions: make(1, 1) },
    { questions: make(1, 5) },
  ];
  let called = 0;
  const ask: Ask = {
    approval: async () => {
      throw new Error("使わない。");
    },
    question: async () => {
      called += 1;
      return { answer: "reply", answers: [{ text: "x" }] };
    },
  };

  for (const input of inputs) {
    const result = await createCanUseTool(ask)(
      "AskUserQuestion",
      input,
      canUseToolOptions(),
    );
    assert.ok(result?.behavior === "deny");
    assert.ok(
      result.message.startsWith("AskUserQuestion の入力が定義に合わない。"),
    );
  }
  assert.equal(called, 0);
});

test("createCanUseTool: AskUserQuestion は、範囲の端 (4 問・各 4 選択肢) を通し、header の長さは検査しない", async () => {
  const requests: unknown[] = [];
  const questions = Array.from({ length: 4 }, (_, i) => ({
    question: `q${i}`,
    header: "とても長い見出しの文字列",
    options: Array.from({ length: 4 }, (_, k) => ({
      label: `l${k}`,
      description: "d",
    })),
    multiSelect: false,
  }));
  const ask: Ask = {
    approval: async () => {
      throw new Error("使わない。");
    },
    question: async (request) => {
      requests.push(request);
      return { answer: "reply", answers: [{ text: "x" }] };
    },
  };

  const result = await createCanUseTool(ask)(
    "AskUserQuestion",
    { questions },
    canUseToolOptions(),
  );

  assert.deepEqual(requests, [{ questions }]);
  assert.ok(result?.behavior === "allow");
  assert.deepEqual(result.updatedInput?.questions, questions);
});

test("createCanUseTool: signal が abort されたら、答えを待たずに deny を返し、後の reject は未処理にならない", async () => {
  const controller = new AbortController();
  let reject: (err: Error) => void = () => {};
  const ask: Ask = {
    approval: () =>
      new Promise((_, rej) => {
        reject = rej;
      }),
    question: async () => {
      throw new Error("使わない。");
    },
  };
  const pending = createCanUseTool(ask)(
    "Bash",
    {},
    canUseToolOptions(controller.signal),
  );

  controller.abort();

  assert.equal((await pending)?.behavior, "deny");
  const unhandled: unknown[] = [];
  const onUnhandled = (reason: unknown) => unhandled.push(reason);
  process.on("unhandledRejection", onUnhandled);
  try {
    reject(new Error("遅れた失敗"));
    await new Promise((resolve) => setImmediate(resolve));
  } finally {
    process.off("unhandledRejection", onUnhandled);
  }
  assert.deepEqual(unhandled, []);
});

test("createCanUseTool: 既に abort されていれば、すぐ deny を返す", async () => {
  const controller = new AbortController();
  controller.abort();
  const ask: Ask = {
    approval: () => new Promise(() => {}),
    question: () => new Promise(() => {}),
  };

  const result = await createCanUseTool(ask)(
    "AskUserQuestion",
    { questions: [] },
    canUseToolOptions(controller.signal),
  );

  assert.equal(result?.behavior, "deny");
});

test("createCanUseTool: 入力が定義に合わなければ warn で断り、理由は debug にだけ載せる", async () => {
  const logger = recordingLogger();
  const ask: Ask = {
    approval: async () => {
      throw new Error("使わない。");
    },
    question: async () => {
      throw new Error("使わない。");
    },
  };

  await createCanUseTool(ask, logger, () => "session-1")(
    "AskUserQuestion",
    { questions: [] },
    canUseToolOptions(),
  );

  assert.deepEqual(
    logger.lines.map((line) => [line.level, line.msg]),
    [
      ["warn", "AskUserQuestion の入力が定義に合わないので断った。"],
      ["debug", "AskUserQuestion の入力が定義に合わないので断った理由。"],
    ],
  );
  assert.deepEqual(logger.lines[0]?.context, {
    "todaimori.engine.session.id": "session-1",
  });
  assert.equal(
    logger.lines[1]?.context["todaimori.engine.session.id"],
    "session-1",
  );
  assert.ok(logger.lines[1]?.context.err instanceof Error);
});

test("createCanUseTool: 規則を出していない allowAlways を allow に写したことと、中断で断ったことを debug で出す", async () => {
  const logger = recordingLogger();
  const ask: Ask = {
    approval: async () => ({ answer: "allowAlways" }),
    question: async () => {
      throw new Error("使わない。");
    },
  };
  await createCanUseTool(ask, logger)(
    "Bash",
    { command: "ls" },
    { ...canUseToolOptions(), suppressAlwaysAllowRule: true },
  );

  const controller = new AbortController();
  controller.abort();
  await createCanUseTool(ask, logger)(
    "Bash",
    { command: "ls" },
    {
      ...canUseToolOptions(),
      signal: controller.signal,
    },
  );

  const debugs = logger.linesOf("debug");
  assert.ok(
    debugs.some(
      (line) =>
        line.msg ===
          "規則を出していないので allowAlways を allow として返した。" &&
        line.context["todaimori.approval.tool_name"] === "Bash",
    ),
  );
  assert.ok(
    debugs.some(
      (line) =>
        line.msg === "中断したので答えを待たずに断った。" &&
        line.context["todaimori.approval.tool_name"] === "Bash",
    ),
  );
});

test("createCanUseTool: session が決まっていれば、規則の写しと承認・質問の中断の行にも session の ID を載せる", async () => {
  const logger = recordingLogger();
  const ask: Ask = {
    approval: async () => ({ answer: "allowAlways" }),
    question: () => new Promise(() => {}),
  };
  const canUseTool = createCanUseTool(ask, logger, () => "session-1");
  await canUseTool(
    "Bash",
    { command: "ls" },
    { ...canUseToolOptions(), suppressAlwaysAllowRule: true },
  );

  const controller = new AbortController();
  controller.abort();
  const aborted = { ...canUseToolOptions(), signal: controller.signal };
  await canUseTool("Bash", { command: "ls" }, aborted);
  await canUseTool("AskUserQuestion", { questions: [] }, aborted);

  const sessionOf = (msg: string) =>
    logger.linesOf("debug").find((line) => line.msg === msg)?.context[
      "todaimori.engine.session.id"
    ];
  assert.equal(
    sessionOf("規則を出していないので allowAlways を allow として返した。"),
    "session-1",
  );
  assert.equal(sessionOf("中断したので答えを待たずに断った。"), "session-1");
  assert.equal(
    sessionOf("中断したので質問の答えを待たずに断った。"),
    "session-1",
  );
});

test("createCanUseTool: 承認を求めるとき、SDK が渡した材料を debug で出す", async () => {
  const logger = recordingLogger();
  const ask: Ask = {
    approval: async () => ({ answer: "allow" }),
    question: async () => {
      throw new Error("使わない。");
    },
  };
  const received = (): Record<string, unknown>[] =>
    logger
      .linesOf("debug")
      .filter((line) => line.msg === "SDK から承認の求めを受けた。")
      .map((line) => line.context);

  await createCanUseTool(ask, logger)(
    "Bash",
    { command: "ls" },
    {
      ...canUseToolOptions(),
      suggestions: [
        {
          type: "addRules",
          rules: [{ toolName: "Bash", ruleContent: "ls:*" }],
          behavior: "allow",
          destination: "session",
        },
        { type: "setMode", mode: "acceptEdits", destination: "session" },
      ],
      decisionReason: "理由",
    },
  );
  assert.deepEqual(received(), [
    {
      "todaimori.approval.tool_name": "Bash",
      "todaimori.approval.suggestion_count": 2,
      "todaimori.approval.rule_count": 1,
      "todaimori.approval.suppress_always_allow_rule": false,
      "todaimori.approval.decision_reason": "理由",
    },
  ]);

  await createCanUseTool(ask, logger)(
    "Bash",
    { command: "ls" },
    {
      ...canUseToolOptions(),
      suppressAlwaysAllowRule: true,
      suggestions: [
        {
          type: "addRules",
          rules: [{ toolName: "Bash", ruleContent: "ls:*" }],
          behavior: "allow",
          destination: "session",
        },
      ],
      decisionReason: "",
    },
  );
  assert.deepEqual(received()[1], {
    "todaimori.approval.tool_name": "Bash",
    "todaimori.approval.suggestion_count": 1,
    "todaimori.approval.rule_count": 0,
    "todaimori.approval.suppress_always_allow_rule": true,
  });

  await createCanUseTool(ask, logger, () => "session-1")(
    "Bash",
    { command: "ls" },
    canUseToolOptions(),
  );
  assert.equal(received()[2]["todaimori.engine.session.id"], "session-1");
  assert.equal("todaimori.engine.session.id" in received()[0], false);
});

test("createCanUseTool: 質問の中断には、承認の属性を載せない", async () => {
  const logger = recordingLogger();
  const ask: Ask = {
    approval: async () => {
      throw new Error("使わない。");
    },
    question: () => new Promise(() => {}),
  };
  const controller = new AbortController();
  controller.abort();

  await createCanUseTool(ask, logger)(
    "AskUserQuestion",
    {
      questions: [
        {
          question: "q",
          header: "h",
          options: [
            { label: "a", description: "A" },
            { label: "b", description: "B" },
          ],
          multiSelect: false,
        },
      ],
    },
    canUseToolOptions(controller.signal),
  );

  const aborted = logger
    .linesOf("debug")
    .filter((line) => line.msg.includes("中断した"));
  assert.equal(aborted.length, 1);
  assert.deepEqual(aborted[0]?.context, {});
});

test("createCanUseTool: session の ID が決まる前の warn は、session の ID のキーを持たない", async () => {
  const logger = recordingLogger();
  const ask: Ask = {
    approval: async () => {
      throw new Error("使わない。");
    },
    question: async () => {
      throw new Error("使わない。");
    },
  };
  await createCanUseTool(ask, logger)(
    "AskUserQuestion",
    { questions: [] },
    canUseToolOptions(),
  );
  assert.deepEqual(logger.linesOf("warn")[0]?.context, {});
});
