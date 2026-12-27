import { test, expect } from "bun:test";
import type { PermissionUpdate } from "@anthropic-ai/claude-agent-sdk";
import { createCanUseTool } from "./canUseTool.ts";
import type { QuestionItem } from "../schemas/QuestionItem.ts";
import { recordingLogger } from "../testing/logger.ts";
import type { ApprovalAnswer, Ask, QuestionReply } from "./engine.ts";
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

function canUseToolOptions(signal = new AbortController().signal) {
  return { signal, toolUseID: "t", requestId: "r" };
}

function canUseToolOf(
  ask: Ask,
  logger = recordingLogger(),
  sessionId: () => string | undefined = () => undefined,
) {
  return createCanUseTool(ask, logger, sessionId);
}

// suggestions を持つ承認の求めに answer で答え、問い合わせに載った rules と SDK への結果を返す。
async function approve(
  answer: ApprovalAnswer,
  input: Record<string, unknown>,
  suggestions?: PermissionUpdate[],
) {
  let rules: string[] | undefined;
  const result = await canUseToolOf({
    approval: async (request) => {
      rules = request.rules;
      return answer;
    },
    question: async () => {
      throw new Error("使わない。");
    },
  })("Bash", input, { ...canUseToolOptions(), suggestions });
  return { rules, result };
}

// 質問の求めに reply で答え、SDK への結果を返す。
function answerQuestions(reply: QuestionReply, input: Record<string, unknown>) {
  return canUseToolOf({
    approval: async () => {
      throw new Error("使わない。");
    },
    question: async () => reply,
  })("AskUserQuestion", input, canUseToolOptions());
}

test("createCanUseTool: rules は allow の addRules だけを、ruleContent が在れば toolName(ruleContent)、無ければ toolName にする", async () => {
  const rulesOf = async (suggestions: PermissionUpdate[]) =>
    (await approve({ answer: "allow" }, {}, suggestions)).rules;

  expect(await rulesOf(bashSuggestions)).toStrictEqual([
    "Bash(mkdir -p t4dir)",
  ]);
  expect(
    await rulesOf([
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

test("createCanUseTool: addRules の allow が無ければ rules は undefined", async () => {
  for (const suggestions of [
    undefined,
    [],
    [{ type: "setMode", mode: "acceptEdits", destination: "session" }],
  ] satisfies (PermissionUpdate[] | undefined)[]) {
    expect((await approve({ answer: "allow" }, {}, suggestions)).rules).toBe(
      undefined,
    );
  }
});

test("createCanUseTool: allow は入力のまま許可する", async () => {
  const input = { command: "ls" };
  expect(
    (await approve({ answer: "allow" }, input, bashSuggestions)).result,
  ).toStrictEqual({
    behavior: "allow",
    updatedInput: input,
  });
});

test("createCanUseTool: allowAlways は addRules の allow を userSettings に書き換えて返す", async () => {
  const input = { command: "mkdir -p t4dir" };
  expect(
    (await approve({ answer: "allowAlways" }, input, bashSuggestions)).result,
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

test("createCanUseTool: deny は理由を message にし、interrupt を付けない", async () => {
  const { result } = await approve({ answer: "deny", comment: "だめ" }, {});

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

test("createCanUseTool: 質問の reply は質問の文面をキーに、labels と text を ', ' で繋いだ文字列にする", async () => {
  const input = { questions: [item, item2] };

  expect(
    await answerQuestions(
      {
        answer: "reply",
        answers: [{ labels: ["a", "b"], text: "他" }, { text: "自由" }],
      },
      input,
    ),
  ).toStrictEqual({
    behavior: "allow",
    updatedInput: {
      questions: input.questions,
      answers: { "どちらか。": "a, b, 他", "もう 1 つ。": "自由" },
    },
  });
});

test("createCanUseTool: 質問の decline は断りの文を deny にし、comment が在れば理由を続ける", async () => {
  const input = { questions: [item] };

  expect(await answerQuestions({ answer: "decline" }, input)).toStrictEqual({
    behavior: "deny",
    message: "利用者は質問に答えるのを断った。",
  });
  expect(
    await answerQuestions({ answer: "decline", comment: "不要" }, input),
  ).toStrictEqual({
    behavior: "deny",
    message: "利用者は質問に答えるのを断った。理由: 不要",
  });
});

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

  const result = await canUseToolOf(ask)(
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

  await canUseToolOf(ask)(
    "Bash",
    { command: "mkdir -p t4dir" },
    {
      ...canUseToolOptions(),
      suggestions: bashSuggestions,
      suppressAlwaysAllowRule: true,
    },
  );

  expect(requests).toEqual([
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

  const result = await canUseToolOf(ask)(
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

  const result = await canUseToolOf(ask)(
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

  await canUseToolOf(ask)(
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

  expect(requests).toEqual([{ toolName: "Write", input: { file_path: "a" } }]);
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
    const result = await canUseToolOf(ask)(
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

  const result = await canUseToolOf(ask)(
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
  const pending = canUseToolOf(ask)(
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

  const result = await canUseToolOf(ask)(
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

  await canUseToolOf(ask, logger, () => "session-1")(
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
  await canUseToolOf(ask, logger)(
    "Bash",
    { command: "ls" },
    { ...canUseToolOptions(), suppressAlwaysAllowRule: true },
  );

  const controller = new AbortController();
  controller.abort();
  await canUseToolOf(ask, logger)(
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
  const canUseTool = canUseToolOf(ask, logger, () => "session-1");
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

  await canUseToolOf(ask, logger)(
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
  expect(received()).toEqual([
    {
      "todaimori.approval.tool_name": "Bash",
      "todaimori.approval.suggestion_count": 2,
      "todaimori.approval.rule_count": 1,
      "todaimori.approval.suppress_always_allow_rule": false,
      "todaimori.approval.decision_reason": "理由",
    },
  ]);

  await canUseToolOf(ask, logger)(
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
  expect(received()[1]).toEqual({
    "todaimori.approval.tool_name": "Bash",
    "todaimori.approval.suggestion_count": 1,
    "todaimori.approval.rule_count": 0,
    "todaimori.approval.suppress_always_allow_rule": true,
  });

  await canUseToolOf(ask, logger, () => "session-1")(
    "Bash",
    { command: "ls" },
    canUseToolOptions(),
  );
  expect(received()[2]["todaimori.engine.session.id"]).toBe("session-1");
  expect(received()[0]["todaimori.engine.session.id"]).toBe(undefined);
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

  await canUseToolOf(ask, logger)(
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
  expect(aborted[0]?.context).toEqual({});
});

test("createCanUseTool: session の ID が決まる前の warn は、session の ID を持たない", async () => {
  const logger = recordingLogger();
  const ask: Ask = {
    approval: async () => {
      throw new Error("使わない。");
    },
    question: async () => {
      throw new Error("使わない。");
    },
  };
  await canUseToolOf(ask, logger)(
    "AskUserQuestion",
    { questions: [] },
    canUseToolOptions(),
  );
  expect(logger.linesOf("warn")[0]?.context).toEqual({});
});
