import type { createApp } from "./app.ts";

// createApp の引数 (deps) の型は、server の中身 (claude-agent-sdk、bun:sqlite) に届く。
// 型の別名のままだと宣言出力が createApp を指すので、呼び出しの結果から推論させ、戻り値の型を展開した形で出力させる。
// probe は呼ばれない。この module は読み込んでも何も実行しない。
const create = undefined as unknown as typeof createApp;
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- 型としてだけ使う。_ を付けて改名すると、その名前が宣言出力 (types/dist/) に出る。
function probe() {
  return create(undefined as never);
}
export type AppType = ReturnType<typeof probe>;
