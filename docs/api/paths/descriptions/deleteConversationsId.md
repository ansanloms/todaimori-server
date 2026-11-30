会話と、その文脈を消す。実行中なら止め、待っている入力をすべて捨てる。待っている承認と質問は打ち切り、理由 `cancelled` の `approval.rejected` と `question.rejected` を流す。その後、会話が実行中か答えを待っていたなら [`conversation.idle`](#/schemas/servereventconversationidle) を流し、その後に会話を消す。既に idle だった会話では `conversation.idle` を流さない。このイベントの `conversation` はほかのイベントと同じく流した時点 (消す直前) の会話の内容である。

削除そのものを表すイベントは無く、削除はほかの client に伝わらない。イベントで伝えない変更の扱いは [`GET /events`](#/events/getevents) の説明に従う。削除済みの ID への入力・停止・削除は 404 を返す。同じ ID で `PUT` すれば作り直せる。

server が会話の状態を変え、これらのイベントを流し終えてから 204 を返す。エンジンのプロセスが終わるのを待つかどうかは定めない。

文脈を切り替えたいときは、消してから同じ ID で作り直す。
