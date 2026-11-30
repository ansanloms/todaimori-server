実行が失敗した。失敗の後も会話は続き、`conversation.idle` が流れる。`failure` の中身は `Failure` の形のままで、`status` は 500、`type` は `about:blank` で固定する。失敗の種類 (エンジンのエラー・タイムアウト・モデルの拒否) は分けない。`detail` は人が読む文で、client は分岐に使わない。
