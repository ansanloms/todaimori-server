実行が失敗した。失敗の後も会話は続き、`conversation.idle` が流れる。`failure` の中身は `Failure` の形のままで、`status` は 500、`type` は `about:blank` で固定する。失敗の種類 (エンジンのエラー・タイムアウト・モデルの拒否) は分けない。`detail` は人が読む文で、client は分岐に使わない。

`detail` には原因の文 (切った印 `…` を含めて最大 1000 UTF-16 code unit) が入る。原因の文が空のとき、または文字列にできない値が投げられたときは、`detail` は付かない。文には AI の応答の断片を含みうる。`instance` には失敗ごとの ID が `urn:uuid:` の形で入り、ログの `todaimori.failure.instance` と同じ値である。
