import { DatabaseSync } from "node:sqlite";

// 保存の形式の版。table を足す・変えるときに上げ、古い版からの移行をここに書く。
const SCHEMA_VERSION = 2;

// SQLite のファイルを開く。`:memory:` も受ける。
// 形式の版は `pragma user_version` で持つ。版の階段を上る。1 未満 (0 の作りたてと、負の版) なら全 table を、1 なら conversations を作る。
export function openDatabase(path: string): DatabaseSync {
  const db = new DatabaseSync(path);
  try {
    const row = db.prepare("pragma user_version").get();
    const version = Number(row?.user_version ?? 0);
    if (version > SCHEMA_VERSION) {
      throw new Error(
        `database の形式の版 ${version} は、この server が扱える版 ${SCHEMA_VERSION} より新しい。`,
      );
    }
    if (version < SCHEMA_VERSION) {
      // table の作成と版の記録は 1 つの transaction に入れ、途中で落ちても作りかけを残さない。
      db.exec("begin");
      try {
        // 版の階段。負の版は版 0 と同じに扱う。
        if (version < 1) {
          db.exec(`
            create table schedulers (
              id text primary key,
              body text not null
            );
          `);
        }
        // 版 0 と版 1 のどちらからでも、conversations を足す。
        db.exec(`
          create table conversations (
            id text primary key,
            body text not null
          );
          pragma user_version = ${SCHEMA_VERSION};
        `);
        db.exec("commit");
      } catch (err) {
        // SQLite が自分で巻き戻した場合は transaction が無く、rollback が元のエラーを隠すので呼ばない。
        if (db.isTransaction) {
          db.exec("rollback");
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
