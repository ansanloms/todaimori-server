import type { Database } from "bun:sqlite";
import * as v from "valibot";

// client が決めた ID をキーにした記録の保存。
// 戻り値は Promise だが、実体 (SQLite) は同期で動く。呼び出し側には、それに依って競合を避けている箇所がある
// (conversations の put、saveSessionId、waits の requested の公開など)。非同期の実体に差し替えるときは見直す。
export interface Collection<T> {
  get(id: string): Promise<T | undefined>;
  list(): Promise<T[]>;
  put(id: string, value: T): Promise<{ created: boolean }>;
  delete(id: string): Promise<boolean>;
}

// SQL に埋める table の名前は、この union の定数だけにする。
type TableName = "schedulers" | "conversations";

// `body` は JSON の文字列で持つ。読んだ `body` は schema に当て、合わなければ例外を投げる。
// 例外の文はログに載るので、保存した値は入れない (#167)。
// put は存在の確認と upsert の間に await を挟まない。1 つの process だけがファイルを使う前提で、
// 同期の SQLite なので 2 つの文の間に割り込まれない (複数の process が同じファイルを使うと割り込まれうる)。
export function createCollection<T>(
  db: Database,
  table: TableName,
  schema: v.GenericSchema<unknown, T>,
): Collection<T> {
  const selectOne = db.prepare<Record<string, unknown>, [string]>(
    `select body from ${table} where id = ?`,
  );
  const selectAll = db.prepare<Record<string, unknown>, []>(
    `select id, body from ${table} order by id`,
  );
  const exists = db.prepare(`select 1 from ${table} where id = ?`);
  const upsert = db.prepare(
    `insert into ${table} (id, body) values (?, ?) on conflict (id) do update set body = excluded.body`,
  );
  const remove = db.prepare(`delete from ${table} where id = ?`);

  const parse = (id: string, row: Record<string, unknown>): T => {
    const body = row.body;
    if (typeof body !== "string") {
      throw new Error(`${table} の body が文字列でない。`);
    }
    let json: unknown;
    try {
      json = JSON.parse(body);
    } catch {
      throw new Error(`${table} の ${id} の body が JSON として読めない。`);
    }
    const result = v.safeParse(schema, json);
    if (!result.success) {
      const issues = result.issues
        .map((issue) => `${v.getDotPath(issue) ?? "(root)"} (${issue.type})`)
        .join(", ");
      throw new Error(
        `${table} の ${id} の body が schema に合わない: ${issues}`,
      );
    }
    return result.output;
  };

  return {
    async get(id) {
      const row = selectOne.get(id);
      return row === null ? undefined : parse(id, row);
    },
    async list() {
      return selectAll.all().map((row) => parse(String(row.id), row));
    },
    async put(id, value) {
      const created = exists.get(id) === null;
      upsert.run(id, JSON.stringify(value));
      return { created };
    },
    async delete(id) {
      return Number(remove.run(id).changes) > 0;
    },
  };
}
