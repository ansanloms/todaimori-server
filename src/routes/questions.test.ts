import assert from "node:assert/strict";
import { test } from "node:test";
import type { EngineEvent, QuestionReply } from "../engine/engine.ts";
import type { QuestionItem } from "../schemas/QuestionItem.ts";
import {
  ResponseFailure_invalidQuery,
  ResponseFailure_questionAnswersCountMismatch,
  ResponseFailure_questionAnswersMissing,
  ResponseFailure_questionAnswersNotAllowed,
  ResponseFailure_questionCommentNotAllowed,
  ResponseFailure_questionInvalidAnswer,
  ResponseFailure_questionLabelUnknown,
  ResponseFailure_questionNotFound,
  ResponseFailure_questionSelectionInvalid,
} from "../examples/ResponseFailure.ts";
import {
  assertProblem,
  config,
  postInput,
  putConversation,
  setup,
} from "../testing/app.ts";

const item: QuestionItem = {
  question: "どちらか。",
  header: "選択",
  options: [
    { label: "a", description: "A" },
    { label: "b", description: "B" },
  ],
  multiSelect: false,
};

async function questionsOf(
  app: ReturnType<typeof setup>["app"],
  n: number,
): Promise<{ id: string; questions: QuestionItem[] }[]> {
  for (let i = 0; i < 1000; i += 1) {
    const { items } = (await (await app.request("/questions")).json()) as {
      items: { id: string }[];
    };
    if (items.length >= n) {
      return items as never;
    }
    await new Promise((resolve) => setImmediate(resolve));
  }
  throw new Error("質問が揃わなかった。");
}

function answer(
  app: ReturnType<typeof setup>["app"],
  id: string,
  body: unknown,
  init: RequestInit = {},
) {
  return app.request(`/questions/${id}/answer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
    ...init,
  });
}

async function start(count = 1) {
  const s = setup();
  const replies: QuestionReply[] = [];
  s.script.run = async function* (call) {
    replies.push(
      ...(await Promise.all(
        Array.from({ length: count }, () =>
          call.ask.question({ questions: [item] }),
        ),
      )),
    );
    yield* [] as EngineEvent[];
  };
  await putConversation(s.app, "chat:1", { config });
  await postInput(s.app, "chat:1", { text: "go" });
  const questions = await questionsOf(s.app, count);
  return { ...s, replies, questions };
}

test("GET /questions は待っている質問が無ければ空の配列を返す", async () => {
  const { app } = setup();

  const res = await app.request("/questions");

  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {
    items: [],
    limit: 100,
    offset: 0,
    count: 0,
  });
});

test("GET /questions は待っている質問を、conversation・questions・期限つきで返し、requestedAt の古い順、同時刻は id の昇順に並べる", async () => {
  const { questions } = await start(3);

  const all = questions as unknown as Record<string, unknown>[];
  assert.deepEqual(all[0].conversation, { id: "chat:1", config });
  assert.deepEqual(all[0].questions, [item]);
  assert.equal(typeof all[0].expiresAt, "string");
  const keys = all.map(
    (q) =>
      [Temporal.Instant.from(String(q.requestedAt)), String(q.id)] as const,
  );
  const sorted = [...keys].sort(
    (a, b) =>
      Temporal.Instant.compare(a[0], b[0]) ||
      Buffer.compare(Buffer.from(a[1]), Buffer.from(b[1])),
  );
  assert.deepEqual(keys, sorted);
});

test("POST /questions/{id}/answer の reply は 204 を返し、答えを実行へ返す。2 回目は 404 を返す", async () => {
  const { app, questions, replies } = await start();
  const [{ id }] = questions;
  const answers = [{ labels: ["a"] }];

  const res = await answer(app, id, { answer: "reply", answers });

  assert.equal(res.status, 204);
  await assertProblem(
    await answer(app, id, { answer: "decline" }),
    404,
    "Not Found",
    ResponseFailure_questionNotFound.detail,
  );
  for (let i = 0; i < 1000 && replies.length === 0; i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  assert.deepEqual(replies, [{ answer: "reply", answers }]);
});

test("decline は 204 を返し、comment を実行へ返す", async () => {
  const { app, questions, replies } = await start();

  const res = await answer(app, questions[0].id, {
    answer: "decline",
    comment: "不要",
  });

  assert.equal(res.status, 204);
  for (let i = 0; i < 1000 && replies.length === 0; i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  assert.deepEqual(replies, [{ answer: "decline", comment: "不要" }]);
});

test("POST /questions/{id}/answer は質問が無ければ 404 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await answer(app, "none", { answer: "decline" }),
    404,
    "Not Found",
    ResponseFailure_questionNotFound.detail,
  );
});

test("POST /questions/{id}/answer は body が不正なら、質問が無くても 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(await answer(app, "none", "{"), 400, "Bad Request");
  await assertProblem(
    await answer(
      app,
      "none",
      { answer: "decline" },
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
      ResponseFailure_questionInvalidAnswer.detail,
    );
  }
  await assertProblem(
    await answer(app, "none", { answer: "reply" }),
    400,
    "Bad Request",
    ResponseFailure_questionAnswersMissing.detail,
  );
  await assertProblem(
    await answer(app, "none", {
      answer: "reply",
      answers: [{ text: "t" }],
      comment: "x",
    }),
    400,
    "Bad Request",
    ResponseFailure_questionCommentNotAllowed.detail,
  );
  await assertProblem(
    await answer(app, "none", { answer: "decline", answers: [{ text: "t" }] }),
    400,
    "Bad Request",
    ResponseFailure_questionAnswersNotAllowed.detail,
  );
  // 規則に当たらない不正は、detail を付けず schema の検査に任せる。
  await assertProblem(
    await answer(app, "none", { answer: "reply", answers: [] }),
    400,
    "Bad Request",
  );
  await assertProblem(
    await answer(app, "none", { answer: "decline", comment: "" }),
    400,
    "Bad Request",
  );
});

test("reply の中身が質問に合わなければ 400 を返し、質問を消さない", async () => {
  const { app, questions } = await start();
  const [{ id }] = questions;
  const reply = (answers: unknown[]) =>
    answer(app, id, { answer: "reply", answers });

  await assertProblem(
    await reply([{ text: "t" }, { text: "t" }]),
    400,
    "Bad Request",
    ResponseFailure_questionAnswersCountMismatch.detail,
  );
  await assertProblem(
    await reply([{ labels: ["x"] }]),
    400,
    "Bad Request",
    ResponseFailure_questionLabelUnknown.detail,
  );
  await assertProblem(
    await reply([{ labels: ["a", "b"] }]),
    400,
    "Bad Request",
    ResponseFailure_questionSelectionInvalid.detail,
  );
  await assertProblem(
    await reply([{ labels: ["a"], text: "t" }]),
    400,
    "Bad Request",
    ResponseFailure_questionSelectionInvalid.detail,
  );

  assert.equal((await questionsOf(app, 1)).length, 1);
  assert.equal((await reply([{ text: "t" }])).status, 204);
});

test("GET /questions は limit・offset で items を切り出し、count は総件数のままにする", async () => {
  const { app } = await start(3);

  const res = await app.request("/questions?limit=1&offset=1");

  assert.equal(res.status, 200);
  const page = (await res.json()) as { items: unknown[] };
  assert.equal(page.items.length, 1);
  assert.deepEqual(page, { items: page.items, limit: 1, offset: 1, count: 3 });
  const all = (await (await app.request("/questions")).json()) as {
    items: unknown[];
  };
  assert.deepEqual(page.items, [all.items[1]]);
});

test("GET /questions は limit=0 なら items を空にし、count は総件数のままにする", async () => {
  const { app } = await start(3);

  const res = await app.request("/questions?limit=0");

  assert.equal(res.status, 200);
  const page = await res.json();
  assert.deepEqual(page, { items: [], limit: 0, offset: 0, count: 3 });
});

test("GET /questions は offset が総件数以上なら items を空にし、count は総件数のままにする", async () => {
  const { app } = await start(3);

  const res = await app.request("/questions?offset=3");

  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), {
    items: [],
    limit: 100,
    offset: 3,
    count: 3,
  });
});

test("GET /questions は limit・offset が 0 以上の整数でなければ 400 を返す", async () => {
  const { app } = setup();

  for (const query of [
    "limit=-1",
    "limit=abc",
    "offset=1.5",
    "limit=1&limit=2",
  ]) {
    await assertProblem(
      await app.request(`/questions?${query}`),
      400,
      "Bad Request",
      ResponseFailure_invalidQuery.detail,
    );
  }
});
