// OpenAPI の定義に載せる例。型は schema から付く。
import type { ServerEvent } from "../schemas/ServerEvent.ts";

export const ResponseGetEvents_approvalRejected = {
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
export const ResponseGetEvents_approvalRequested = {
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
export const ResponseGetEvents_approvalResolved = {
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
export const ResponseGetEvents_conversationIdle = {
  type: "conversation.idle",
  conversation: {
    id: "c-0001",
    config: {
      model: "opus",
      effort: "high",
    },
  },
} satisfies ServerEvent;
export const ResponseGetEvents_conversationRunning = {
  type: "conversation.running",
  conversation: {
    id: "c-0001",
    config: {
      model: "opus",
      effort: "high",
    },
  },
} satisfies ServerEvent;
export const ResponseGetEvents_conversationUpdated = {
  type: "conversation.updated",
  conversation: {
    id: "c-0001",
    config: {
      model: "opus",
      effort: "high",
    },
  },
} satisfies ServerEvent;
export const ResponseGetEvents_failure = {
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
    detail: "実行が失敗した: assistant message の error: rate_limit",
  },
} satisfies ServerEvent;
export const ResponseGetEvents_messageDelta = {
  type: "message.delta",
  conversation: {
    id: "c-0001",
    config: {
      model: "opus",
      effort: "high",
    },
  },
  message: {
    id: "m-0001",
  },
  text: "宿まであと ",
} satisfies ServerEvent;
export const ResponseGetEvents_messageCreated = {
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
export const ResponseGetEvents_messagePosted = {
  type: "message.posted",
  conversation: {
    id: "c-0001",
    config: {
      model: "opus",
      effort: "high",
    },
  },
  message: {
    id: "m-0002",
    text: "宿に着いたら声をかけてほしい。",
  },
} satisfies ServerEvent;
export const ResponseGetEvents_questionRejected = {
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
export const ResponseGetEvents_questionRequested = {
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
export const ResponseGetEvents_questionResolved = {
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
export const ResponseGetEvents_schedulerTriggered = {
  type: "scheduler.triggered",
  scheduler: {
    id: "discord:morning-brief",
    input: "今日の予定を教えてほしい。",
    schedule: "0 8 * * *",
    once: false,
  },
  trigger: "schedule",
} satisfies ServerEvent;
