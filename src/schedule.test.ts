import assert from "node:assert/strict";
import { test } from "node:test";
import { isValidSchedule } from "./schedule.ts";

test("普通の式を受け付ける", () => {
  for (const schedule of ["0 8 * * *", "*/5 * * * *", "0,30 8-18 * * 1-5"]) {
    assert.equal(isValidSchedule(schedule), true, schedule);
  }
});

test("croner が受ける、名前を使った式を受け付ける", () => {
  assert.equal(isValidSchedule("0 8 * * MON"), true);
});

test("決して来ない式を受け付ける", () => {
  assert.equal(isValidSchedule("0 0 31 2 *"), true);
});

test("croner が例外を投げる式を弾く", () => {
  for (const schedule of ["abc", "", "60 * * * *", "* * * * * *"]) {
    assert.equal(isValidSchedule(schedule), false, JSON.stringify(schedule));
  }
});
