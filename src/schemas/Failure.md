失敗。RFC 9457 Problem Details for HTTP APIs の形である。

`type` は `about:blank` で固定する。失敗の種別を識別する値は持たない。client は `status` と、呼んだ操作で分岐する。`detail` は人が読む文で、文面は決まっていない。client は分岐に使わない。
