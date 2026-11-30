その会話の実行を中断し、待っている入力をすべて捨てる。文脈は残す。待っている承認は打ち切り、理由 `cancelled` の `approval.rejected` を流す。待っている質問も打ち切り、理由 `cancelled` の `question.rejected` を流す。実行を止めると `conversation.idle` が流れる。

server が会話の状態を変え、イベントを流し終えてから 204 を返す。エンジンのプロセスが終わるのを待つかどうかは定めない。

何も実行していない (idle の) 会話に送っても 204 を返す。このときは `conversation.idle` を流さない。`conversation.idle` は、状態が idle に変わったときだけ流れる。
