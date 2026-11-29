定期実行の時刻が来た、または `POST /schedulers/{id}/run` が呼ばれた。`GET /events` に繋がっている全 client に流れる。client は、自分が登録した定期実行かどうかを `scheduler.id` で見分ける。
