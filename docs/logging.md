# ログ

形式と属性の名前は [Issue #162](https://github.com/ansanloms/todaimori-server/issues/162) が定める。この文書は現状の事実だけを短く書く。

## 形式

stdout に OTLP の JSON を出す。1 行に `LogsData` 1 つで、その中に `LogRecord` 1 件が入る。`service.name` は `todaimori-server` で、環境変数 `OTEL_SERVICE_NAME` があればそちらを使う。severity は `INFO` と `ERROR` の 2 つだけである。

出力の失敗 (書き込みや serialize の失敗) は無視する。呼び出し元の処理も process も止めない。

## 出すもの

- `INFO`: 要求の記録と、イベントの購読の切断。
  - 要求の記録は 1 要求につき 1 行である。method・path (query を含めない)・status・所要時間を載せる。4xx と 5xx でも `INFO` である。
- `ERROR`: 上の 2 つ以外のすべて。例外には `exception.type`・`exception.message`・`exception.stacktrace` が付く。

次は出ない。

- 起動時のログ。
- エンジンの実行の開始と所要時間の記録。

## 載せないもの

要求の body と header は出さない。発言と system prompt も要求の記録には載らない。

ただし `exception.message` と `exception.stacktrace` には、例外が持つ文字列が入る。SDK が返すエラーの内容や、子 process (`claude`) の stderr が入りうる。「本文が一切出ない」とは言えない。文字列 1 つごとに 10,000 文字で切る。

`failure` イベントの `detail` に載る原因の文も、イベントを購読する client すべてに流れる。載る内容は [Failure](https://ansanloms.github.io/todaimori-server/api/#/schemas/failure) の説明に従う。
