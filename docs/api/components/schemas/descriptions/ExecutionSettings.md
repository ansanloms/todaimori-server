AI の実行の設定。`model` と `effort` を必ず持つ。会話で `settings` を指定していない場合は、server の既定値が入る。`settings` を書くときは `model` と `effort` の両方が要り、片方だけは省けない。

`effort` の値は定義で縛らない。server が受け付けない値を弾く。

`systemPrompt` は任意である。省くと、追加の指示が無い実行になる。server の既定値には含まれないので、設定を置き換えていない会話の `settings` には `systemPrompt` が無い。
