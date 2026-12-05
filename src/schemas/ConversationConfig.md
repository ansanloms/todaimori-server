AI の実行の設定。`model` と `effort` を必ず持つ。`config` を書くときは `model` と `effort` の両方が要り、片方だけは省けない。

`model` と `effort` の値は定義で縛らない。server が受け付けない値は 400 で弾く。

応答とイベントの `model` は、client が送った値のまま返す。server はエイリアスを解決した名前を返さない。

`systemPrompt` は任意である。省くと、追加の指示が無い実行になる。

`permissionMode` は任意である。省くと `default` で実行する。値は `EnumPermissionMode` のいずれかで、それ以外は 400 で弾く。
