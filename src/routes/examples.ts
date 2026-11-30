// docs/api/examples の例を TypeScript に写したもの。型は schema から付く。
import type * as v from "valibot";
import type { requestPostApprovalsIdAnswerSchema } from "../schemas/RequestPostApprovalsIdAnswer.ts";
import type { requestPostConversationsIdInputsSchema } from "../schemas/RequestPostConversationsIdInputs.ts";
import type { requestPostQuestionsIdAnswerSchema } from "../schemas/RequestPostQuestionsIdAnswer.ts";
import type { requestPutConversationsIdSchema } from "../schemas/RequestPutConversationsId.ts";
import type { requestPutSchedulersIdSchema } from "../schemas/RequestPutSchedulersId.ts";
import type { responseFailureSchema } from "../schemas/ResponseFailure.ts";
import type { responseGetApprovalsSchema } from "../schemas/ResponseGetApprovals.ts";
import type { responseGetQuestionsSchema } from "../schemas/ResponseGetQuestions.ts";
import type { responseGetSchedulersIdSchema } from "../schemas/ResponseGetSchedulersId.ts";
import type { responseGetSchedulersSchema } from "../schemas/ResponseGetSchedulers.ts";
import type { responsePutConversationsIdSchema } from "../schemas/ResponsePutConversationsId.ts";
import type { responsePutSchedulersIdSchema } from "../schemas/ResponsePutSchedulersId.ts";
import type { ServerEvent } from "../schemas/ServerEvent.ts";

export const RequestPostApprovalsIdAnswer_allow = {
  answer: "allow",
} satisfies v.InferInput<typeof requestPostApprovalsIdAnswerSchema>;

export const RequestPostApprovalsIdAnswer_allowAlways = {
  answer: "allowAlways",
} satisfies v.InferInput<typeof requestPostApprovalsIdAnswerSchema>;

export const RequestPostApprovalsIdAnswer_deny = {
  answer: "deny",
} satisfies v.InferInput<typeof requestPostApprovalsIdAnswerSchema>;

export const RequestPostApprovalsIdAnswer_denyWithComment = {
  answer: "deny",
  comment: "dist は消さずに、ビルドだけ実行してくれ。",
} satisfies v.InferInput<typeof requestPostApprovalsIdAnswerSchema>;

export const RequestPostConversationsIdInputs_default = {
  text: "宿まであと何 km か教えてほしい。",
} satisfies v.InferInput<typeof requestPostConversationsIdInputsSchema>;

export const RequestPostQuestionsIdAnswer_decline = {
  answer: "decline",
} satisfies v.InferInput<typeof requestPostQuestionsIdAnswerSchema>;

export const RequestPostQuestionsIdAnswer_declineWithComment = {
  answer: "decline",
  comment: "宿は後で決めるので、先に経路だけ決めてくれ。",
} satisfies v.InferInput<typeof requestPostQuestionsIdAnswerSchema>;

export const RequestPostQuestionsIdAnswer_reply = {
  answer: "reply",
  answers: [
    {
      labels: ["海沿い"],
    },
    {
      labels: ["朝食"],
    },
  ],
} satisfies v.InferInput<typeof requestPostQuestionsIdAnswerSchema>;

export const RequestPostQuestionsIdAnswer_replyMultiSelect = {
  answer: "reply",
  answers: [
    {
      labels: ["駅前"],
    },
    {
      labels: ["朝食", "夕食"],
    },
  ],
} satisfies v.InferInput<typeof requestPostQuestionsIdAnswerSchema>;

export const RequestPostQuestionsIdAnswer_replyText = {
  answer: "reply",
  answers: [
    {
      text: "駅から近ければ、どちらでもいい。",
    },
    {
      labels: ["夕食"],
      text: "朝は軽いものにしてくれ。",
    },
  ],
} satisfies v.InferInput<typeof requestPostQuestionsIdAnswerSchema>;

export const RequestPutConversationsId_default = {
  config: {
    model: "opus",
    effort: "high",
  },
} satisfies v.InferInput<typeof requestPutConversationsIdSchema>;

export const RequestPutConversationsId_systemPrompt = {
  config: {
    model: "opus",
    effort: "high",
    systemPrompt: "回答は日本語で、結論から先に書く。",
  },
} satisfies v.InferInput<typeof requestPutConversationsIdSchema>;

export const RequestPutSchedulersId_default = {
  input: "今日の予定を教えてほしい。",
  schedule: "0 8 * * *",
  once: false,
} satisfies v.InferInput<typeof requestPutSchedulersIdSchema>;

export const ResponseFailure_approvalCommentNotAllowed = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "comment は answer が deny のときだけ付けられる。",
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_approvalInvalidAnswer = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "answer は allow・allowAlways・deny のいずれかで指定する。",
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_approvalNotFound = {
  type: "about:blank",
  title: "Not Found",
  status: 404,
  detail:
    "指定した承認が存在しない。答えが出た承認、期限が過ぎた承認、打ち切られた承認は消える。",
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_approvalRulesMissing = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "この承認は規則を持たないので、allowAlways では答えられない。",
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_conversationInvalidConfig = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "config に受け付けられない値または項目がある。",
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_conversationInvalidInputText = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "text は 1 文字以上の空白以外の文字を含む文字列で指定する。",
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_conversationNotFound = {
  type: "about:blank",
  title: "Not Found",
  status: 404,
  detail: "指定した会話が存在しない。",
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_default = {
  type: "about:blank",
  title: "Internal Server Error",
  status: 500,
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_invalidId = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail:
    "id は英数字で始まり、英数字と . _ : - だけを含む 128 文字以内の文字列で指定する。",
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_invalidJson = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_questionAnswersCountMismatch = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "answers の個数が questions と違う。",
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_questionAnswersMissing = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "reply には answers を付ける。",
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_questionAnswersNotAllowed = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "answers は answer が reply のときだけ付けられる。",
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_questionCommentNotAllowed = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "comment は answer が decline のときだけ付けられる。",
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_questionLabelUnknown = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "選んだ label が、その質問の options に無い。",
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_questionNotFound = {
  type: "about:blank",
  title: "Not Found",
  status: 404,
  detail:
    "指定した質問が存在しない。答えが出た質問、期限が過ぎた質問、打ち切られた質問は消える。",
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_questionSelectionInvalid = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail:
    "multiSelect が false の質問には、labels を 1 つだけか text だけを指定する。",
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_schedulerInvalidBody = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "body が定義に合わない。",
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_schedulerInvalidSchedule = {
  type: "about:blank",
  title: "Bad Request",
  status: 400,
  detail: "schedule は cron の書式 (分・時・日・月・曜日の 5 欄) で指定する。",
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseFailure_schedulerNotFound = {
  type: "about:blank",
  title: "Not Found",
  status: 404,
  detail: "指定した定期実行が存在しない。",
} satisfies v.InferOutput<typeof responseFailureSchema>;

export const ResponseGetApprovals_default = [
  {
    id: "a-0001",
    conversation: {
      id: "c-0001",
      config: {
        model: "opus",
        effort: "high",
      },
    },
    toolName: "Bash",
    input: {
      command: "npm run build",
    },
    description: "ビルドを実行する。",
    rules: ["Bash(npm run *)"],
    requestedAt: "2026-11-26T09:00:00Z",
    expiresAt: "2026-11-26T09:10:00Z",
  },
  {
    id: "a-0002",
    conversation: {
      id: "c-0001",
      config: {
        model: "opus",
        effort: "high",
      },
    },
    toolName: "Bash",
    input: {
      command: "rm -rf ./dist",
    },
    requestedAt: "2026-11-26T09:01:00Z",
    expiresAt: "2026-11-26T09:11:00Z",
  },
] satisfies v.InferOutput<typeof responseGetApprovalsSchema>;

export const event_approvalRejected = {
  type: "approval.rejected",
  approval: {
    id: "a-0002",
    conversation: {
      id: "c-0001",
      config: {
        model: "opus",
        effort: "high",
      },
    },
    toolName: "Bash",
    input: {
      command: "rm -rf ./dist",
    },
    requestedAt: "2026-11-26T09:01:00Z",
    expiresAt: "2026-11-26T09:11:00Z",
  },
  reason: "declined",
  comment: "dist は消さずに、ビルドだけ実行してくれ。",
} satisfies ServerEvent;

export const event_approvalRequested = {
  type: "approval.requested",
  approval: {
    id: "a-0001",
    conversation: {
      id: "c-0001",
      config: {
        model: "opus",
        effort: "high",
      },
    },
    toolName: "Bash",
    input: {
      command: "npm run build",
    },
    description: "ビルドを実行する。",
    rules: ["Bash(npm run *)"],
    requestedAt: "2026-11-26T09:00:00Z",
    expiresAt: "2026-11-26T09:10:00Z",
  },
} satisfies ServerEvent;

export const event_approvalResolved = {
  type: "approval.resolved",
  approval: {
    id: "a-0001",
    conversation: {
      id: "c-0001",
      config: {
        model: "opus",
        effort: "high",
      },
    },
    toolName: "Bash",
    input: {
      command: "npm run build",
    },
    description: "ビルドを実行する。",
    rules: ["Bash(npm run *)"],
    requestedAt: "2026-11-26T09:00:00Z",
    expiresAt: "2026-11-26T09:10:00Z",
  },
} satisfies ServerEvent;

export const event_conversationIdle = {
  type: "conversation.idle",
  conversation: {
    id: "c-0001",
    config: {
      model: "opus",
      effort: "high",
    },
  },
} satisfies ServerEvent;

export const event_conversationRunning = {
  type: "conversation.running",
  conversation: {
    id: "c-0001",
    config: {
      model: "opus",
      effort: "high",
    },
  },
} satisfies ServerEvent;

export const event_conversationUpdated = {
  type: "conversation.updated",
  conversation: {
    id: "c-0001",
    config: {
      model: "opus",
      effort: "high",
    },
  },
} satisfies ServerEvent;

export const event_failure = {
  type: "failure",
  conversation: {
    id: "c-0001",
    config: {
      model: "opus",
      effort: "high",
    },
  },
  failure: {
    type: "about:blank",
    title: "Internal Server Error",
    status: 500,
    detail: "実行に失敗した。",
  },
} satisfies ServerEvent;

export const event_messageCreated = {
  type: "message.created",
  conversation: {
    id: "c-0001",
    config: {
      model: "opus",
      effort: "high",
    },
  },
  message: {
    id: "m-0001",
    text: "宿まであと 40 km だ。",
  },
} satisfies ServerEvent;

export const event_questionRejected = {
  type: "question.rejected",
  question: {
    id: "q-0001",
    conversation: {
      id: "c-0001",
      config: {
        model: "opus",
        effort: "high",
      },
    },
    questions: [
      {
        question: "宿はどちらにする？",
        header: "宿",
        options: [
          {
            label: "駅前",
            description: "駅から徒歩 1 分の宿。",
          },
          {
            label: "海沿い",
            description: "海が見える宿。駅からは遠い。",
          },
        ],
        multiSelect: false,
      },
      {
        question: "食事はどれを付ける？",
        header: "食事",
        options: [
          {
            label: "朝食",
            description: "朝の食事。",
          },
          {
            label: "夕食",
            description: "夜の食事。",
          },
        ],
        multiSelect: true,
      },
    ],
    requestedAt: "2026-11-27T09:00:00Z",
    expiresAt: "2026-11-27T09:10:00Z",
  },
  reason: "declined",
  comment: "宿は後で決めるので、先に経路だけ決めてくれ。",
} satisfies ServerEvent;

export const event_questionRequested = {
  type: "question.requested",
  question: {
    id: "q-0001",
    conversation: {
      id: "c-0001",
      config: {
        model: "opus",
        effort: "high",
      },
    },
    questions: [
      {
        question: "宿はどちらにする？",
        header: "宿",
        options: [
          {
            label: "駅前",
            description: "駅から徒歩 1 分の宿。",
          },
          {
            label: "海沿い",
            description: "海が見える宿。駅からは遠い。",
          },
        ],
        multiSelect: false,
      },
      {
        question: "食事はどれを付ける？",
        header: "食事",
        options: [
          {
            label: "朝食",
            description: "朝の食事。",
          },
          {
            label: "夕食",
            description: "夜の食事。",
          },
        ],
        multiSelect: true,
      },
    ],
    requestedAt: "2026-11-27T09:00:00Z",
    expiresAt: "2026-11-27T09:10:00Z",
  },
} satisfies ServerEvent;

export const event_questionResolved = {
  type: "question.resolved",
  question: {
    id: "q-0001",
    conversation: {
      id: "c-0001",
      config: {
        model: "opus",
        effort: "high",
      },
    },
    questions: [
      {
        question: "宿はどちらにする？",
        header: "宿",
        options: [
          {
            label: "駅前",
            description: "駅から徒歩 1 分の宿。",
          },
          {
            label: "海沿い",
            description: "海が見える宿。駅からは遠い。",
          },
        ],
        multiSelect: false,
      },
      {
        question: "食事はどれを付ける？",
        header: "食事",
        options: [
          {
            label: "朝食",
            description: "朝の食事。",
          },
          {
            label: "夕食",
            description: "夜の食事。",
          },
        ],
        multiSelect: true,
      },
    ],
    requestedAt: "2026-11-27T09:00:00Z",
    expiresAt: "2026-11-27T09:10:00Z",
  },
  answers: [
    {
      labels: ["海沿い"],
    },
    {
      labels: ["朝食", "夕食"],
    },
  ],
} satisfies ServerEvent;

export const event_schedulerTriggered = {
  type: "scheduler.triggered",
  scheduler: {
    id: "discord:morning-brief",
    input: "今日の予定を教えてほしい。",
    schedule: "0 8 * * *",
    once: false,
  },
  trigger: "schedule",
} satisfies ServerEvent;

export const ResponseGetQuestions_default = [
  {
    id: "q-0001",
    conversation: {
      id: "c-0001",
      config: {
        model: "opus",
        effort: "high",
      },
    },
    questions: [
      {
        question: "宿はどちらにする？",
        header: "宿",
        options: [
          {
            label: "駅前",
            description: "駅から徒歩 1 分の宿。",
          },
          {
            label: "海沿い",
            description: "海が見える宿。駅からは遠い。",
          },
        ],
        multiSelect: false,
      },
      {
        question: "食事はどれを付ける？",
        header: "食事",
        options: [
          {
            label: "朝食",
            description: "朝の食事。",
          },
          {
            label: "夕食",
            description: "夜の食事。",
          },
        ],
        multiSelect: true,
      },
    ],
    requestedAt: "2026-11-27T09:00:00Z",
    expiresAt: "2026-11-27T09:10:00Z",
  },
] satisfies v.InferOutput<typeof responseGetQuestionsSchema>;

export const ResponseGetSchedulers_default = [
  {
    id: "discord:morning-brief",
    input: "今日の予定を教えてほしい。",
    schedule: "0 8 * * *",
    once: false,
  },
  {
    id: "discord:memory-digest",
    input: "昨日の記録を読み、memory を整理してほしい。",
    schedule: "30 4 * * *",
    once: false,
  },
] satisfies v.InferOutput<typeof responseGetSchedulersSchema>;

export const ResponseGetSchedulersId_default = {
  id: "discord:morning-brief",
  input: "今日の予定を教えてほしい。",
  schedule: "0 8 * * *",
  once: false,
} satisfies v.InferOutput<typeof responseGetSchedulersIdSchema>;

export const ResponsePutConversationsId_default = {
  id: "c-0001",
  config: {
    model: "opus",
    effort: "high",
  },
} satisfies v.InferOutput<typeof responsePutConversationsIdSchema>;

export const ResponsePutConversationsId_systemPrompt = {
  id: "c-0001",
  config: {
    model: "opus",
    effort: "high",
    systemPrompt: "回答は日本語で、結論から先に書く。",
  },
} satisfies v.InferOutput<typeof responsePutConversationsIdSchema>;

export const ResponsePutSchedulersId_default = {
  id: "discord:morning-brief",
  input: "今日の予定を教えてほしい。",
  schedule: "0 8 * * *",
  once: false,
} satisfies v.InferOutput<typeof responsePutSchedulersIdSchema>;
