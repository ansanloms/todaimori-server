定期実行の定義。決まった時刻に、`GET /events` へ `scheduler.triggered` を流す。server は `input` を解釈せず、何も実行しない。定義は保存する。server が止まっても残る。
