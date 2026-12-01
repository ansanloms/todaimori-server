import assert from "node:assert/strict";
import { test } from "node:test";
import { Hono } from "hono";
import * as v from "valibot";
import { validateIssuedId } from "./routes/validate.ts";
import { recordingLogger } from "./testing/logger.ts";
import type { EngineEvent } from "./engine/engine.ts";
import type { QuestionItem } from "./schemas/QuestionItem.ts";
import {
  config,
  postInput,
  putConversation,
  setup,
  scheduler,
  trigger,
} from "./testing/app.ts";
import type { LoggedLine } from "./testing/logger.ts";

// 機微な値。debug 以外の行には、この文字列そのものが載ってはならない。
const SECRET_PROMPT = "機微な追加の指示";
const SECRET_TEXT = "機微な入力の本文";
const SECRET_COMMAND = "機微なコマンド";
const SECRET_COMMENT = "機微な拒否の理由";
const SECRET_QUESTION = "機微な質問の文面";
const SECRET_ANSWER = "機微な質問の答え";
const SECRET_REJECT = "機微な断る理由";
const SECRETS = [
  SECRET_PROMPT,
  SECRET_TEXT,
  SECRET_COMMAND,
  SECRET_COMMENT,
  SECRET_QUESTION,
  SECRET_ANSWER,
  SECRET_REJECT,
];

async function waitFor(condition: () => boolean) {
  for (let i = 0; i < 1000 && !condition(); i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  assert.ok(condition());
}

// 水準と本文が合う行を全部返す。
function found(lines: LoggedLine[], level: LoggedLine["level"], msg: string) {
  return lines.filter((line) => line.level === level && line.msg === msg);
}

// 水準と本文が合う行を 1 件だけ取り出す。
function one(lines: LoggedLine[], level: LoggedLine["level"], msg: string) {
  const matched = found(lines, level, msg);
  assert.equal(matched.length, 1, `${level} ${msg}`);
  return matched[0] as LoggedLine;
}

// debug 以外の行の context に、機微な値が載っていないこと。
function assertNoSecretOutsideDebug(lines: LoggedLine[]) {
  for (const line of lines.filter((l) => l.level !== "debug")) {
    const text = JSON.stringify({ msg: line.msg, context: line.context });
    for (const secret of SECRETS) {
      assert.ok(!text.includes(secret), `${line.level} ${line.msg}: ${secret}`);
    }
  }
}

// debug の行の context に、機微な値が載っていること。
function debugText(lines: LoggedLine[]): string {
  return JSON.stringify(
    lines.filter((line) => line.level === "debug").map((line) => line.context),
  );
}

test("会話の作成・入力・実行の終わり・停止・削除で、水準・本文・属性を出し、機微な値は debug にだけ載せる", async () => {
  const { app, logger, gate } = setup();

  await putConversation(app, "chat:1", {
    config: { ...config, systemPrompt: SECRET_PROMPT },
  });
  const created = one(logger.lines, "info", "会話を作った。");
  assert.deepEqual(Object.keys(created.context).sort(), [
    "todaimori.conversation.effort",
    "todaimori.conversation.id",
    "todaimori.conversation.model",
    "todaimori.conversation.system_prompt_length",
  ]);
  assert.equal(
    created.context["todaimori.conversation.system_prompt_length"],
    SECRET_PROMPT.length,
  );
  assert.deepEqual(
    one(logger.lines, "debug", "会話の設定を受け取った。").context,
    {
      "todaimori.conversation.id": "chat:1",
      "todaimori.conversation.system_prompt": SECRET_PROMPT,
    },
  );

  // 同じ設定なら置き換えない。違う設定なら置き換える。
  await putConversation(app, "chat:1", {
    config: { ...config, systemPrompt: SECRET_PROMPT },
  });
  one(logger.lines, "debug", "設定が同じなので置き換えなかった。");
  await putConversation(app, "chat:1", { config });
  one(logger.lines, "info", "会話の設定を置き換えた。");

  // 実行を止めておき、入力が待ち行列に積まれるのを見る。
  const open = Promise.withResolvers<void>();
  gate.wait = open.promise;
  await postInput(app, "chat:1", { text: SECRET_TEXT });
  await postInput(app, "chat:1", { text: SECRET_TEXT });
  const accepted = found(logger.lines, "info", "入力を受け付けた。");
  assert.equal(accepted.length, 2);
  assert.deepEqual(Object.keys(accepted[0]?.context ?? {}).sort(), [
    "todaimori.conversation.id",
    "todaimori.input.file_count",
    "todaimori.message.text_length",
  ]);
  assert.equal(
    accepted[0]?.context["todaimori.message.text_length"],
    SECRET_TEXT.length,
  );
  assert.equal(
    one(logger.lines, "debug", "実行中なので入力を待ち行列に積んだ。").context[
      "todaimori.conversation.queued_count"
    ],
    1,
  );
  assert.deepEqual(
    found(logger.lines, "debug", "入力を受け取った。").map(
      (line) => line.context["todaimori.message.text"],
    ),
    [SECRET_TEXT, SECRET_TEXT],
  );

  // 停止は、待たせた入力を捨てて実行を中断する。
  await app.request("/conversations/chat:1/stop", { method: "POST" });
  const stopped = one(logger.lines, "info", "会話の実行を止めた。");
  assert.equal(stopped.context["todaimori.conversation.discarded_count"], 1);
  await waitFor(
    () => found(logger.lines, "info", "実行を終えた。").length === 1,
  );
  const finished = one(logger.lines, "info", "実行を終えた。");
  assert.deepEqual(Object.keys(finished.context).sort(), [
    "todaimori.conversation.id",
    "todaimori.run.aborted",
    "todaimori.run.duration_ms",
    "todaimori.run.message_count",
  ]);
  assert.equal(finished.context["todaimori.run.aborted"], true);
  open.resolve();

  // 応答を流すと、本文は debug にだけ載り、info には数と長さだけが載る。
  gate.wait = undefined;
  await postInput(app, "chat:1", { text: SECRET_TEXT });
  await waitFor(
    () => found(logger.lines, "info", "実行を終えた。").length === 2,
  );
  const second = found(logger.lines, "info", "実行を終えた。")[1];
  assert.equal(second?.context["todaimori.run.message_count"], 1);
  assert.equal(second?.context["todaimori.run.aborted"], false);
  assert.equal(
    one(logger.lines, "debug", "応答を流した。").context[
      "todaimori.message.text_length"
    ],
    `echo: ${SECRET_TEXT}`.length,
  );

  await app.request("/conversations/chat:1", { method: "DELETE" });
  assert.equal(
    one(logger.lines, "info", "会話を消した。").context[
      "todaimori.engine.session_count"
    ],
    0,
  );

  assertNoSecretOutsideDebug(logger.lines);
  const debug = debugText(logger.lines);
  assert.ok(debug.includes(SECRET_PROMPT));
  assert.ok(debug.includes(SECRET_TEXT));
});

test("server が止まる途中の入力は warn で断り、会話が無い入力は debug で断る", async () => {
  const { app, logger, conversations } = setup();

  await postInput(app, "none", { text: "x" });
  one(logger.lines, "debug", "会話が無いので入力を断った。");

  await putConversation(app, "chat:1", { config });
  await conversations.close();
  one(logger.lines, "info", "会話の入力を締め切った。");
  await postInput(app, "chat:1", { text: SECRET_TEXT });
  assert.deepEqual(
    one(logger.lines, "warn", "server が止まる途中なので入力を断った。")
      .context,
    { "todaimori.conversation.id": "chat:1" },
  );
  assertNoSecretOutsideDebug(logger.lines);
});

test("承認を求めて答えを受けると、水準・本文・属性を出し、入力と拒否の理由は debug にだけ載せる", async () => {
  const { app, logger, script } = setup();
  script.run = async function* (call) {
    const answered = await call.ask.approval({
      toolName: "Bash",
      input: { command: SECRET_COMMAND },
    });
    assert.equal(answered.answer, "deny");
    yield* [] as EngineEvent[];
  };
  await putConversation(app, "chat:1", { config });
  await postInput(app, "chat:1", { text: "go" });
  await waitFor(
    () => found(logger.lines, "info", "承認を求めた。").length === 1,
  );

  const requested = one(logger.lines, "info", "承認を求めた。");
  assert.deepEqual(Object.keys(requested.context).sort(), [
    "todaimori.approval.expires_at",
    "todaimori.approval.id",
    "todaimori.approval.tool_name",
    "todaimori.conversation.id",
  ]);
  const id = String(requested.context["todaimori.approval.id"]);

  await app.request(`/approvals/${id}/answer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answer: "deny", comment: SECRET_COMMENT }),
  });
  const answered = one(logger.lines, "info", "承認に答えが出た。");
  assert.equal(answered.context["todaimori.approval.answer"], "deny");
  assert.ok(!("todaimori.approval.comment" in answered.context));

  // 存在しない承認への答えは、debug で断る。
  await app.request(`/approvals/${id}/answer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answer: "allow" }),
  });
  one(logger.lines, "debug", "承認が無いので答えを断った。");

  assertNoSecretOutsideDebug(logger.lines);
  const debug = debugText(logger.lines);
  assert.ok(debug.includes(SECRET_COMMAND));
  assert.ok(debug.includes(SECRET_COMMENT));
});

test("質問を求めて答えを受けると、水準・本文・属性を出し、質問の中身と答えは debug にだけ載せる", async () => {
  const { app, logger, script } = setup();
  const item: QuestionItem = {
    question: SECRET_QUESTION,
    header: "選択",
    options: [
      { label: "a", description: "A" },
      { label: "b", description: "B" },
    ],
    multiSelect: false,
  };
  script.run = async function* (call) {
    await call.ask.question({ questions: [item] });
    yield* [] as EngineEvent[];
  };
  await putConversation(app, "chat:1", { config });
  await postInput(app, "chat:1", { text: "go" });
  await waitFor(
    () => found(logger.lines, "info", "質問を求めた。").length === 1,
  );

  const requested = one(logger.lines, "info", "質問を求めた。");
  assert.deepEqual(Object.keys(requested.context).sort(), [
    "todaimori.conversation.id",
    "todaimori.question.id",
    "todaimori.question.item_count",
  ]);
  const id = String(requested.context["todaimori.question.id"]);
  const post = (body: unknown) =>
    app.request(`/questions/${id}/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

  // 質問に合わない答えは、debug で断る。質問は残る。
  await post({ answer: "reply", answers: [{ labels: [SECRET_ANSWER] }] });
  const invalid = one(logger.lines, "debug", "質問に合わない答えを断った。");
  assert.equal(
    invalid.context["todaimori.question.invalid_reason"],
    "labelUnknown",
  );

  await post({
    answer: "reply",
    answers: [{ labels: ["a"], text: undefined }],
  });
  const answered = one(logger.lines, "info", "質問に答えが出た。");
  assert.equal(answered.context["todaimori.question.answer"], "reply");

  assertNoSecretOutsideDebug(logger.lines);
  const debug = debugText(logger.lines);
  assert.ok(debug.includes(SECRET_QUESTION));
  assert.ok(debug.includes(SECRET_ANSWER));
});

test("質問を断ると、断る理由は debug にだけ載せる", async () => {
  const { app, logger, script } = setup();
  script.run = async function* (call) {
    await call.ask.question({
      questions: [
        {
          question: "どちらか。",
          header: "選択",
          options: [
            { label: "a", description: "A" },
            { label: "b", description: "B" },
          ],
          multiSelect: false,
        },
      ],
    });
    yield* [] as EngineEvent[];
  };
  await putConversation(app, "chat:1", { config });
  await postInput(app, "chat:1", { text: "go" });
  await waitFor(
    () => found(logger.lines, "info", "質問を求めた。").length === 1,
  );
  const id = String(
    one(logger.lines, "info", "質問を求めた。").context[
      "todaimori.question.id"
    ],
  );

  await app.request(`/questions/${id}/answer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answer: "decline", comment: SECRET_REJECT }),
  });

  assert.equal(
    one(logger.lines, "info", "質問に答えが出た。").context[
      "todaimori.question.answer"
    ],
    "decline",
  );
  assertNoSecretOutsideDebug(logger.lines);
  assert.ok(debugText(logger.lines).includes(SECRET_REJECT));
});

test("定期実行の手での発火は info で出し、定義の置き換えと削除は debug で出す", async () => {
  const { app, logger } = setup();
  await app.request(`/schedulers/${scheduler.id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      input: scheduler.input,
      schedule: scheduler.schedule,
      once: scheduler.once,
    }),
  });
  one(logger.lines, "debug", "定期実行の定義を置いた。");

  await trigger(app, scheduler.id);
  assert.deepEqual(
    one(logger.lines, "info", "定期実行を手で発火した。").context,
    {
      "todaimori.scheduler.id": scheduler.id,
      "todaimori.scheduler.trigger": "manual",
    },
  );

  await app.request(`/schedulers/${scheduler.id}`, { method: "DELETE" });
  one(logger.lines, "debug", "定期実行の定義を消した。");
});

test("要求が定義に合わなければ、断った理由を debug で出す", async () => {
  const { app, logger } = setup();
  await putConversation(app, "chat:1", {});
  const line = one(
    logger.lines,
    "debug",
    "要求が定義に合わなかったので断った。",
  );
  assert.equal(line.context["url.path"], "/conversations/chat:1");
  assert.equal(typeof line.context["todaimori.failure.detail"], "string");
});

// 承認を 1 件求め、中断されたら終わる実行。
async function* askUntilAborted(call: {
  signal: AbortSignal;
  ask: {
    approval(request: {
      toolName: string;
      input: Record<string, unknown>;
    }): Promise<unknown>;
  };
}): AsyncGenerator<EngineEvent> {
  const aborted = new Promise<void>((resolve) =>
    call.signal.addEventListener("abort", () => resolve(), { once: true }),
  );
  await Promise.race([
    call.ask.approval({ toolName: "Bash", input: { command: "ls" } }),
    aborted,
  ]);
  yield* [] as EngineEvent[];
}

test("承認を拒否で終えても、期限切れで終えても、waits の終わりの info は 1 行で、実行の終わりの行と重ならない", async () => {
  // 理由なしの拒否。
  const declined = setup();
  declined.script.run = askUntilAborted;
  await putConversation(declined.app, "chat:1", { config });
  await postInput(declined.app, "chat:1", { text: "go" });
  await waitFor(
    () => found(declined.logger.lines, "info", "承認を求めた。").length === 1,
  );
  const id = String(
    one(declined.logger.lines, "info", "承認を求めた。").context[
      "todaimori.approval.id"
    ],
  );
  await declined.app.request(`/approvals/${id}/answer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answer: "deny" }),
  });
  await waitFor(
    () => found(declined.logger.lines, "info", "実行を終えた。").length === 1,
  );
  const stopped = one(
    declined.logger.lines,
    "info",
    "承認・質問が断られたか期限が切れたので、実行を中断した。",
  );
  assert.equal(stopped.context["todaimori.wait.reject_reason"], "declined");
  assert.equal(stopped.context["todaimori.wait.cancelled_count"], 0);
  assert.ok(
    !(
      "todaimori.wait.reject_reason" in
      one(declined.logger.lines, "info", "実行を終えた。").context
    ),
  );

  // 期限切れ。
  const expired = setup(10);
  expired.script.run = askUntilAborted;
  await putConversation(expired.app, "chat:1", { config });
  await postInput(expired.app, "chat:1", { text: "go" });
  await waitFor(
    () => found(expired.logger.lines, "info", "実行を終えた。").length === 1,
  );
  assert.equal(
    one(
      expired.logger.lines,
      "info",
      "承認・質問が断られたか期限が切れたので、実行を中断した。",
    ).context["todaimori.wait.reject_reason"],
    "expired",
  );
  assert.equal(
    found(expired.logger.lines, "info", "答えの期限が切れたので実行を終えた。")
      .length,
    0,
  );
});

test("debug が出ない水準では、承認の入力と質問の中身を文字列にしない", async () => {
  let stringified = 0;
  const input = {
    toJSON() {
      stringified += 1;
      return "入力";
    },
  };
  for (const [level, expected] of [
    ["INFO", 0],
    ["DEBUG", 1],
  ] as const) {
    stringified = 0;
    const { app, logger, script } = setup(undefined, {}, level);
    script.run = async function* (call) {
      await call.ask.approval({ toolName: "Bash", input });
      yield* [] as EngineEvent[];
    };
    await putConversation(app, "chat:1", { config });
    await postInput(app, "chat:1", { text: "go" });
    await waitFor(
      () => found(logger.lines, "info", "承認を求めた。").length === 1,
    );
    assert.equal(stringified, expected, level);
    if (expected === 0) {
      assert.equal(logger.linesOf("debug").length, 0);
    }
  }
});

test("質問を断ったときの debug は、答えのキーを持たない", async () => {
  const { app, logger, script } = setup();
  script.run = async function* (call) {
    await call.ask.question({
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
    });
    yield* [] as EngineEvent[];
  };
  await putConversation(app, "chat:1", { config });
  await postInput(app, "chat:1", { text: "go" });
  await waitFor(
    () => found(logger.lines, "info", "質問を求めた。").length === 1,
  );
  const id = String(
    one(logger.lines, "info", "質問を求めた。").context[
      "todaimori.question.id"
    ],
  );
  await app.request(`/questions/${id}/answer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answer: "decline" }),
  });
  const debug = logger
    .linesOf("debug")
    .find((line) => line.msg === "質問に答えが出た。");
  assert.ok(debug);
  assert.ok(!("todaimori.question.answers" in debug.context));
  assert.ok(!("todaimori.question.comment" in debug.context));
});

test("ID とクエリの検査で 400 にした要求も、断った理由を debug で出す", async () => {
  const { app, logger } = setup();
  await app.request("/schedulers?limit=x");
  await app.request("/schedulers/!");
  const rejected = logger
    .linesOf("debug")
    .filter((line) => line.msg === "要求が定義に合わなかったので断った。");
  assert.deepEqual(
    rejected.map((line) => line.context["url.path"]),
    ["/schedulers", "/schedulers/!"],
  );
  assert.ok(
    rejected.every(
      (line) => typeof line.context["todaimori.failure.detail"] === "string",
    ),
  );
});

test("server が発行する ID の検査で断った debug は、detail のキーを持たない", async () => {
  const logger = recordingLogger();
  const schema = v.object({ id: v.pipe(v.string(), v.maxLength(2)) });
  const app = new Hono().get("/x/:id", validateIssuedId(schema, logger), (c) =>
    c.body(null, 204),
  );

  const res = await app.request("/x/abc");

  assert.equal(res.status, 400);
  const line = logger.linesOf("debug")[0];
  assert.equal(line?.msg, "要求が定義に合わなかったので断った。");
  assert.deepEqual(line?.context, { "url.path": "/x/abc" });
});
