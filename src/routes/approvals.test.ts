import { test, expect } from "bun:test";
import type {
  ApprovalAnswer,
  ApprovalRequest,
  EngineEvent,
} from "../engine/engine.ts";
import {
  ResponseFailure_approvalCommentNotAllowed,
  ResponseFailure_approvalInvalidAnswer,
  ResponseFailure_approvalNotFound,
  ResponseFailure_approvalRulesMissing,
  ResponseFailure_invalidQuery,
} from "../examples/ResponseFailure.ts";
import {
  assertProblem,
  config,
  connect,
  jsonEvents,
  postInput,
  putConversation,
  setup,
  sendJson,
  itemsOf,
} from "../testing/app.ts";

const withRules: ApprovalRequest = {
  toolName: "Bash",
  input: { command: "ls" },
  rules: ["Bash(ls)"],
};

// 承認が n 件になるまで GET /approvals を取り直す。
function approvalsOf(app: ReturnType<typeof setup>["app"], n: number) {
  return itemsOf<{ id: string; toolName: string; rules?: string[] }>(
    app,
    "/approvals",
    n,
    "承認が揃わなかった。",
  );
}

function answer(
  app: ReturnType<typeof setup>["app"],
  id: string,
  body: unknown,
  init: RequestInit = {},
) {
  return sendJson(app, "POST", `/approvals/${id}/answer`, body, init);
}

// 承認を 1 件求め、答えを記録して終わる実行を始める。
async function start(requests: ApprovalRequest[] = [withRules]) {
  const s = setup();
  const answers: ApprovalAnswer[] = [];
  s.script.run = async function* (call) {
    const aborted = new Promise<never[]>((resolve) =>
      call.signal.addEventListener("abort", () => resolve([]), { once: true }),
    );
    answers.push(
      ...(await Promise.race([
        Promise.all(requests.map((r) => call.ask.approval(r))),
        aborted,
      ])),
    );
    yield* [] as EngineEvent[];
  };
  await putConversation(s.app, "chat:1", { config });
  await postInput(s.app, "chat:1", { text: "go" });
  const approvals = await approvalsOf(s.app, requests.length);
  return { ...s, answers, approvals };
}

test("GET /approvals は待っている承認が無ければ空の配列を返す", async () => {
  const { app } = setup();

  const res = await app.request("/approvals");

  expect(res.status).toBe(200);
  expect(await res.json()).toStrictEqual({
    items: [],
    limit: 100,
    offset: 0,
    count: 0,
  });
});

test("GET /approvals は待っている承認を、conversation・rules・期限つきで返す", async () => {
  const { approvals } = await start();

  const [approval] = approvals as unknown as Record<string, unknown>[];
  expect(approval.toolName).toBe("Bash");
  expect(approval.input).toStrictEqual({ command: "ls" });
  expect(approval.rules).toStrictEqual(["Bash(ls)"]);
  expect(approval.conversation).toStrictEqual({ id: "chat:1", config });
  expect(typeof approval.id).toBe("string");
  expect("description" in approval).toBe(false);
  expect(
    Temporal.Instant.compare(
      Temporal.Instant.from(String(approval.expiresAt)),
      Temporal.Instant.from(String(approval.requestedAt)),
    ),
  ).toBeGreaterThan(0);
});

test("GET /approvals は requestedAt の古い順、同時刻は id の昇順に並べる", async () => {
  const { approvals } = await start([withRules, withRules, withRules]);

  const keys = (
    approvals as unknown as { id: string; requestedAt: string }[]
  ).map((a) => [Temporal.Instant.from(a.requestedAt), a.id] as const);
  const sorted = [...keys].sort(
    (a, b) =>
      Temporal.Instant.compare(a[0], b[0]) ||
      Buffer.compare(Buffer.from(a[1]), Buffer.from(b[1])),
  );
  expect(keys).toStrictEqual(sorted);
});

test("POST /approvals/{id}/answer は 204 を返し、答えを実行へ返す。2 回目は 404 を返す", async () => {
  const { app, approvals, answers } = await start();
  const [{ id }] = approvals;

  const res = await answer(app, id, { answer: "allow" });

  expect(res.status).toBe(204);
  expect(await res.text()).toBe("");
  await assertProblem(
    await answer(app, id, { answer: "allow" }),
    404,
    "Not Found",
    ResponseFailure_approvalNotFound.detail,
  );
  for (let i = 0; i < 1000 && answers.length === 0; i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  expect(answers).toStrictEqual([{ answer: "allow" }]);
  expect(await (await app.request("/approvals")).json()).toStrictEqual({
    items: [],
    limit: 100,
    offset: 0,
    count: 0,
  });
});

test("deny は comment を理由として実行へ返し、comment が無ければ実行を終える", async () => {
  const withComment = await start();
  await answer(withComment.app, withComment.approvals[0].id, {
    answer: "deny",
    comment: "だめ",
  });
  for (let i = 0; i < 1000 && withComment.answers.length === 0; i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  expect(withComment.answers).toStrictEqual([
    { answer: "deny", comment: "だめ" },
  ]);

  const without = await start();
  const { reader } = await connect(without.app);
  const next = jsonEvents(reader);
  expect(
    (await answer(without.app, without.approvals[0].id, { answer: "deny" }))
      .status,
  ).toBe(204);
  // 再現の approval.requested の後に、拒否が流れる。
  expect((await next()).type).toBe("approval.requested");
  const rejected = await next();
  expect(rejected.type).toBe("approval.rejected");
  expect(rejected.reason).toBe("declined");
  expect("comment" in rejected).toBe(false);
  expect((await next()).type).toBe("conversation.idle");
  await reader.cancel();
});

test("POST /approvals/{id}/answer は承認が無ければ 404 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await answer(app, "none", { answer: "allow" }),
    404,
    "Not Found",
    ResponseFailure_approvalNotFound.detail,
  );
});

test("POST /approvals/{id}/answer は body が不正なら、承認が無くても 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(await answer(app, "none", "{"), 400, "Bad Request");
  await assertProblem(
    await answer(
      app,
      "none",
      { answer: "allow" },
      {
        headers: { "Content-Type": "text/plain" },
      },
    ),
    400,
    "Bad Request",
  );
  for (const body of [{}, [], null, "null", { answer: "x" }, { answer: 1 }]) {
    await assertProblem(
      await answer(app, "none", body),
      400,
      "Bad Request",
      ResponseFailure_approvalInvalidAnswer.detail,
    );
  }
  // 例の文言が当たらない違反は detail を付けない。
  for (const body of [
    { answer: "deny", comment: " " },
    { answer: "allow", extra: 1 },
  ]) {
    await assertProblem(await answer(app, "none", body), 400, "Bad Request");
  }
  for (const body of [
    { answer: "allow", comment: "x" },
    { answer: "allowAlways", comment: "x" },
  ]) {
    await assertProblem(
      await answer(app, "none", body),
      400,
      "Bad Request",
      ResponseFailure_approvalCommentNotAllowed.detail,
    );
  }
});

test("rules の無い承認への allowAlways は 400 を返し、承認を消さない", async () => {
  const { app, approvals } = await start([{ toolName: "Write", input: {} }]);
  const [{ id }] = approvals;
  expect(approvals[0].rules).toBe(undefined);

  await assertProblem(
    await answer(app, id, { answer: "allowAlways" }),
    400,
    "Bad Request",
    ResponseFailure_approvalRulesMissing.detail,
  );

  expect((await answer(app, id, { answer: "allow" })).status).toBe(204);
});

test("GET /approvals は limit・offset で items を切り出し、count は総件数のままにする", async () => {
  const { app } = await start([withRules, withRules, withRules]);

  const res = await app.request("/approvals?limit=1&offset=1");

  expect(res.status).toBe(200);
  const page = (await res.json()) as { items: unknown[] };
  expect(page.items.length).toBe(1);
  expect(page as unknown).toStrictEqual({
    items: page.items,
    limit: 1,
    offset: 1,
    count: 3,
  });
  const all = (await (await app.request("/approvals")).json()) as {
    items: unknown[];
  };
  expect(page.items).toStrictEqual([all.items[1]]);
});

test("GET /approvals は limit=0 なら items を空にし、count は総件数のままにする", async () => {
  const { app } = await start([withRules, withRules, withRules]);

  const res = await app.request("/approvals?limit=0");

  expect(res.status).toBe(200);
  const page = await res.json();
  expect(page).toStrictEqual({ items: [], limit: 0, offset: 0, count: 3 });
});

test("GET /approvals は offset が総件数以上なら items を空にし、count は総件数のままにする", async () => {
  const { app } = await start([withRules, withRules, withRules]);

  const res = await app.request("/approvals?offset=3");

  expect(res.status).toBe(200);
  expect(await res.json()).toStrictEqual({
    items: [],
    limit: 100,
    offset: 3,
    count: 3,
  });
});

test("GET /approvals は limit・offset が 0 以上の整数でなければ 400 を返す", async () => {
  const { app } = setup();

  for (const query of [
    "limit=-1",
    "limit=abc",
    "offset=1.5",
    "limit=1&limit=2",
  ]) {
    await assertProblem(
      await app.request(`/approvals?${query}`),
      400,
      "Bad Request",
      ResponseFailure_invalidQuery.detail,
    );
  }
});
