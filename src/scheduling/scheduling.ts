import { Cron } from "croner";
import type { EventHub } from "../events/events.ts";
import type { Logger } from "../logging/logging.ts";
import { schedulerEntries } from "../schemas/Scheduler.ts";
import type { Scheduler } from "../schemas/Scheduler.ts";
import type { Collection } from "../store/collection.ts";

// 保存されている定期実行の定義を、時刻が来たら発火させる。HTTP を知らない。
export interface Scheduling {
  // その ID の job を、この定義で作り直す。今と同じ内容なら何もしない。stop の後は job を立てない。
  set(scheduler: Scheduler): void;
  // その ID の job を止めて外す。無ければ何もしない。
  remove(id: string): void;
}

// 定義の field。schema の key から取るので、field が増えても比較から漏れない。
const schedulerKeys = Object.keys(schedulerEntries) as Array<keyof Scheduler>;
const sameScheduler = (a: Scheduler, b: Scheduler) =>
  schedulerKeys.every((key) => a[key] === b[key]);

// 定義 1 つにつき croner の job を 1 つ持つ。時間帯は渡さず、process のものに任せる。
export function createScheduling(deps: {
  schedulers: Collection<Scheduler>;
  events: EventHub;
  logger: Logger;
}): Scheduling & { start(): Promise<void>; stop(): void } {
  // job と、その job を作ったときの定義を組で持つ。
  const jobs = new Map<string, { job: Cron; scheduler: Scheduler }>();
  // stop の後は set が job を立てない。server を止める間も HTTP は開いていて、
  // PUT /schedulers/{id} が届くと route が set を呼ぶ。印が無いと、止めたはずの job がまた立つ。
  // 印は戻せない。stop の後に start を呼んでも、set が何もしないので job は立たず、何も出力されない。
  let stopped = false;

  // 時刻が来たときの処理。例外は記録して process を落とさない。
  async function fire(scheduler: Scheduler, job: Cron): Promise<void> {
    try {
      if (scheduler.once) {
        // 消してから流す。消せなければ流さず、job を残して次に一致した時刻でやり直す。
        // 今の store は削除を呼んだ時点で同期に終えるので、この await の間に同じ ID の set は割り込まない。
        // store が本当に非同期になると、待つ間に set された定義の job を、下の stop と delete が外してしまう。
        try {
          await deps.schedulers.delete(scheduler.id);
        } catch (err) {
          deps.logger.error(
            "once の定義を消せず、発火を見送る。次に一致した時刻でやり直す。",
            { "todaimori.scheduler.id": scheduler.id, err },
          );
          return;
        }
        job.stop();
        if (jobs.get(scheduler.id)?.job === job) {
          jobs.delete(scheduler.id);
        }
        deps.logger.debug("once の定義を消して job を止めた。", {
          "todaimori.scheduler.id": scheduler.id,
        });
      }
      deps.logger.info("定期実行を発火した。", {
        "todaimori.scheduler.id": scheduler.id,
        "todaimori.scheduler.trigger": "schedule",
        "todaimori.scheduler.once": scheduler.once,
        "todaimori.message.text_length": scheduler.input.length,
      });
      deps.logger.debug("定期実行を発火した。", {
        "todaimori.scheduler.id": scheduler.id,
        "todaimori.message.text": scheduler.input,
      });
      deps.events.publish({
        type: "scheduler.triggered",
        scheduler,
        trigger: "schedule",
      });
    } catch (err) {
      deps.logger.error("定期実行の発火の処理に失敗した。", {
        "todaimori.scheduler.id": scheduler.id,
        err,
      });
    }
  }

  function remove(id: string): void {
    const existing = jobs.get(id);
    existing?.job.stop();
    jobs.delete(id);
    if (existing !== undefined) {
      deps.logger.debug("job を外した。", { "todaimori.scheduler.id": id });
    }
  }

  function set(scheduler: Scheduler): void {
    if (stopped) {
      deps.logger.debug("止めた後なので job を立てなかった。", {
        "todaimori.scheduler.id": scheduler.id,
      });
      return;
    }
    const current = jobs.get(scheduler.id)?.scheduler;
    if (current !== undefined && sameScheduler(current, scheduler)) {
      // 同じ内容。作り直すと、発火の直前なら次の時刻が先に送られて、その回が失われる。
      deps.logger.debug("同じ内容なので job を作り直さなかった。", {
        "todaimori.scheduler.id": scheduler.id,
      });
      return;
    }
    remove(scheduler.id);
    let job: Cron;
    try {
      job = new Cron(
        scheduler.schedule,
        {
          mode: "5-part",
          catch: (err) =>
            deps.logger.error("定期実行の job の処理が例外で終わった。", {
              "todaimori.scheduler.id": scheduler.id,
              err,
            }),
        },
        (self) => fire(scheduler, self),
      );
    } catch (err) {
      // croner が解釈できない式。定義は消さない。
      deps.logger.error("schedule を解釈できない。job を立てずに続ける。", {
        "todaimori.scheduler.id": scheduler.id,
        "todaimori.scheduler.schedule": scheduler.schedule,
        err,
      });
      return;
    }
    jobs.set(scheduler.id, { job, scheduler });
    deps.logger.debug("job を立てた。", {
      "todaimori.scheduler.id": scheduler.id,
      "todaimori.scheduler.schedule": scheduler.schedule,
      "todaimori.scheduler.once": scheduler.once,
    });
  }

  return {
    set,
    remove,
    async start() {
      let stored: Scheduler[];
      try {
        stored = await deps.schedulers.list();
      } catch (err) {
        // 読めない行が 1 つでもあると list 全体が失敗する。server は止めず、job は立てない。
        deps.logger.error("保存済みの定義を読めない。job を立てずに続ける。", {
          err,
        });
        return;
      }
      for (const scheduler of stored) {
        set(scheduler);
      }
      deps.logger.info("保存済みの定義から job を立てた。", {
        "todaimori.scheduler.count": jobs.size,
      });
    },
    stop() {
      stopped = true;
      const count = jobs.size;
      for (const { job } of jobs.values()) {
        job.stop();
      }
      jobs.clear();
      deps.logger.info("job を全部止めた。", {
        "todaimori.scheduler.count": count,
      });
    },
  };
}

// croner が解釈できる式かを見る。判定は croner に任せる。
// 次の発火が求まらない式も受け付ける。その式は発火しない。
export function isValidSchedule(pattern: string): boolean {
  try {
    new Cron(pattern, { paused: true, mode: "5-part" }).stop();
    return true;
  } catch {
    return false;
  }
}
