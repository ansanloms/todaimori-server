import type { ServerEvent as Schema } from "./schemas/ServerEvent.ts";

// 型の別名のままだと宣言出力が valibot の型を指すので、関数の戻り値から推論させ、展開した形で出力させる。
// probe は呼ばれない。この module は読み込んでも何も実行しない。
const event = undefined as unknown as Schema;
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- 型としてだけ使う。_ を付けて改名すると、その名前が宣言出力 (types/dist/) に出る。
function probe() {
  return event;
}
export type ServerEvent = ReturnType<typeof probe>;
