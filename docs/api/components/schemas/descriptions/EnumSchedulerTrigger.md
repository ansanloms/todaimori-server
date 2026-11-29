定期実行がどの経路で発火したかを表す。`schedule` は時刻が来た。`manual` は `POST /schedulers/{id}/trigger` で手で発火した。`once` が `true` の定義は、`schedule` のときに消え、`manual` のときは残る。
