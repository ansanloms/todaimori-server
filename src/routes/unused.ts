import type { createApp } from "../app.ts";

// 定義の生成のように、handler を呼ばない用途へ渡す偽物。呼ばれたら例外を投げる。
const unused = () => {
  throw new Error("使わない。");
};
export const unusedDeps: Parameters<typeof createApp>[0] = {
  schedulers: {
    get: unused,
    list: unused,
    put: unused,
    delete: unused,
  },
  events: { subscribe: unused, publish: unused },
  scheduling: { set: unused, remove: unused },
  conversations: {
    put: unused,
    input: unused,
    stop: unused,
    delete: unused,
    running: unused,
    approvals: unused,
    questions: unused,
    answerApproval: unused,
    answerQuestion: unused,
  },
};
