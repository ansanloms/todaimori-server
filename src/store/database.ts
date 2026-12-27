import { Database } from "bun:sqlite";

// 保存の形式の版。table を足す・変えるときに上げ、古い版からの移行をここに書く。
const SCHEMA_VERSION = 2;

// SQLite のファイルを開く。`:memory:` も受ける。
// 形式の版は `pragma user_version` で持つ。版が `SCHEMA_VERSION` 未満 (0 の作りたてと、負の版) なら全 table を作る。版 1 からの移行は持たず、版 1 のファイルは table の作成で例外になる。
export function openDatabase(path: string): Database {
  const db = new Database(path);
  try {
    const row = db
      .prepare<{ user_version: unknown }, []>("pragma user_version")
      .get();
    const version = Number(row?.user_version ?? 0);
    if (version > SCHEMA_VERSION) {
      throw new Error(
        `database の形式の版 ${version} は、この server が扱える版 ${SCHEMA_VERSION} より新しい。`,
      );
    }
    if (version < SCHEMA_VERSION) {
      // table の作成と版の記録は 1 つの transaction に入れ、途中で落ちても作りかけを残さない。
      db.run("begin");
      try {
        db.run(`
          create table schedulers (
            id text primary key,
            body text not null
          );
          create table conversations (
            id text primary key,
            body text not null
          );
          pragma user_version = ${SCHEMA_VERSION};
        `);
        db.run("commit");
      } catch (err) {
        // SQLite が自分で巻き戻した場合は transaction が無く、rollback が元のエラーを隠すので呼ばない。
        if (db.inTransaction) {
          db.run("rollback");
        }
        throw err;
      }
    }
    return db;
  } catch (err) {
    db.close();
    throw err;
  }
}
