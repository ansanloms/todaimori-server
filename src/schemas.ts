// OpenAPI の定義の正本。valibot の schema から、検査と型と定義を出す。
// description の md は docs/api から読むだけで、ここでは書かない。
import { readFileSync } from "node:fs";
import * as path from "node:path";
import * as v from "valibot";

const DOCS_API = path.join(import.meta.dirname, "../docs/api");
export const readDoc = (file: string) =>
  readFileSync(path.join(DOCS_API, file), "utf8");
const sd = (name: string) =>
  readDoc(`components/schemas/descriptions/${name}.md`);

// 名前付きの schema から $ref を組む。名前は v.metadata({ ref }) から引くので、文字列の取り違えは起きない。
// 指す先が components に登録されるかどうかは別の話で、openapi.ts で登録する。
export const refOf = (schema: Parameters<typeof v.getMetadata>[0]) => {
  const { ref } = v.getMetadata(schema);
  if (typeof ref !== "string") {
    throw new Error("schema に v.metadata({ ref }) が無い");
  }
  return { $ref: `#/components/schemas/${ref}` };
};

// ---- 共通の部品 -------------------------------------------------------------
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]*$/;
const nonBlank = (desc: string) =>
  v.pipe(v.string(), v.minLength(1), v.regex(/\S/), v.description(desc));
const nonEmpty = (desc: string) =>
  v.pipe(v.string(), v.minLength(1), v.description(desc));
const clientId = (desc: string) =>
  v.pipe(
    v.string(),
    v.minLength(1),
    v.maxLength(128),
    v.regex(ID_PATTERN),
    v.description(desc),
  );
// format: date-time。valibot の isoTimestamp が JSON Schema の format date-time になる。
const timestamp = (desc: string) =>
  v.pipe(v.string(), v.isoTimestamp(), v.description(desc));

// ---- Enum ------------------------------------------------------------------
export const enumApprovalAnswerSchema = v.pipe(
  v.picklist(["allow", "allowAlways", "deny"]),
  v.description(sd("EnumApprovalAnswer")),
  v.metadata({ ref: "EnumApprovalAnswer" }),
);
export const enumApprovalRejectReasonSchema = v.pipe(
  v.picklist(["declined", "expired", "cancelled"]),
  v.description(sd("EnumApprovalRejectReason")),
  v.metadata({ ref: "EnumApprovalRejectReason" }),
);
export const enumQuestionAnswerSchema = v.pipe(
  v.picklist(["reply", "decline"]),
  v.description(sd("EnumQuestionAnswer")),
  v.metadata({ ref: "EnumQuestionAnswer" }),
);
export const enumQuestionRejectReasonSchema = v.pipe(
  v.picklist(["declined", "expired", "cancelled"]),
  v.description(sd("EnumQuestionRejectReason")),
  v.metadata({ ref: "EnumQuestionRejectReason" }),
);
export const enumSchedulerTriggerSchema = v.pipe(
  v.picklist(["schedule", "manual"]),
  v.description(sd("EnumSchedulerTrigger")),
  v.metadata({ ref: "EnumSchedulerTrigger" }),
);

// ---- 資源 --------------------------------------------------------------------
export const conversationConfigEntries = {
  model: nonEmpty("モデルの名前。エイリアスでも完全な名前でもよい。"),
  effort: nonEmpty("推論の強さ。値はエンジンごとに違う。"),
  systemPrompt: v.optional(
    nonBlank(
      "追加の指示。エンジンの既定の指示の後ろに足す。server は中身を解釈しない。空白だけの文字列は受け付けない。",
    ),
  ),
};
export const conversationConfigSchema = v.pipe(
  v.object(conversationConfigEntries),
  v.description(sd("ConversationConfig")),
  v.metadata({ ref: "ConversationConfig" }),
);

export const conversationSchema = v.pipe(
  v.object({
    id: clientId(
      "会話の ID。client が決める。server は中身を解釈しない。英数字で始まり、英数字と `.` `_` `:` `-` を使える。大文字と小文字を区別し、正規化しない。",
    ),
    config: conversationConfigSchema,
  }),
  v.description(sd("Conversation")),
  v.metadata({ ref: "Conversation" }),
);

export const failureSchema = v.pipe(
  v.object({
    // format: uri-reference に当たる valibot の action は無い。metadata で keyword を足すだけで、valibot は検査しない。
    type: v.pipe(
      v.string(),
      v.description(
        "常に `about:blank` である。失敗の種別を識別する値は持たない。",
      ),
      v.metadata({ format: "uri-reference" }),
    ),
    title: v.pipe(
      v.string(),
      v.description("問題の種別の短い要約。人が読むための文である。"),
    ),
    status: v.pipe(
      v.number(),
      v.integer(),
      v.minValue(100),
      v.maxValue(599),
      v.description(
        "HTTP ステータスコード。failure イベントの `failure` では 500 である。",
      ),
    ),
    detail: v.optional(
      v.pipe(v.string(), v.description("今回起きた問題に固有の説明。")),
    ),
    instance: v.optional(
      v.pipe(
        v.string(),
        v.description("今回起きた問題を識別する URI reference。"),
        v.metadata({ format: "uri-reference" }),
      ),
    ),
  }),
  v.description(sd("Failure")),
  v.metadata({ ref: "Failure" }),
);

export const approvalSchema = v.pipe(
  v.object({
    id: nonEmpty("承認の ID。server が発行する不透明な文字列である。"),
    conversation: v.pipe(
      conversationSchema,
      v.description("承認を求めている会話。"),
    ),
    toolName: nonEmpty("ツールの名前。"),
    // 現行は type: object だけ。v.looseObject({}) は properties: {} を出し、Redocly の no-invalid-media-type-examples が
    // それを閉じた object とみなして例を落とす (試した)。v.record は propertyNames と additionalProperties: {} を出し、通る。
    input: v.pipe(
      v.record(v.string(), v.unknown()),
      v.description("ツールへの入力。中身はツールごとに違うので定めない。"),
    ),
    description: v.optional(v.pipe(v.string(), v.description("承認の説明。"))),
    rules: v.optional(
      v.pipe(
        v.array(v.pipe(v.string(), v.minLength(1))),
        v.minLength(1),
        v.description(
          "「今後は聞かない」で答えたときに覚える規則の表示用の文字列。例は `Bash(npm run *)` である。この項目が無い承認には「今後は聞かない」で答えられない。`allowAlways` で答えると、ここに挙げた規則をすべて覚える。client は中身を解釈せず、表示だけに使う。",
        ),
      ),
    ),
    requestedAt: timestamp("承認を求めた時刻。"),
    expiresAt: timestamp("承認の期限。"),
  }),
  v.description(sd("Approval")),
  v.metadata({ ref: "Approval" }),
);

export const messageSchema = v.pipe(
  v.object({
    id: nonEmpty("Message の ID。server が発行する不透明な文字列である。"),
    text: v.pipe(
      v.string(),
      v.description("応答の本文。まとまりの全文である。"),
    ),
  }),
  v.description(sd("Message")),
  v.metadata({ ref: "Message" }),
);

export const questionOptionSchema = v.pipe(
  v.object({
    label: nonEmpty("選択肢の表示名。答えの `labels` にはこの値を入れる。"),
    description: v.pipe(v.string(), v.description("選択肢の説明。")),
  }),
  v.description(sd("QuestionOption")),
  v.metadata({ ref: "QuestionOption" }),
);

export const questionItemSchema = v.pipe(
  v.object({
    question: nonEmpty("質問の文面。"),
    header: v.pipe(
      v.string(),
      v.minLength(1),
      v.maxLength(12),
      v.description("質問を表す短いラベル。"),
    ),
    options: v.pipe(
      v.array(questionOptionSchema),
      v.minLength(2),
      v.maxLength(4),
      v.description(
        "選択肢。自由入力は必ず受け付けるので、「その他」の選択肢は含めない。",
      ),
    ),
    multiSelect: v.pipe(
      v.boolean(),
      v.description(
        "複数の選択肢を選べるかどうか。`false` なら選択肢を 1 つだけ選ぶか、自由入力で答える。",
      ),
    ),
  }),
  v.description(sd("QuestionItem")),
  v.metadata({ ref: "QuestionItem" }),
);

export const questionSchema = v.pipe(
  v.object({
    id: nonEmpty("質問の ID。server が発行する不透明な文字列である。"),
    conversation: v.pipe(
      conversationSchema,
      v.description("質問を投げている会話。"),
    ),
    questions: v.pipe(
      v.array(questionItemSchema),
      v.minLength(1),
      v.maxLength(4),
      v.description(
        "利用者に聞く個々の質問。どの質問にも自由入力の答えを必ず受け付けるので、`options` に「その他」の選択肢は含めない。自由入力の欄は client が自分で用意する。",
      ),
    ),
    requestedAt: timestamp("質問した時刻。"),
    expiresAt: timestamp("質問の期限。"),
  }),
  v.description(sd("Question")),
  v.metadata({ ref: "Question" }),
);

export const questionAnswerSchema = v.pipe(
  v.strictObject({
    labels: v.optional(
      v.pipe(
        v.array(v.pipe(v.string(), v.minLength(1))),
        v.minLength(1),
        // uniqueItems に当たる valibot の action は無い。検査は v.check、keyword は metadata で別々に足す。
        v.check(
          (xs) => new Set(xs).size === xs.length,
          "labels に重複がある。",
        ),
        v.description("選んだ選択肢の `label`。"),
        v.metadata({ uniqueItems: true }),
      ),
    ),
    text: v.optional(nonBlank("自由入力の答え。")),
  }),
  v.minEntries(1),
  v.description(sd("QuestionAnswer")),
  v.metadata({ ref: "QuestionAnswer" }),
);

const schedulerInput = () =>
  nonBlank(
    "知らせと一緒に client へ渡す中身。server は解釈しない。空白だけの文字列は受け付けない。",
  );
const schedulerSchedule = () =>
  nonEmpty(
    "知らせを流す時刻。cron の書式 (分・時・日・月・曜日の 5 欄) で書く。時刻は server の時間帯で解釈する。",
  );

export const schedulerSchema = v.pipe(
  v.object({
    id: clientId(
      "定期実行の ID。client が決める。英数字で始まり、英数字と `.` `_` `:` `-` を使える。大文字と小文字を区別し、正規化しない。",
    ),
    input: schedulerInput(),
    schedule: schedulerSchedule(),
    once: v.pipe(
      v.boolean(),
      v.description(
        "true なら、時刻が来た時点で定義を消す。受け取る client が居なくても消える。手で発火しても消えない。",
      ),
    ),
  }),
  v.description(sd("Scheduler")),
  v.metadata({ ref: "Scheduler" }),
);

// ---- イベント --------------------------------------------------------------------
const evType = <T extends string>(t: T) =>
  v.pipe(v.literal(t), v.description("イベントの種別。"));

export const serverEventConversationRunningSchema = v.pipe(
  v.object({
    type: evType("conversation.running"),
    conversation: conversationSchema,
  }),
  v.description(sd("ServerEventConversationRunning")),
  v.metadata({ ref: "ServerEventConversationRunning" }),
);
export const serverEventConversationIdleSchema = v.pipe(
  v.object({
    type: evType("conversation.idle"),
    conversation: conversationSchema,
  }),
  v.description(sd("ServerEventConversationIdle")),
  v.metadata({ ref: "ServerEventConversationIdle" }),
);
export const serverEventConversationUpdatedSchema = v.pipe(
  v.object({
    type: evType("conversation.updated"),
    conversation: conversationSchema,
  }),
  v.description(sd("ServerEventConversationUpdated")),
  v.metadata({ ref: "ServerEventConversationUpdated" }),
);
export const serverEventMessageCreatedSchema = v.pipe(
  v.object({
    type: evType("message.created"),
    conversation: conversationSchema,
    message: messageSchema,
  }),
  v.description(sd("ServerEventMessageCreated")),
  v.metadata({ ref: "ServerEventMessageCreated" }),
);
export const serverEventFailureSchema = v.pipe(
  v.object({
    type: evType("failure"),
    conversation: conversationSchema,
    failure: failureSchema,
  }),
  v.description(sd("ServerEventFailure")),
  v.metadata({ ref: "ServerEventFailure" }),
);
export const serverEventApprovalRequestedSchema = v.pipe(
  v.object({ type: evType("approval.requested"), approval: approvalSchema }),
  v.description(sd("ServerEventApprovalRequested")),
  v.metadata({ ref: "ServerEventApprovalRequested" }),
);
export const serverEventApprovalResolvedSchema = v.pipe(
  v.object({ type: evType("approval.resolved"), approval: approvalSchema }),
  v.description(sd("ServerEventApprovalResolved")),
  v.metadata({ ref: "ServerEventApprovalResolved" }),
);
export const serverEventApprovalRejectedSchema = v.pipe(
  v.object({
    type: evType("approval.rejected"),
    approval: approvalSchema,
    reason: enumApprovalRejectReasonSchema,
    comment: v.optional(
      nonBlank(
        "拒否で付けられた理由。`reason` が `declined` で、答えに `comment` が付いていたときだけ持つ。",
      ),
    ),
  }),
  v.description(sd("ServerEventApprovalRejected")),
  v.metadata({ ref: "ServerEventApprovalRejected" }),
);
export const serverEventQuestionRequestedSchema = v.pipe(
  v.object({ type: evType("question.requested"), question: questionSchema }),
  v.description(sd("ServerEventQuestionRequested")),
  v.metadata({ ref: "ServerEventQuestionRequested" }),
);
export const serverEventQuestionResolvedSchema = v.pipe(
  v.object({
    type: evType("question.resolved"),
    question: questionSchema,
    answers: v.pipe(
      v.array(questionAnswerSchema),
      v.minLength(1),
      v.maxLength(4),
      v.description(
        "確定した答え。`question` の `questions` と同じ順序・同じ個数である。",
      ),
    ),
  }),
  v.description(sd("ServerEventQuestionResolved")),
  v.metadata({ ref: "ServerEventQuestionResolved" }),
);
export const serverEventQuestionRejectedSchema = v.pipe(
  v.object({
    type: evType("question.rejected"),
    question: questionSchema,
    reason: enumQuestionRejectReasonSchema,
    comment: v.optional(
      nonBlank(
        "断るときに付けられた理由。`reason` が `declined` で、答えに `comment` が付いていたときだけ持つ。",
      ),
    ),
  }),
  v.description(sd("ServerEventQuestionRejected")),
  v.metadata({ ref: "ServerEventQuestionRejected" }),
);
export const serverEventSchedulerTriggeredSchema = v.pipe(
  v.object({
    type: evType("scheduler.triggered"),
    scheduler: schedulerSchema,
    trigger: enumSchedulerTriggerSchema,
  }),
  v.description(sd("ServerEventSchedulerTriggered")),
  v.metadata({ ref: "ServerEventSchedulerTriggered" }),
);

export const serverEventSchema = v.pipe(
  v.variant("type", [
    serverEventConversationRunningSchema,
    serverEventConversationIdleSchema,
    serverEventConversationUpdatedSchema,
    serverEventMessageCreatedSchema,
    serverEventFailureSchema,
    serverEventApprovalRequestedSchema,
    serverEventApprovalResolvedSchema,
    serverEventApprovalRejectedSchema,
    serverEventQuestionRequestedSchema,
    serverEventQuestionResolvedSchema,
    serverEventQuestionRejectedSchema,
    serverEventSchedulerTriggeredSchema,
  ]),
  v.description(sd("ServerEvent")),
  v.metadata({ ref: "ServerEvent" }),
);

// SSE の 1 イベント。data は JSON 文字列。
// contentMediaType と contentSchema は valibot の機能から出せない。metadata で keyword を足し、$ref は手書きする。
// v.parseJson() を pipe に入れると、応答 (output) の向きでは data が serverEventSchema の object として出てしまうので使わない。
export const responseGetEventsSchema = v.pipe(
  v.object({
    data: v.pipe(
      v.string(),
      v.description("イベントの本体。JSON 文字列である。"),
      v.metadata({
        contentMediaType: "application/json",
        contentSchema: refOf(serverEventSchema),
      }),
    ),
  }),
  v.description(sd("ResponseGetEvents")),
  v.metadata({ ref: "ResponseGetEvents" }),
);

// ---- 要求 -----------------------------------------------------------------------
// 現行: type: object / required: [answer] / properties.answer: $ref enumApprovalAnswerSchema に oneOf を並べる。
// valibot では object と variant の intersect にする (allOf になる)。
export const requestPostApprovalsIdAnswerSchema = v.pipe(
  v.intersect([
    v.object({ answer: enumApprovalAnswerSchema }),
    v.variant("answer", [
      v.strictObject({ answer: v.literal("allow") }),
      v.strictObject({ answer: v.literal("allowAlways") }),
      v.strictObject({
        answer: v.literal("deny"),
        comment: v.optional(
          nonBlank(
            "拒否の理由。AI に渡る。`answer` が `deny` のときだけ付けられる。",
          ),
        ),
      }),
    ]),
  ]),
  v.description(sd("RequestPostApprovalsIdAnswer")),
  v.metadata({ ref: "RequestPostApprovalsIdAnswer" }),
);

export const requestPostConversationsIdInputsSchema = v.pipe(
  v.strictObject({
    text: nonBlank("入力の本文。空白だけの文字列は受け付けない。"),
  }),
  v.description(sd("RequestPostConversationsIdInputs")),
  v.metadata({ ref: "RequestPostConversationsIdInputs" }),
);

export const requestPostQuestionsIdAnswerSchema = v.pipe(
  v.intersect([
    v.object({ answer: enumQuestionAnswerSchema }),
    v.variant("answer", [
      v.strictObject({
        answer: v.literal("reply"),
        answers: v.pipe(
          v.array(questionAnswerSchema),
          v.minLength(1),
          v.maxLength(4),
          v.description(
            "質問の `questions` と同じ順序・同じ個数の答え。`answer` が `reply` のときは必須で、`decline` のときは付けられない。",
          ),
        ),
      }),
      v.strictObject({
        answer: v.literal("decline"),
        comment: v.optional(
          nonBlank(
            "断る理由。AI に渡る。`answer` が `decline` のときだけ付けられる。",
          ),
        ),
      }),
    ]),
  ]),
  v.description(sd("RequestPostQuestionsIdAnswer")),
  v.metadata({ ref: "RequestPostQuestionsIdAnswer" }),
);

// 現行: config: { unevaluatedProperties: false, allOf: [$ref conversationConfigSchema] }。
// intersect([conversationConfigSchema]) が allOf: [$ref] になる。unevaluatedProperties は valibot の機能から出せないので metadata で足す。
// valibot の intersect は未知の項目を弾かないので、検査は v.check で別に足す (v.check は JSON Schema に出ない)。
const configKeys = new Set(Object.keys(conversationConfigEntries));
export const requestPutConversationsIdSchema = v.pipe(
  v.strictObject({
    // v.object・v.looseObject は未知の項目を写すときに constructor・prototype・__proto__ を黙って落とすので、
    // 落とした後の値に check を置くとこの 3 つが見えない。intersect は各 schema に検査前の入力を渡すので、
    // 2 つ目に v.unknown() + v.check を入れて、入力そのものを見る。v.unknown() は JSON Schema で {} になるので、
    // 従来 (looseObject({})) と同じ { type: object, properties: {}, required: [] } を metadata で足す。
    config: v.pipe(
      v.intersect([
        conversationConfigSchema,
        v.pipe(
          v.unknown(),
          v.check(
            (c) =>
              typeof c !== "object" ||
              c === null ||
              Array.isArray(c) ||
              Reflect.ownKeys(c).every(
                (k) => typeof k === "string" && configKeys.has(k),
              ),
            "config に未知の項目がある。",
          ),
          v.metadata({ type: "object", properties: {}, required: [] }),
        ),
      ]),
      v.metadata({ unevaluatedProperties: false }),
    ),
  }),
  v.description(sd("RequestPutConversationsId")),
  v.metadata({ ref: "RequestPutConversationsId" }),
);

export const requestPutSchedulersIdSchema = v.pipe(
  v.strictObject({
    input: schedulerInput(),
    schedule: schedulerSchedule(),
    once: v.optional(
      v.pipe(
        v.boolean(),
        v.description(
          "true なら、時刻が来た時点で定義を消す。受け取る client が居なくても消える。手で発火しても消えない。省くと false である。",
        ),
      ),
      false,
    ),
  }),
  v.description(sd("RequestPutSchedulersId")),
  v.metadata({ ref: "RequestPutSchedulersId" }),
);

// ---- 応答 -----------------------------------------------------------------------
export const responseFailureSchema = v.pipe(
  v.intersect([failureSchema]),
  v.description(sd("ResponseFailure")),
  v.metadata({ ref: "ResponseFailure" }),
);
export const responseGetApprovalsSchema = v.pipe(
  v.array(approvalSchema),
  v.description(sd("ResponseGetApprovals")),
  v.metadata({ ref: "ResponseGetApprovals" }),
);
export const responseGetQuestionsSchema = v.pipe(
  v.array(questionSchema),
  v.description(sd("ResponseGetQuestions")),
  v.metadata({ ref: "ResponseGetQuestions" }),
);
export const responseGetSchedulersSchema = v.pipe(
  v.array(schedulerSchema),
  v.description(sd("ResponseGetSchedulers")),
  v.metadata({ ref: "ResponseGetSchedulers" }),
);
export const responseGetSchedulersIdSchema = v.pipe(
  v.intersect([schedulerSchema]),
  v.description(sd("ResponseGetSchedulersId")),
  v.metadata({ ref: "ResponseGetSchedulersId" }),
);
export const responsePutConversationsIdSchema = v.pipe(
  v.intersect([conversationSchema]),
  v.description(sd("ResponsePutConversationsId")),
  v.metadata({ ref: "ResponsePutConversationsId" }),
);
export const responsePutSchedulersIdSchema = v.pipe(
  v.intersect([schedulerSchema]),
  v.description(sd("ResponsePutSchedulersId")),
  v.metadata({ ref: "ResponsePutSchedulersId" }),
);

// ---- path parameter ---------------------------------------------------------------
const pd = (name: string) =>
  readDoc(`components/parameters/descriptions/${name}.md`);
export const approvalIdSchema = v.pipe(
  v.object({
    id: v.pipe(v.string(), v.minLength(1), v.description(pd("ApprovalId"))),
  }),
  v.metadata({ ref: "ApprovalId" }),
);
export const questionIdSchema = v.pipe(
  v.object({
    id: v.pipe(v.string(), v.minLength(1), v.description(pd("QuestionId"))),
  }),
  v.metadata({ ref: "QuestionId" }),
);
export const conversationIdSchema = v.pipe(
  v.object({
    id: v.pipe(
      v.string(),
      v.minLength(1),
      v.maxLength(128),
      v.regex(ID_PATTERN),
      v.description(pd("ConversationId")),
    ),
  }),
  v.metadata({ ref: "ConversationId" }),
);
export const schedulerIdSchema = v.pipe(
  v.object({
    id: v.pipe(
      v.string(),
      v.minLength(1),
      v.maxLength(128),
      v.regex(ID_PATTERN),
      v.description(pd("SchedulerId")),
    ),
  }),
  v.metadata({ ref: "SchedulerId" }),
);

// ---- 型 ---------------------------------------------------------------------------
export type Conversation = v.InferOutput<typeof conversationSchema>;
export type ConversationConfig = v.InferOutput<typeof conversationConfigSchema>;
export type Failure = v.InferOutput<typeof failureSchema>;
export type Scheduler = v.InferOutput<typeof schedulerSchema>;
export type ServerEvent = v.InferOutput<typeof serverEventSchema>;
