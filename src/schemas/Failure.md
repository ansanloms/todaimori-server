失敗。RFC 9457 Problem Details for HTTP APIs の形である。

`type` は `about:blank` で固定する。失敗の種別を識別する値は持たない。client は `status` と、呼んだ操作で分岐する。`detail` は人が読む文で、文面は決まっていない。client は分岐に使わない。

`failure` イベントでは、`detail` に原因の文 (切った印 `…` を含めて最大 1000 UTF-16 code unit) が入る。原因の文が空のとき、または文字列にできない値が投げられたときは、`detail` は付かない。文には AI の応答の断片を含みうる。`instance` には失敗ごとの ID が `urn:uuid:` の形で入り、ログの `todaimori.failure.instance` と同じ値である。
