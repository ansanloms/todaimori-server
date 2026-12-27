import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { describeRoute } from "hono-openapi";
import type { Logger } from "../logging/logging.ts";
import type { Conversations } from "../conversations/conversations.ts";
import type { EventHub } from "../events/events.ts";
import type { EventStreams } from "../events/streams.ts";
import type { ServerEvent } from "../schemas/ServerEvent.ts";
import {
  ResponseGetEvents_approvalRejected,
  ResponseGetEvents_approvalRequested,
  ResponseGetEvents_approvalResolved,
  ResponseGetEvents_conversationIdle,
  ResponseGetEvents_conversationRunning,
  ResponseGetEvents_conversationUpdated,
  ResponseGetEvents_failure,
  ResponseGetEvents_messageCreated,
  ResponseGetEvents_messageDelta,
  ResponseGetEvents_messagePosted,
  ResponseGetEvents_questionRejected,
  ResponseGetEvents_questionRequested,
  ResponseGetEvents_questionResolved,
  ResponseGetEvents_schedulerTriggered,
} from "../examples/ResponseGetEvents.ts";
import { operationDescription, r500, sseResponse } from "./responses.ts";

// イベントを流さない間も、この間隔でコメント行を流す。
const KEEP_ALIVE_INTERVAL_MS = 15_000;

// 接続ごとに、送れていない書き込みの数の上限。読まない client の分が server のメモリに溜まり続けないよう、超えたら切る。
// 切るときは stream を abort し、Bun の server では要求の timeout を 1 秒にする。abort だけでは読まない client の接続が残り、server.stop が終わらない。
// 接続が切れるのは timeout を設定した直後ではなく、数秒 (実測で 1 から 5 秒) の後になる。
// 古いイベントだけを捨てて接続を保つ形は採らない。切った接続に送れていなかったイベントは届かない。client は繋ぎ直して、接続直後の再現を受け取る。
export const MAX_PENDING_WRITES = 1000;

export function createEventsRoutes(deps: {
  events: EventHub;
  conversations: Conversations;
  streams: EventStreams;
  logger: Logger;
}) {
  // Last-Event-ID は読まない。event・id・retry は使わず、data だけを流す。
  // 接続直後に、答えを待っていない実行中の会話の conversation.running と、待っている承認・質問の requested を流す。
  // scheduler.triggered は再現に含めない。
  // 再現と購読の間でイベントを取りこぼさないよう、先に購読して再現を書き終えるまで溜め、その後に溜めた分を流す。
  // Hono は HEAD を GET の handler で処理して body を捨てる。stream は cancel されず
  // onAbort も呼ばれないので、HEAD では購読も timer も作らず body 無しで返す。
  return new Hono().get(
    "/events",
    describeRoute({
      operationId: "getEvents",
      summary: "イベントの購読。",
      tags: ["events"],
      description: operationDescription("getEvents"),
      responses: {
        200: sseResponse("処理に成功した場合。", {
          conversationRunning: ResponseGetEvents_conversationRunning,
          messageDelta: ResponseGetEvents_messageDelta,
          messageCreated: ResponseGetEvents_messageCreated,
          messagePosted: ResponseGetEvents_messagePosted,
          conversationIdle: ResponseGetEvents_conversationIdle,
          failure: ResponseGetEvents_failure,
          conversationUpdated: ResponseGetEvents_conversationUpdated,
          approvalRequested: ResponseGetEvents_approvalRequested,
          approvalResolved: ResponseGetEvents_approvalResolved,
          approvalRejected: ResponseGetEvents_approvalRejected,
          questionRequested: ResponseGetEvents_questionRequested,
          questionResolved: ResponseGetEvents_questionResolved,
          questionRejected: ResponseGetEvents_questionRejected,
          schedulerTriggered: ResponseGetEvents_schedulerTriggered,
        }),
        500: r500,
      },
    }),
    (c) => {
      if (c.req.method === "HEAD") {
        return c.body(null, 200, { "Content-Type": "text/event-stream" });
      }
      const connectedAt = performance.now();
      // callback の例外は、Hono に console.error へ出させず logger で出す。onError は渡さない (client に message が送られる)。
      // 例外のときは、後始末と切断の行を済ませ、失敗を出してから callback が終わり、Hono が stream を閉じる。
      return streamSSE(c, async (stream) => {
        // 本体の中で差し替える。本体が途中で投げても、外側の catch から呼べるようここに置く。
        let cleanup: (reason?: string) => void = () => {};
        try {
          // 書き込みは待たない。読まない client が 1 つあっても、他の client と発火の応答を止めない。
          // 代わりに、送れていない (Promise が解決していない) 書き込みを数え、上限を超えた接続は切る。
          let pending = 0;
          let closed = false;
          // 閉じるときに流し切りを待つため、送れていない書き込みを控える。
          const inflight = new Set<Promise<unknown>>();
          // 接続を強制的に切る。stream を abort し、Bun の server では要求の timeout も縮める。
          // 無ければ (app.request 等) abort だけ。AppType に env の型を持ち込まないよう、必要な形だけを狭く読む。
          const forceClose = () => {
            void stream.abort();
            const env = c.env as
              | { timeout?: (request: Request, seconds: number) => void }
              | undefined;
            env?.timeout?.(c.req.raw, 1);
          };
          const track = (written: Promise<unknown>) => {
            pending += 1;
            inflight.add(written);
            const settle = () => {
              pending -= 1;
              inflight.delete(written);
            };
            written.then(settle, settle);
            if (pending > MAX_PENDING_WRITES) {
              // abort は onAbort を呼ぶので、購読の解除と callback の終了もそこで済む。
              // 切断の行は cleanup が出す。切った理由はその前に warn で残す。
              deps.logger.warn(
                "送れていない書き込みが上限を超えたので購読を切った。",
                {
                  "url.path": c.req.path,
                  "todaimori.subscription.pending_count": pending,
                },
              );
              cleanup("pending-limit");
              forceClose();
            }
          };
          // 書けたら true、閉じた後で書かなかったら false。
          const write = (event: ServerEvent): boolean => {
            if (closed) {
              return false;
            }
            track(stream.writeSSE({ data: JSON.stringify(event) }));
            return true;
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
          // 登録の戻り値で差し替える。cleanup より前に宣言し、先に呼ばれても落ちないようにする。
          let unregister = () => {};
          // 理由は呼び出し側が分かる範囲で渡す。後始末は 1 回だけ走るので、切断の行もここで 1 回だけ出す。
          cleanup = (reason?: string) => {
            if (closed) {
              return;
            }
            closed = true;
            try {
              deps.logger.info("イベントの購読が切れた。", {
                "url.path": c.req.path,
                "todaimori.subscription.duration_ms": Math.round(
                  performance.now() - connectedAt,
                ),
                ...(reason === undefined
                  ? {}
                  : { "todaimori.subscription.close_reason": reason }),
              });
            } catch {
              // 記録の失敗で後始末を止めない。
            }
            unsubscribe();
            clearInterval(timer);
            unregister();
          };

          // 切断まで callback を終えない。終えると stream が閉じる。
          const { promise: aborted, resolve: release } =
            Promise.withResolvers<void>();
          stream.onAbort(() => {
            cleanup("client");
            release();
          });
          // server が止まるときの閉じ方。溜まった書き込みを流し切ってから閉じる。
          // 読まない client のせいで終わらないときは、上限を超えた時点で abort で打ち切る。
          unregister = deps.streams.register(
            async () => {
              cleanup("server-close");
              try {
                await Promise.allSettled(inflight);
                await stream.close();
              } finally {
                release();
              }
            },
            () => {
              cleanup("server-close");
              forceClose();
              release();
            },
          );

          try {
            let replayCount = 0;
            for (const run of await deps.conversations.running()) {
              // correlationId は、設定されているときだけ足す。
              const { correlationId } = run;
              const event: ServerEvent = {
                type: "conversation.running",
                conversation: run.conversation,
                ...(correlationId === undefined ? {} : { correlationId }),
              };
              if (write(event)) {
                replayCount += 1;
              }
            }
            for (const approval of await deps.conversations.approvals()) {
              if (write({ type: "approval.requested", approval })) {
                replayCount += 1;
              }
            }
            for (const question of await deps.conversations.questions()) {
              if (write({ type: "question.requested", question })) {
                replayCount += 1;
              }
            }
            deps.logger.debug("購読の直後に状態を流し直した。", {
              "todaimori.subscription.replay_count": replayCount,
            });
          } catch (err) {
            // 再現できなければ、失敗を記録して callback を終え、切断だけで伝える。
            cleanup("replay-failed");
            deps.logger.error("イベントの購読の再現に失敗した。", {
              "url.path": c.req.path,
              err,
            });
            return;
          }
          const replayed = buffered;
          buffered = undefined;
          for (const event of replayed) {
            write(event);
          }
          await aborted;
        } catch (err) {
          cleanup("error");
          deps.logger.error("イベントの購読の処理で想定しない例外が起きた。", {
            "url.path": c.req.path,
            err,
          });
        }
      });
    },
  );
}
