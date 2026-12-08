Message の断片が届いた。AI の応答が完成する前に、できた分を差分で流す。client はこれで、文が全部できる前に読み上げなどを始められる。

`message.id` が同じ `message.delta` を届いた順につなげた文は、同じ ID の `message.created` の `text` と一致する。全文は `message.created` が持つ。1 つの Message について、`message.delta` が 0 件以上流れた後に `message.created` が流れる。

実行の失敗や中断では、`message.delta` だけが流れて `message.created` が流れない Message がありうる。その断片は、完成した応答として扱わない。

`message.delta` は、購読している全 client に常に流れる。
