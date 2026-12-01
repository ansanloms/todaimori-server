# todaimori-server

会話への入力を受けて Claude Agent SDK で実行し、結果をイベント (SSE) で流す HTTP の server である。定期実行は時刻が来たことをイベントで流すだけで、server は自分から実行しない。

## 起動

1. Node.js 26 を用意する (`.node-version`)。
2. 依存を入れる。

   ```sh
   npm ci
   ```

3. `.env.example` を `.env` に写す。変数はすべて任意で、設定できる項目と既定は `.env.example` のコメントを見る。

   ```sh
   cp .env.example .env
   ```

4. Claude にログインする。Claude の契約者本人が SDK に同梱の `claude` で `auth login` を実行する。
   - server は資格情報を読み書きしない。
   - `claude` は `PATH` に無いので、`node_modules` の中の実行ファイルを指す。
   - `CLAUDE_CONFIG_DIR` には、`TODAIMORI_CLAUDE_CONFIG_DIR` と同じ場所 (既定は `<TODAIMORI_DATA_DIR>/claude`) を指定する。server はここの資格情報を使う。

   ```sh
   CLAUDE_CONFIG_DIR=./data/claude node_modules/@anthropic-ai/claude-agent-sdk-linux-x64/claude auth login
   ```

   `claude-agent-sdk-linux-x64` の部分は動かす環境に合わせて `node_modules/@anthropic-ai/claude-agent-sdk-<platform>` の名前に読み替える。token や API key を環境変数で渡す形は使わない。

5. 起動する。build の工程は無い。

   ```sh
   npm start
   ```

API に認証は無い。既定の待ち受けは `127.0.0.1:3000` で、同じ machine からしか繋がらない。`HOST` を変えて外へ開くときは、前段で認証と通信の保護を用意する。

## 最初の会話

会話を作り、イベントを購読し、入力を送る。会話 ID は client が決める。

1. 会話を作る。`model` と `effort` が必須で、`systemPrompt` は任意である。

   ```sh
   curl -X PUT http://127.0.0.1:3000/conversations/first \
     -H "Content-Type: application/json" \
     -d '{"config": {"model": "opus", "effort": "high"}}'
   ```

2. 別の端末でイベントを購読する。全会話のイベントが 1 本に流れる。

   ```sh
   curl -N http://127.0.0.1:3000/events
   ```

3. 入力を送る。202 を返し、応答は `message.created` のイベントで届く。

   ```sh
   curl -X POST http://127.0.0.1:3000/conversations/first/inputs \
     -H "Content-Type: application/json" \
     -d '{"text": "宿まであと何 km か教えてほしい。"}'
   ```

## API の定義

API の振る舞い (会話・イベント・承認と質問・定期実行) は、公開している定義を見る。

- [API の定義](https://ansanloms.github.io/todaimori-server/api/): HTML
- [openapi.json](https://ansanloms.github.io/todaimori-server/api/openapi.json): OpenAPI の定義

手元で作るには `npm run build` を実行する。`dist/openapi.json` と `dist/index.html` ができる。server に定義を配信する経路は無い。

## ドキュメント

- [docs/operation.md](docs/operation.md): 運用 (データの置き場・workspace・再起動・DB の版・停止・待ち受けと認証)
- [docs/logging.md](docs/logging.md): ログ (形式・出すもの・載せないもの)
