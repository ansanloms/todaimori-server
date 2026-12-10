import assert from "node:assert/strict";
import { test } from "node:test";
import {
  INVALID_ID,
  assertProblem,
  config,
  connect,
  jsonEvents,
  postInput,
  postMessage,
  putConversation,
  setup,
  until,
} from "../testing/app.ts";

const INVALID_CONFIG = "config に受け付けられない値または項目がある。";
const INVALID_INPUT_TEXT =
  "text は 1 文字以上の空白以外の文字を含む文字列で指定する。";
const INVALID_INPUT_FILES =
  "files は mediaType と data を文字列で持つ要素の配列で指定する。どちらも 1 文字以上にする。";
const INVALID_INPUT_CORRELATION_ID = "correlationId は文字列で指定する。";
const INVALID_INPUT_SYNTHETIC = "synthetic は真偽値で指定する。";
const CONVERSATION_NOT_FOUND = "指定した会話が存在しない。";

test("PUT /conversations/{id} は作成で 201、置き換えで 200 を返す", async () => {
  const { app } = setup();

  const created = await putConversation(app, "chat:1", { config });
  assert.equal(created.status, 201);
  assert.deepEqual(await created.json(), { id: "chat:1", config });

  const replaced = await putConversation(app, "chat:1", {
    config: { ...config, effort: "high" },
  });
  assert.equal(replaced.status, 200);
  assert.deepEqual(await replaced.json(), {
    id: "chat:1",
    config: { ...config, effort: "high" },
  });
});

test("PUT /conversations/{id} は permissionMode を受け、応答の config に返す", async () => {
  const { app } = setup();
  const withMode = { ...config, permissionMode: "acceptEdits" };

  const created = await putConversation(app, "chat:1", { config: withMode });
  assert.equal(created.status, 201);
  assert.deepEqual(await created.json(), { id: "chat:1", config: withMode });
});

test("PUT /conversations/{id} は不正な ID・config・未知の項目に 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await putConversation(app, "-bad", { config }),
    400,
    "Bad Request",
    INVALID_ID,
  );
  for (const body of [
    {},
    { config: { model: "haiku" } },
    { config: { model: "", effort: "low" } },
    { config: { ...config, systemPrompt: "  " } },
    { config: { ...config, permissionMode: "nope" } },
    { config, extra: 1 },
  ]) {
    await assertProblem(
      await putConversation(app, "chat:1", body),
      400,
      "Bad Request",
      INVALID_CONFIG,
    );
  }
});

test("PUT /conversations/{id} は config の中の未知の項目に 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await putConversation(app, "chat:1", {
      config: { ...config, temperature: 1 },
    }),
    400,
    "Bad Request",
    INVALID_CONFIG,
  );
});

test("PUT /conversations/{id} は config の中の constructor・prototype・__proto__ に 400 を返す", async () => {
  const { app } = setup();

  for (const key of ["constructor", "prototype", "__proto__"]) {
    await assertProblem(
      await putConversation(
        app,
        "chat:1",
        `{"config":{"model":"haiku","effort":"low","${key}":1}}`,
      ),
      400,
      "Bad Request",
      INVALID_CONFIG,
    );
  }
});

test("PUT /conversations/{id} は壊れた JSON と Content-Type 違いに detail 無しの 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await putConversation(app, "chat:1", "{"),
    400,
    "Bad Request",
  );
  const res = await app.request("/conversations/chat:1", {
    method: "PUT",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify({ config }),
  });
  await assertProblem(res, 400, "Bad Request");
});

test("POST /conversations/{id}/inputs は在る会話に 202 と空の body を返す", async () => {
  const { app } = setup();
  await putConversation(app, "chat:1", { config });

  const res = await postInput(app, "chat:1", { text: "こんにちは" });

  assert.equal(res.status, 202);
  assert.equal(await res.text(), "");
});

test("POST /conversations/{id}/inputs は無い会話に 404 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await postInput(app, "chat:1", { text: "こんにちは" }),
    404,
    "Not Found",
    CONVERSATION_NOT_FOUND,
  );
});

test("POST /conversations/{id}/inputs は検査の順序を守り、会話が無くても形の不正は 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await postInput(app, "-bad", { text: "こんにちは" }),
    400,
    "Bad Request",
    INVALID_ID,
  );
  for (const body of [null, {}, { text: "" }, { text: " \n" }, { text: 1 }]) {
    await assertProblem(
      await postInput(app, "chat:1", body),
      400,
      "Bad Request",
      INVALID_INPUT_TEXT,
    );
  }
  await assertProblem(await postInput(app, "chat:1", "{"), 400, "Bad Request");
  const res = await app.request("/conversations/chat:1/inputs", {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify({ text: "こんにちは" }),
  });
  await assertProblem(res, 400, "Bad Request");
});

test("POST /conversations/{id}/inputs は files 付きで 202 を返し、engine に files が届く", async () => {
  const { app, runs } = setup();
  await putConversation(app, "chat:1", { config });
  const files = [
    { mediaType: "image/png", data: "AAAA" },
    { mediaType: "application/pdf", data: "BBBB" },
  ];

  const res = await postInput(app, "chat:1", { text: "これは何か", files });

  assert.equal(res.status, 202);
  await until(() => runs.length === 1);
  assert.equal(runs[0]!.text, "これは何か");
  assert.deepEqual(runs[0]!.files, files);
});

test("POST /conversations/{id}/inputs は files の形が不正なら 400 と files の detail を返す", async () => {
  const { app } = setup();

  for (const files of [
    "x",
    [{}],
    [{ mediaType: "image/png" }],
    [{ mediaType: "", data: "AAAA" }],
    [{ mediaType: "image/png", data: 1 }],
    [{ mediaType: "image/png", data: "AAAA", extra: 1 }],
  ]) {
    await assertProblem(
      await postInput(app, "chat:1", { text: "こんにちは", files }),
      400,
      "Bad Request",
      INVALID_INPUT_FILES,
    );
  }
  // text と files が有効で、未知の key だけが不正な body には detail を付けない。
  for (const body of [
    { text: "こんにちは", extra: 1 },
    {
      text: "こんにちは",
      files: [{ mediaType: "image/png", data: "AAAA" }],
      extra: 1,
    },
  ]) {
    await assertProblem(
      await postInput(app, "chat:1", body),
      400,
      "Bad Request",
    );
  }
});

test("POST /conversations/{id}/inputs は correlationId 付きで 202 を返し、input に値が渡る", async () => {
  const { app, conversations } = setup();
  await putConversation(app, "chat:1", { config });
  const received: unknown[][] = [];
  const input = conversations.input.bind(conversations);
  conversations.input = async (...args) => {
    received.push(args);
    return input(...args);
  };

  const res = await postInput(app, "chat:1", {
    text: "こんにちは",
    correlationId: "msg-1",
  });
  assert.equal(res.status, 202);
  assert.equal(received[0]![3], "msg-1");

  await postInput(app, "chat:1", { text: "こんにちは" });
  assert.equal(received[1]![3], undefined);
});

test("POST /conversations/{id}/inputs は correlationId が文字列でなければ 400 と correlationId の detail を返す", async () => {
  const { app } = setup();

  for (const correlationId of [1, null, {}, ["a"], true]) {
    await assertProblem(
      await postInput(app, "chat:1", { text: "こんにちは", correlationId }),
      400,
      "Bad Request",
      INVALID_INPUT_CORRELATION_ID,
    );
  }
});

test("POST /conversations/{id}/inputs は synthetic 付きで 202 を返し、input に値が渡る", async () => {
  const { app, conversations } = setup();
  await putConversation(app, "chat:1", { config });
  const received: unknown[][] = [];
  const input = conversations.input.bind(conversations);
  conversations.input = async (...args) => {
    received.push(args);
    return input(...args);
  };

  const res = await postInput(app, "chat:1", {
    text: "こんにちは",
    synthetic: true,
  });
  assert.equal(res.status, 202);
  assert.equal(received[0]![4], true);

  await postInput(app, "chat:1", { text: "こんにちは" });
  assert.equal(received[1]![4], undefined);
});

test("POST /conversations/{id}/inputs は synthetic が真偽値でなければ 400 と synthetic の detail を返す", async () => {
  const { app } = setup();

  for (const synthetic of [1, "true", null, {}, ["a"]]) {
    await assertProblem(
      await postInput(app, "chat:1", { text: "こんにちは", synthetic }),
      400,
      "Bad Request",
      INVALID_INPUT_SYNTHETIC,
    );
  }
});

test("POST /conversations/{id}/inputs は上限を超える body に 413 の problem+json を返す", async () => {
  const { app, runs } = setup();
  await putConversation(app, "chat:1", { config });

  const res = await postInput(app, "chat:1", {
    text: "こんにちは",
    files: [{ mediaType: "image/png", data: "A".repeat(32 * 1024 * 1024) }],
  });

  await assertProblem(res, 413, "Payload Too Large");
  assert.deepEqual(runs, []);
});

test("入力を送ると running、message.created、idle の順に流れる", async () => {
  const { app } = setup();
  const { reader } = await connect(app);
  const next = jsonEvents(reader);
  await putConversation(app, "chat:1", { config });
  const conversation = { id: "chat:1", config };

  await postInput(app, "chat:1", { text: "こんにちは" });

  assert.deepEqual(await next(), {
    type: "conversation.running",
    conversation,
  });
  const created = await next();
  assert.equal(created.type, "message.created");
  assert.deepEqual(created.conversation, conversation);
  assert.equal(created.message.text, "echo: こんにちは");
  assert.deepEqual(await next(), {
    type: "conversation.idle",
    conversation,
  });
  await reader.cancel();
});

test("POST /conversations/{id}/messages は 204 を返し、購読者に message.posted が届く", async () => {
  const { app, runs } = setup();
  const { reader } = await connect(app);
  const next = jsonEvents(reader);
  await putConversation(app, "chat:1", { config });

  const res = await postMessage(app, "chat:1", { text: "こんにちは" });

  assert.equal(res.status, 204);
  assert.equal(await res.text(), "");
  const posted = await next();
  assert.equal(posted.type, "message.posted");
  assert.deepEqual(posted.conversation, { id: "chat:1", config });
  assert.equal(posted.message.text, "こんにちは");
  assert.ok(posted.message.id.length > 0);
  assert.equal("correlationId" in posted, false);
  assert.equal(runs.length, 0);
  await reader.cancel();
});

test("POST /conversations/{id}/messages は購読者がいなくても 204 を返す", async () => {
  const { app } = setup();
  await putConversation(app, "chat:1", { config });

  assert.equal(
    (await postMessage(app, "chat:1", { text: "こんにちは" })).status,
    204,
  );
});

test("POST /conversations/{id}/messages は無い会話に 404 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await postMessage(app, "chat:1", { text: "こんにちは" }),
    404,
    "Not Found",
    CONVERSATION_NOT_FOUND,
  );
});

test("POST /conversations/{id}/messages は text が不正なら 400 と text の detail を返す", async () => {
  const { app } = setup();
  await putConversation(app, "chat:1", { config });

  for (const body of [null, {}, { text: "" }, { text: " \n" }, { text: 1 }]) {
    await assertProblem(
      await postMessage(app, "chat:1", body),
      400,
      "Bad Request",
      INVALID_INPUT_TEXT,
    );
  }
});

test("POST /conversations/{id}/messages は余分な項目に 400 を返す", async () => {
  const { app } = setup();
  await putConversation(app, "chat:1", { config });

  for (const extra of [{ correlationId: "a" }, { files: [] }]) {
    await assertProblem(
      await postMessage(app, "chat:1", { text: "こんにちは", ...extra }),
      400,
      "Bad Request",
    );
  }
});

test("POST /conversations/{id}/messages は検査の順序を守り、会話が無くても ID と body の不正は 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await postMessage(app, "-bad", { text: "こんにちは" }),
    400,
    "Bad Request",
    INVALID_ID,
  );
  await assertProblem(
    await postMessage(app, "chat:1", {}),
    400,
    "Bad Request",
    INVALID_INPUT_TEXT,
  );
  await assertProblem(
    await postMessage(app, "chat:1", "{"),
    400,
    "Bad Request",
  );
  const res = await app.request("/conversations/chat:1/messages", {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify({ text: "こんにちは" }),
  });
  await assertProblem(res, 400, "Bad Request");
});

test("POST /conversations/{id}/messages は実行中の会話にも 204 を返して流し、実行を増やさない", async () => {
  const { app, gate, runs } = setup();
  let open!: () => void;
  gate.wait = new Promise<void>((resolve) => {
    open = resolve;
  });
  const { reader } = await connect(app);
  const next = jsonEvents(reader);
  await putConversation(app, "chat:1", { config });
  await postInput(app, "chat:1", { text: "1" });
  assert.equal((await next()).type, "conversation.running");

  const res = await postMessage(app, "chat:1", { text: "こんにちは" });

  assert.equal(res.status, 204);
  const posted = await next();
  assert.equal(posted.type, "message.posted");
  assert.equal(posted.message.text, "こんにちは");
  assert.equal(runs.length, 1);
  open();
  assert.equal((await next()).type, "message.created");
  assert.equal((await next()).type, "conversation.idle");
  await reader.cancel();
});

test("POST /conversations/{id}/stop は在る会話に 204 と空の body を返す", async () => {
  const { app } = setup();
  await putConversation(app, "chat:1", { config });

  const res = await app.request("/conversations/chat:1/stop", {
    method: "POST",
  });

  assert.equal(res.status, 204);
  assert.equal(await res.text(), "");
});

test("POST /conversations/{id}/stop は無い会話に 404、不正な ID に 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await app.request("/conversations/chat:1/stop", { method: "POST" }),
    404,
    "Not Found",
    CONVERSATION_NOT_FOUND,
  );
  await assertProblem(
    await app.request("/conversations/-bad/stop", { method: "POST" }),
    400,
    "Bad Request",
    INVALID_ID,
  );
});

test("GET /conversations/{id} は在る会話に 200 と id・config を返す", async () => {
  const { app } = setup();
  await putConversation(app, "chat:1", { config });

  const res = await app.request("/conversations/chat:1");

  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { id: "chat:1", config });
});

test("GET /conversations/{id} は無い会話に 404、不正な ID に 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await app.request("/conversations/chat:1"),
    404,
    "Not Found",
    CONVERSATION_NOT_FOUND,
  );
  await assertProblem(
    await app.request("/conversations/-bad"),
    400,
    "Bad Request",
    INVALID_ID,
  );
});

test("DELETE /conversations/{id} は在る会話に 204 を返し、消した会話は 404 になる", async () => {
  const { app } = setup();
  await putConversation(app, "chat:1", { config });

  const res = await app.request("/conversations/chat:1", { method: "DELETE" });

  assert.equal(res.status, 204);
  assert.equal(await res.text(), "");
  await assertProblem(
    await postInput(app, "chat:1", { text: "こんにちは" }),
    404,
    "Not Found",
    CONVERSATION_NOT_FOUND,
  );
  assert.equal((await putConversation(app, "chat:1", { config })).status, 201);
});

test("DELETE /conversations/{id} は無い会話に 404、不正な ID に 400 を返す", async () => {
  const { app } = setup();

  await assertProblem(
    await app.request("/conversations/chat:1", { method: "DELETE" }),
    404,
    "Not Found",
    CONVERSATION_NOT_FOUND,
  );
  await assertProblem(
    await app.request("/conversations/-bad", { method: "DELETE" }),
    400,
    "Bad Request",
    INVALID_ID,
  );
});

test("POST /conversations/{id}/inputs は止まる途中なら 503 を返し、会話が無ければ止まる途中でも 404 を返す", async () => {
  const { app, conversations } = setup();
  await putConversation(app, "chat:1", { config });
  await conversations.close();

  await assertProblem(
    await postInput(app, "chat:1", { text: "こんにちは" }),
    503,
    "Service Unavailable",
    "server が止まる途中である。",
  );
  await assertProblem(
    await postInput(app, "chat:2", { text: "こんにちは" }),
    404,
    "Not Found",
    CONVERSATION_NOT_FOUND,
  );
});
