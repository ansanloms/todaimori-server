定期実行の定義を登録する。ID は client が決める。既にある ID を指した場合は、body の内容で置き換える。置き換えた内容は、次の発火から効く。

時刻が来たら、`scheduler.triggered` を `GET /events` に繋がっている全 client に流す。server は `input` を解釈せず、入力の送信も処理の実行もしない。それらは知らせを受けた client が行う。誰も繋がっていないときに来た時刻の知らせは捨て、後から流さない。

ID がどの client のものかを server は解釈しない。複数の client が同じ server を使うときは、自分が登録した定期実行を見分けられるよう、client の側で ID に接頭辞を付ける。server は接頭辞を検査しない。

`once` が `true` の定義は、時刻が来た時点で消える。誰も繋がっておらず知らせを捨てた場合も消える。server は知らせが届いたかどうかを確かめない。手での発火 (`POST /schedulers/{id}/trigger`) では消えない。

`schedule` の書式が誤っている場合は 400 を返す。
