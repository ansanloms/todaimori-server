# 運用

API の定義が扱わない、server の運用の事実をまとめる。API の振る舞いは [公開している定義](https://ansanloms.github.io/todaimori-server/api/) に従う。

## データの置き場

`TODAIMORI_DATA_DIR` (既定は `./data`) の下に、次を置く。ディレクトリが無ければ起動時に作る。

- `todaimori.sqlite`: SQLite のファイル。会話 (設定と SDK の session の ID) と定期実行の定義を保存する。
- `workspace/`: エンジンの作業ディレクトリ。`TODAIMORI_WORKSPACE_DIR` で変える。
- `claude/`: エンジンの設定ディレクトリ。`TODAIMORI_CLAUDE_CONFIG_DIR` で変える。

`TODAIMORI_DATA_DIR` の既定は cwd からの相対 path である。`TODAIMORI_WORKSPACE_DIR` と `TODAIMORI_CLAUDE_CONFIG_DIR` は起動時に絶対 path に直す。3 つとも、空文字は未設定と同じに扱う。

DB のファイルは、1 つの process だけが使う前提である。同じファイルを複数の process で使う構成は扱わない。

## workspace と設定ディレクトリ

エンジンは workspace を作業ディレクトリにして動く。workspace の `CLAUDE.md` と `.claude/` (rules・skills・settings.json) を読み、設定ディレクトリも読む。

server は資格情報を読み書きしない。設定ディレクトリには、Claude の契約者が `auth login` で残した資格情報を置く。手順は [README](../README.md) の「起動」に従う。

承認に `allowAlways` で答えたときの規則は、設定ディレクトリの `settings.json` に残る。server が止まっても残り、取り消す API は無い。扱いは [`POST /approvals/{id}/answer`](https://ansanloms.github.io/todaimori-server/api/#/approvals/postapprovalsidanswer) の説明に従う。

## 再起動

再起動で残るものと残らないものは、次のとおりである。

| 残る              | 残らない             |
| ----------------- | -------------------- |
| 会話 (文脈を含む) | 実行中の実行         |
| 定期実行の定義    | 待っている承認と質問 |
|                   | 待たせた入力         |

起動時に実行の後始末はしない。再起動の後は、どの会話も idle である。止めている間に来た定期実行の時刻の扱いは、[`PUT /schedulers/{id}`](https://ansanloms.github.io/todaimori-server/api/#/schedulers/putschedulersid) の説明に従う。

## DB の版

起動時に `pragma user_version` を見る。現在の版は 2 である。

- 版が 0 の作りたての DB: table を作り、版を 2 にする。
- 版が 2 より新しい DB: 例外を投げて起動しない。
- 版 1 の DB: 移行は持たない。table の作成で例外になり、起動しない。

## 停止

`SIGTERM` と `SIGINT` を受けて止まる。受けた回数で動きが変わる。

1. 1 回目: 実行が終わるのを待つ。新しい入力は 503 で断り、待たせた入力は捨てる。実行が終わると、イベントを流し終えてから接続を閉じる。
2. 2 回目: 実行を中断して、すぐに止まる。
3. 3 回目以降: 何も待たず、終了コード 1 で抜ける。

client から見える動きは [`GET /events`](https://ansanloms.github.io/todaimori-server/api/#/events/getevents) の「server の停止」に従う。

端末の Ctrl-C は同じ process group の子 process (`claude`) にも届く。1 回で実行が打ち切られ、1 回目の動きにならないことがある。実行の終わりを待って止めるときは、server の process だけに `kill <PID>` で `SIGTERM` を送る。

## 待ち受けと認証

API に認証は無い。既定の待ち受けは `127.0.0.1:3000` で、`HOST` と `PORT` で変える。`HOST` と `PORT` が空文字なら既定を使う。外へ開く構成の認証と通信の保護は、server の前段で用意する。

`GET /events` に繋がった client すべてに、全会話のイベントが流れる。`failure` イベントの `detail` に載る原因の文も同じである。載る内容は [Failure](https://ansanloms.github.io/todaimori-server/api/#/schemas/failure) の説明に従う。
