時刻を待たずに、`scheduler.triggered` を今すぐ 1 回流す。流し方は時刻が来たときと同じで、`GET /events` に繋がっている全 client に流れる。流し終えてから 204 を返す。

server は知らせが届いたかどうかを確かめない。`once` が `true` の定義も、手での発火では消えない。定義は残り、時刻が来れば改めて流れる。この操作で流れる `scheduler.triggered` の `trigger` は `manual` になる。
