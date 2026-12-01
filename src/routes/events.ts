import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { describeRoute } from "hono-openapi";
import type { Conversations } from "../conversations/conversations.ts";
import type { EventHub } from "../events/events.ts";
import type { ServerEvent } from "../schemas/ServerEvent.ts";
import {
  event_approvalRejected,
  event_approvalRequested,
  event_approvalResolved,
  event_conversationIdle,
  event_conversationRunning,
  event_conversationUpdated,
  event_failure,
  event_messageCreated,
  event_questionRejected,
  event_questionRequested,
  event_questionResolved,
  event_schedulerTriggered,
} from "../examples/ResponseGetEvents.ts";
import { operationDescription, r500, sseResponse } from "./responses.ts";

// イベントを流さない間も、この間隔でコメント行を流す。
const KEEP_ALIVE_INTERVAL_MS = 15_000;

// 接続ごとに、送れていない書き込みの数の上限。読まない client の分が server のメモリに溜まり続けないよう、超えたら切る。
// 古いイベントだけを捨てて接続を保つ形は採らない。切った接続に送れていなかったイベントは届かない。client は繋ぎ直して、接続直後の再現を受け取る。
export const MAX_PENDING_WRITES = 1000;

export function createEventsRoutes(deps: {
  events: EventHub;
  conversations: Conversations;
}): Hono {
  const app = new Hono();

  // Last-Event-ID は読まない。event・id・retry は使わず、data だけを流す。
  // 接続直後に、答えを待っていない実行中の会話の conversation.running と、待っている承認・質問の requested を流す。
  // scheduler.triggered は再現に含めない。
  // 再現と購読の間でイベントを取りこぼさないよう、先に購読して再現を書き終えるまで溜め、その後に溜めた分を流す。
  // Hono は HEAD を GET の handler で処理して body を捨てる。stream は cancel されず
  // onAbort も呼ばれないので、HEAD では購読も timer も作らず body 無しで返す。
  app.get(
    "/events",
    describeRoute({
      operationId: "getEvents",
      summary: "イベントの購読。",
      tags: ["events"],
      description: operationDescription("getEvents"),
      responses: {
        200: sseResponse("処理に成功した場合。", {
          conversationRunning: event_conversationRunning,
          messageCreated: event_messageCreated,
          conversationIdle: event_conversationIdle,
          failure: event_failure,
          conversationUpdated: event_conversationUpdated,
          approvalRequested: event_approvalRequested,
          approvalResolved: event_approvalResolved,
          approvalRejected: event_approvalRejected,
          questionRequested: event_questionRequested,
          questionResolved: event_questionResolved,
          questionRejected: event_questionRejected,
          schedulerTriggered: event_schedulerTriggered,
        }),
        500: r500,
      },
    }),
    (c) => {
      if (c.req.method === "HEAD") {
        return c.body(null, 200, { "Content-Type": "text/event-stream" });
      }
      return streamSSE(c, async (stream) => {
        // 書き込みは待たない。読まない client が 1 つあっても、他の client と発火の応答を止めない。
        // 代わりに、送れていない (Promise が解決していない) 書き込みを数え、上限を超えた接続は切る。
        let pending = 0;
        let closed = false;
        const track = (written: Promise<unknown>) => {
          pending += 1;
          const settle = () => {
            pending -= 1;
          };
          written.then(settle, settle);
          if (pending > MAX_PENDING_WRITES) {
            // abort は onAbort を呼ぶので、購読の解除と callback の終了もそこで済む。
            cleanup();
            void stream.abort();
          }
        };
        const write = (event: ServerEvent) => {
          if (closed) {
            return;
          }
          track(stream.writeSSE({ data: JSON.stringify(event) }));
        };
        let buffered: ServerEvent[] | undefined = [];
        const unsubscribe = deps.events.subscribe((event) => {
          if (buffered === undefined) {
            write(event);
          } else {
            buffered.push(event);
          }
        });
        const timer = setInterval(() => {
          if (!closed) {
            track(stream.write(": keep-alive\n\n"));
          }
        }, KEEP_ALIVE_INTERVAL_MS);
        const cleanup = () => {
          if (closed) {
            return;
          }
          closed = true;
          unsubscribe();
          clearInterval(timer);
        };

        // 切断まで callback を終えない。終えると stream が閉じる。
        const aborted = new Promise<void>((resolve) => {
          stream.onAbort(() => {
            cleanup();
            resolve();
          });
        });

        try {
          for (const conversation of await deps.conversations.running()) {
            write({ type: "conversation.running", conversation });
          }
          for (const approval of await deps.conversations.approvals()) {
            write({ type: "approval.requested", approval });
          }
          for (const question of await deps.conversations.questions()) {
            write({ type: "question.requested", question });
          }
        } catch (err) {
          // 再現できなければ、切断だけで伝える。
          cleanup();
          throw err;
        }
        const replayed = buffered;
        buffered = undefined;
        for (const event of replayed) {
          write(event);
        }
        await aborted;
      });
    },
  );

  return app;
}
