import assert from "node:assert/strict";
import { test } from "node:test";
import { isValidSchedule } from "./schedule.ts";

test("数値・*・範囲・列挙・ステップの式を受け付ける", () => {
  for (const schedule of [
    "0 8 * * *",
    "*/5 * * * *",
    "10-30/5 * * * *",
    "0,30 8-18 * * 1-5",
    "0 0 1,15 * 0",
    "59 23 31 12 6",
    "0 0 * * 0,6",
  ]) {
    assert.equal(isValidSchedule(schedule), true, schedule);
  }
});

test("決して来ない式を弾く", () => {
  for (const schedule of [
    "0 0 31 2 *",
    "0 0 30 2 *",
    "0 0 31 4 *",
    "0 0 31 6 *",
    "0 0 31 9 *",
    "0 0 31 11 *",
  ]) {
    assert.equal(isValidSchedule(schedule), false, schedule);
  }
});

test("うるう年にだけ来る式と、日と曜日の OR で来る式を受け付ける", () => {
  for (const schedule of ["0 0 29 2 *", "0 0 30 2 1"]) {
    assert.equal(isValidSchedule(schedule), true, schedule);
  }
});

test("croner が受ける L・#・W・?・名前・曜日の 7 を弾く", () => {
  for (const schedule of [
    "0 0 L * *",
    "0 8 * * 5#2",
    "0 8 15W * *",
    "0 8 ? * *",
    "0 8 * * MON",
    "0 8 * JAN *",
    "0 8 * * 7",
    "0 8 * * 5L",
  ]) {
    assert.equal(isValidSchedule(schedule), false, schedule);
  }
});

test("値の範囲外と範囲・ステップの誤りを弾く", () => {
  for (const schedule of [
    "60 * * * *",
    "* 24 * * *",
    "* * 0 * *",
    "* * 32 * *",
    "* * * 0 *",
    "* * * 13 *",
    "* * * * 8",
    "30-10 * * * *",
    "*/0 * * * *",
    "*/ * * * *",
    "5/10 * * * *",
    "1-2-3 * * * *",
    "*/2/3 * * * *",
    "-1 * * * *",
    "1, * * * *",
  ]) {
    assert.equal(isValidSchedule(schedule), false, schedule);
  }
});

test("5 欄でない式と別名を弾く", () => {
  for (const schedule of [
    "* * * * * *",
    "* * * *",
    "@daily",
    "2030-01-01T00:00:00",
    "abc",
    "",
  ]) {
    assert.equal(isValidSchedule(schedule), false, schedule);
  }
});

test("ステップの n は 1 以上で、欄の最大値以下だけを受け付ける", () => {
  for (const schedule of [
    "*/59 * * * *",
    "0 */23 * * *",
    "0 0 */31 * *",
    "0 0 * */12 *",
    "0 0 * * */6",
    "0-30/59 * * * *",
  ]) {
    assert.equal(isValidSchedule(schedule), true, schedule);
  }
  for (const schedule of [
    "*/60 * * * *",
    "0 */24 * * *",
    "0 0 */32 * *",
    "0 0 * */13 *",
    "0 0 * * */7",
    "*/100 * * * *",
    "0-30/60 * * * *",
  ]) {
    assert.equal(isValidSchedule(schedule), false, schedule);
  }
});

test("前後の空白と、半角の空白以外の区切りを弾く", () => {
  for (const schedule of [
    " 0 8 * * *",
    "0 8 * * * ",
    "0 8 * * *\n",
    "0\t8 * * *\t*",
    "0 8\n* * *",
    "0\u30008 * * *\u3000*",
  ]) {
    assert.equal(isValidSchedule(schedule), false, JSON.stringify(schedule));
  }
});
