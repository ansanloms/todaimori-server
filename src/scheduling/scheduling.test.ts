import { jest, onTestFinished, setSystemTime, test, expect } from "bun:test";
import { createEventHub } from "../events/events.ts";
import type { Scheduler } from "../schemas/Scheduler.ts";
import type { ServerEvent } from "../schemas/ServerEvent.ts";
import { schedulerSchema } from "../schemas/Scheduler.ts";
import { createScheduling, isValidSchedule } from "./scheduling.ts";
import { createCollection } from "../store/collection.ts";
import type { Collection } from "../store/collection.ts";
import { openDatabase } from "../store/database.ts";
import { recordingLogger } from "../testing/logger.ts";
import { tick } from "../testing/tick.ts";

const daily: Scheduler = {
  id: "daily",
  input: "毎朝",
  schedule: "0 8 * * *",
  once: false,
};

// ローカル時刻 (年・月・日・時・分・秒・ミリ秒) の epoch ミリ秒。
function localMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second = 0,
  millisecond = 0,
): number {
  return Temporal.PlainDateTime.from({
    year,
    month,
    day,
    hour,
    minute,
    second,
    millisecond,
  }).toZonedDateTime(Temporal.Now.timeZoneId()).epochMilliseconds;
}

// timer を mock し、croner が読む Date も mock して、from (epoch ミリ秒) の時刻から始める。
function setup(from: number) {
  jest.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  setSystemTime(from);
  onTestFinished(() => void jest.useRealTimers());
  const db = openDatabase(":memory:");
  const schedulers = createCollection(db, "schedulers", schedulerSchema);
  const logger = recordingLogger();
  const events = createEventHub({ logger });
  const received: ServerEvent[] = [];
  events.subscribe((event) => received.push(event));
  const scheduling = createScheduling({ schedulers, events, logger });
  onTestFinished(() => scheduling.stop());
  return { schedulers, events, received, scheduling, logger };
}

// 30 秒刻みで ms だけ進める。刻みごとに microtask を流して、croner の中の await の続きを走らせる。
async function advance(ms: number) {
  for (let done = 0; done < ms; done += 30_000) {
    jest.advanceTimersByTime(Math.min(30_000, ms - done));
    for (let i = 0; i < 5; i++) {
      await Promise.resolve();
    }
  }
  // mock していない setImmediate で、残りの microtask を流し切る。
  await tick();
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

test("時刻が来ると schedule の scheduler.triggered が流れ、次の時刻でも流れる", async () => {
  const { received, scheduling } = setup(localMs(2026, 1, 1, 7, 59));
  scheduling.set(daily);

  await advance(30_000);
  expect(received).toStrictEqual([]);
  await advance(30_000);
  expect(received).toStrictEqual([
    { type: "scheduler.triggered", scheduler: daily, trigger: "schedule" },
  ]);

  await advance(24 * HOUR);
  expect(received.length).toBe(2);
});

test("once が true の定義は、時刻が来ると消えてからイベントが流れ、次の時刻では流れない", async () => {
  const { schedulers, events, received, scheduling } = setup(
    localMs(2026, 1, 1, 7, 59),
  );
  const once: Scheduler = { ...daily, once: true };
  schedulers.put(once.id, once);
  scheduling.set(once);
  // listener の中で store を引いた結果を控える。
  const seen: Array<Scheduler | undefined> = [];
  events.subscribe(() => {
    seen.push(schedulers.get(once.id));
  });

  await advance(MINUTE);
  expect(received.length).toBe(1);
  expect(schedulers.get(once.id)).toBe(undefined);
  expect(seen).toStrictEqual([undefined]);

  await advance(24 * HOUR);
  expect(received.length).toBe(1);
});

test("once の定義が発火した後に、同じ内容で定義を作り直すと、もう一度発火する", async () => {
  const { schedulers, received, scheduling } = setup(
    localMs(2026, 1, 1, 7, 59),
  );
  const once: Scheduler = { ...daily, once: true };
  schedulers.put(once.id, once);
  scheduling.set(once);

  await advance(MINUTE);
  expect(received.length).toBe(1);

  schedulers.put(once.id, once);
  scheduling.set(once);
  await advance(24 * HOUR);

  expect(received.length).toBe(2);
});

test("once が false の定義は、発火の後も store に残る", async () => {
  const { schedulers, received, scheduling } = setup(
    localMs(2026, 1, 1, 7, 59),
  );
  schedulers.put(daily.id, daily);
  scheduling.set(daily);

  await advance(MINUTE);

  expect(received.length).toBe(1);
  expect(schedulers.get(daily.id)).toStrictEqual(daily);
});

test("置き換えると古い schedule の時刻は発火せず、新しい定義で流れる", async () => {
  const { received, scheduling } = setup(localMs(2026, 1, 1, 7, 59));
  scheduling.set(daily);
  const replaced: Scheduler = {
    ...daily,
    input: "新しい",
    schedule: "0 9 * * *",
  };
  scheduling.set(replaced);

  await advance(MINUTE);
  expect(received).toStrictEqual([]);

  await advance(HOUR);
  expect(received).toStrictEqual([
    { type: "scheduler.triggered", scheduler: replaced, trigger: "schedule" },
  ]);
});

test("remove の後は流れない", async () => {
  const { received, scheduling } = setup(localMs(2026, 1, 1, 7, 59));
  scheduling.set(daily);
  scheduling.remove(daily.id);
  scheduling.remove("none");

  await advance(2 * MINUTE);

  expect(received).toStrictEqual([]);
});

test("stop の後は、立てていた job が発火しない", async () => {
  const { received, scheduling } = setup(localMs(2026, 1, 1, 7, 59));
  scheduling.set(daily);
  scheduling.set({ ...daily, id: "other" });

  scheduling.stop();
  await advance(2 * MINUTE);
  expect(received).toStrictEqual([]);
});

test("stop の後に set しても、job は立たず発火しない", async () => {
  const { received, scheduling } = setup(localMs(2026, 1, 1, 7, 59));
  scheduling.stop();

  scheduling.set(daily);
  await advance(24 * HOUR);
  expect(received).toStrictEqual([]);
});

test("start は保存済みの定義を読んで発火させる", async () => {
  const { schedulers, received, scheduling } = setup(
    localMs(2026, 1, 1, 7, 59),
  );
  schedulers.put(daily.id, daily);

  scheduling.start();
  await advance(MINUTE);

  expect(received.length).toBe(1);
});

test("曜日の名前を使った式 (0 8 * * MON) も発火する", async () => {
  // 2026-01-05 は月曜日。
  const { schedulers, received, scheduling } = setup(
    localMs(2026, 1, 5, 7, 59),
  );
  const legacy: Scheduler = { ...daily, id: "legacy", schedule: "0 8 * * MON" };
  schedulers.put(legacy.id, legacy);

  scheduling.start();
  await advance(MINUTE);

  expect(received).toStrictEqual([
    { type: "scheduler.triggered", scheduler: legacy, trigger: "schedule" },
  ]);
});

test("解釈できない式は記録して飛ばし、決して来ない式は発火せず、他の定義は発火する", async () => {
  const { schedulers, received, scheduling, logger } = setup(
    localMs(2026, 1, 1, 7, 59),
  );
  schedulers.put("broken", { ...daily, id: "broken", schedule: "a b c" });
  schedulers.put("never", {
    ...daily,
    id: "never",
    schedule: "0 0 31 2 *",
  });
  schedulers.put(daily.id, daily);

  scheduling.start();
  await advance(MINUTE);

  expect(logger.errors().length).toBe(1);
  expect(logger.errors()[0]?.msg).toBe(
    "schedule を解釈できない。job を立てずに続ける。",
  );
  expect(logger.errors()[0]?.context["todaimori.scheduler.id"]).toBe("broken");
  expect(
    received.map(
      (event) => event.type === "scheduler.triggered" && event.scheduler.id,
    ),
  ).toStrictEqual(["daily"]);
});

test("once の削除が失敗すると、流れず、記録され、次の時刻でやり直す", async () => {
  const { schedulers, events, received, logger } = setup(
    localMs(2026, 1, 1, 7, 59),
  );
  let failing = true;
  const flaky: Collection<Scheduler> = {
    ...schedulers,
    delete: (id) => {
      if (failing) {
        throw new Error("delete failed");
      }
      return schedulers.delete(id);
    },
  };
  const scheduling = createScheduling({ schedulers: flaky, events, logger });
  onTestFinished(() => scheduling.stop());
  const once: Scheduler = { ...daily, once: true };
  schedulers.put(once.id, once);
  scheduling.set(once);

  await advance(MINUTE);
  expect(received).toStrictEqual([]);
  expect(logger.errors().length).toBe(1);
  expect(logger.errors()[0]?.msg).toBe(
    "once の定義を消せず、発火を見送る。次に一致した時刻でやり直す。",
  );
  expect(logger.errors()[0]?.context["todaimori.scheduler.id"]).toBe(once.id);
  expect((logger.errors()[0].context.err as Error).message).toBe(
    "delete failed",
  );
  expect(schedulers.get(once.id)).toStrictEqual(once);

  failing = false;
  await advance(24 * HOUR);

  expect(received.length).toBe(1);
  expect(schedulers.get(once.id)).toBe(undefined);
});

test("同じ内容で set し直しても job は作り直されず、発火の直前でもその回が流れる", async () => {
  const { received, scheduling } = setup(localMs(2026, 1, 1, 7, 59));
  scheduling.set(daily);

  // 目標の時刻 (8:00:00) を 2 ミリ秒過ぎたが、timer の callback はまだ動いていない状態にする。
  setSystemTime(localMs(2026, 1, 1, 8, 0, 0, 2));
  scheduling.set({ ...daily });
  await advance(MINUTE);

  expect(received).toStrictEqual([
    { type: "scheduler.triggered", scheduler: daily, trigger: "schedule" },
  ]);
});

test("input だけが違う set は作り直され、次の発火で新しい定義が流れる", async () => {
  const { received, scheduling } = setup(localMs(2026, 1, 1, 7, 59));
  scheduling.set(daily);
  const replaced: Scheduler = { ...daily, input: "新しい" };
  scheduling.set(replaced);

  await advance(MINUTE);

  expect(received).toStrictEqual([
    { type: "scheduler.triggered", scheduler: replaced, trigger: "schedule" },
  ]);
});

test("once だけが違う set も作り直され、新しい定義で一度だけ流れる", async () => {
  const { schedulers, received, scheduling } = setup(
    localMs(2026, 1, 1, 7, 59),
  );
  const once: Scheduler = { ...daily, once: true };
  schedulers.put(once.id, once);
  scheduling.set(daily);
  scheduling.set(once);

  await advance(MINUTE);
  expect(received).toStrictEqual([
    { type: "scheduler.triggered", scheduler: once, trigger: "schedule" },
  ]);
  expect(schedulers.get(once.id)).toBe(undefined);

  await advance(24 * HOUR);
  expect(received.length).toBe(1);
});

test("start は list が失敗しても例外を投げず、記録して job を立てない", async () => {
  const { schedulers, events, received, logger } = setup(
    localMs(2026, 1, 1, 7, 59),
  );
  const broken: Collection<Scheduler> = {
    ...schedulers,
    list: () => {
      throw new Error("list failed");
    },
  };
  const scheduling = createScheduling({ schedulers: broken, events, logger });
  onTestFinished(() => scheduling.stop());

  scheduling.start();
  await advance(MINUTE);

  expect(logger.errors().length).toBe(1);
  expect(logger.errors()[0]?.msg).toBe(
    "保存済みの定義を読めない。job を立てずに続ける。",
  );
  expect((logger.errors()[0].context.err as Error).message).toBe("list failed");
  expect(received).toStrictEqual([]);
});

test("発火の処理が例外で終わると error で 1 行出し、次の時刻でも発火する", async () => {
  const { schedulers, logger } = setup(localMs(2026, 1, 1, 7, 59));
  const scheduling = createScheduling({
    schedulers,
    events: {
      ...createEventHub({ logger }),
      publish: () => {
        throw new Error("publish failed");
      },
    },
    logger,
  });
  onTestFinished(() => scheduling.stop());
  scheduling.set(daily);

  await advance(MINUTE);
  expect(logger.errors().map((l) => l.msg)).toStrictEqual([
    "定期実行の発火の処理に失敗した。",
  ]);
  expect(logger.errors()[0]?.context["todaimori.scheduler.id"]).toBe("daily");
  expect((logger.errors()[0]?.context.err as Error).message).toBe(
    "publish failed",
  );

  await advance(24 * HOUR);
  expect(logger.errors().length).toBe(2);
});

test("普通の式を受け付ける", () => {
  for (const schedule of ["0 8 * * *", "*/5 * * * *", "0,30 8-18 * * 1-5"]) {
    expect(isValidSchedule(schedule), schedule).toBe(true);
  }
});

test("croner が受ける、名前を使った式を受け付ける", () => {
  expect(isValidSchedule("0 8 * * MON")).toBe(true);
});

test("決して来ない式を受け付ける", () => {
  expect(isValidSchedule("0 0 31 2 *")).toBe(true);
});

test("croner が例外を投げる式を弾く", () => {
  for (const schedule of ["abc", "", "60 * * * *", "* * * * * *"]) {
    expect(isValidSchedule(schedule), JSON.stringify(schedule)).toBe(false);
  }
});

test("時刻が来て発火すると info で出し、本文は debug にだけ載せる", async () => {
  const { logger, scheduling } = setup(localMs(2026, 1, 1, 7, 59));
  scheduling.set(daily);
  await advance(MINUTE);

  const infos = logger
    .linesOf("info")
    .filter((l) => l.msg === "定期実行を発火した。");
  expect(infos.length).toBe(1);
  expect(infos[0]?.context).toStrictEqual({
    "todaimori.scheduler.id": "daily",
    "todaimori.scheduler.trigger": "schedule",
    "todaimori.scheduler.once": false,
    "todaimori.message.text_length": daily.input.length,
  });
  const debugs = logger
    .linesOf("debug")
    .filter((l) => l.msg === "定期実行を発火した。");
  expect(debugs.length).toBe(1);
  expect(debugs[0]?.context["todaimori.message.text"]).toBe(daily.input);
  expect(
    JSON.stringify(logger.linesOf("info")).includes(daily.input),
  ).toBeFalsy();
});

test("job を立てる・外す・作り直さない・止めた後に立てない、の各場面を debug で出し、stop は info で件数を出す", async () => {
  const { logger, scheduling } = setup(localMs(2026, 1, 1, 7, 59));
  const debugs = () => logger.linesOf("debug").map((l) => l.msg);

  scheduling.set(daily);
  scheduling.set(daily);
  scheduling.remove(daily.id);
  expect(debugs()).toStrictEqual([
    "job を立てた。",
    "同じ内容なので job を作り直さなかった。",
    "job を外した。",
  ]);

  scheduling.set(daily);
  scheduling.stop();
  expect(logger.linesOf("info").map((l) => [l.msg, l.context])).toStrictEqual([
    ["job を全部止めた。", { "todaimori.scheduler.count": 1 }],
  ]);
  scheduling.set(daily);
  expect(debugs().at(-1)).toBe("止めた後なので job を立てなかった。");
});
