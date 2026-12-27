import { test, expect } from "bun:test";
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
import { tick } from "../testing/tick.ts";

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
  expect(approvalRules(bashSuggestions)).toStrictEqual([
    "Bash(mkdir -p t4dir)",
  ]);
  expect(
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
  ).toStrictEqual(["WebFetch", "Read(a)"]);
});

test("approvalRules: addRules の allow が無ければ undefined を返す", () => {
  expect(approvalRules(undefined)).toBe(undefined);
  expect(approvalRules([])).toBe(undefined);
  expect(
    approvalRules([
      { type: "setMode", mode: "acceptEdits", destination: "session" },
    ]),
  ).toBe(undefined);
});

test("toApprovalResult: allow は入力のまま許可する", () => {
  const input = { command: "ls" };
  expect(
    toApprovalResult({ answer: "allow" }, input, bashSuggestions),
  ).toStrictEqual({
    behavior: "allow",
    updatedInput: input,
  });
});

test("toApprovalResult: allowAlways は addRules の allow を userSettings に書き換えて返す", () => {
  const input = { command: "mkdir -p t4dir" };
  expect(
    toApprovalResult({ answer: "allowAlways" }, input, bashSuggestions),
  ).toStrictEqual({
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
  });
});

test("toApprovalResult: deny は理由を message にし、interrupt を付けない", () => {
  const result = toApprovalResult(
    { answer: "deny", comment: "だめ" },
    {},
    undefined,
  );

  expect(result).toStrictEqual({ behavior: "deny", message: "だめ" });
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

  expect(
    toQuestionResult(
      {
        answer: "reply",
        answers: [{ labels: ["a", "b"], text: "他" }, { text: "自由" }],
      },
      input,
      { questions: [item, item2] },
    ),
  ).toStrictEqual({
    behavior: "allow",
    updatedInput: {
      questions: input.questions,
      answers: { "どちらか。": "a, b, 他", "もう 1 つ。": "自由" },
    },
  });
});

test("toQuestionResult: decline は断りの文を deny にし、comment が在れば理由を続ける", () => {
  const request = { questions: [item] };

  expect(toQuestionResult({ answer: "decline" }, {}, request)).toStrictEqual({
    behavior: "deny",
    message: "利用者は質問に答えるのを断った。",
  });
  expect(
    toQuestionResult({ answer: "decline", comment: "不要" }, {}, request),
  ).toStrictEqual({
    behavior: "deny",
    message: "利用者は質問に答えるのを断った。理由: 不要",
  });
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

  expect(requests).toStrictEqual([
    {
      toolName: "Bash",
      input: { command: "mkdir -p t4dir" },
      description: "作る",
      rules: ["Bash(mkdir -p t4dir)"],
    },
  ]);
  expect(result).toStrictEqual({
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

  expect(requests).toStrictEqual([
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

  expect(result).toStrictEqual({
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

  expect(result).toStrictEqual({ behavior: "deny", message: "だめ" });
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

  expect(requests).toStrictEqual([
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
    expect(result?.behavior).toBe("deny");
    expect(
      (result as { message: string }).message.startsWith(
        "AskUserQuestion の入力が定義に合わない。",
      ),
    ).toBeTruthy();
  }
  expect(called).toBe(0);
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

  expect(requests).toStrictEqual([{ questions }]);
  expect(result?.behavior).toBe("allow");
  expect(
    (result as { updatedInput?: Record<string, unknown> }).updatedInput
      ?.questions,
  ).toStrictEqual(questions);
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

  expect((await pending)?.behavior).toBe("deny");
  const unhandled: unknown[] = [];
  const onUnhandled = (reason: unknown) => unhandled.push(reason);
  process.on("unhandledRejection", onUnhandled);
  try {
    reject(new Error("遅れた失敗"));
    await tick();
  } finally {
    process.off("unhandledRejection", onUnhandled);
  }
  expect(unhandled).toStrictEqual([]);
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

  expect(result?.behavior).toBe("deny");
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

  expect(logger.lines.map((line) => [line.level, line.msg])).toStrictEqual([
    ["warn", "AskUserQuestion の入力が定義に合わないので断った。"],
    ["debug", "AskUserQuestion の入力が定義に合わないので断った理由。"],
  ]);
  expect(logger.lines[0]?.context).toStrictEqual({
    "todaimori.engine.session.id": "session-1",
  });
  expect(logger.lines[1]?.context["todaimori.engine.session.id"]).toBe(
    "session-1",
  );
  expect(logger.lines[1]?.context.err).toBeInstanceOf(Error);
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
  expect(
    debugs.some(
      (line) =>
        line.msg ===
          "規則を出していないので allowAlways を allow として返した。" &&
        line.context["todaimori.approval.tool_name"] === "Bash",
    ),
  ).toBeTruthy();
  expect(
    debugs.some(
      (line) =>
        line.msg === "中断したので答えを待たずに断った。" &&
        line.context["todaimori.approval.tool_name"] === "Bash",
    ),
  ).toBeTruthy();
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
  expect(
    sessionOf("規則を出していないので allowAlways を allow として返した。"),
  ).toBe("session-1");
  expect(sessionOf("中断したので答えを待たずに断った。")).toBe("session-1");
  expect(sessionOf("中断したので質問の答えを待たずに断った。")).toBe(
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
  expect(received()).toStrictEqual([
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
  expect(received()[1]).toStrictEqual({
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
  expect(received()[2]["todaimori.engine.session.id"]).toBe("session-1");
  expect("todaimori.engine.session.id" in received()[0]).toBe(false);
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
  expect(aborted.length).toBe(1);
  expect(aborted[0]?.context).toStrictEqual({});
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
  expect(logger.linesOf("warn")[0]?.context).toStrictEqual({});
});
