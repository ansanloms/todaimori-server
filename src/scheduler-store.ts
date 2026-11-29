import type { Scheduler } from "./generated/types/index.ts";

// 定期実行の定義の保存。実装は JSON ファイルの保存を入れる PR で置く。
export interface SchedulerStore {
  list(): Promise<Scheduler[]>;
}
