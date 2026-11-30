全会話のイベントと、定期実行の知らせが 1 本に流れる。会話のイベント (`conversation.running`・`conversation.waiting`・`conversation.idle`・`conversation.updated`・`conversation.deleted`・`message.created`・`failure`) は `conversation` を持つ。承認のイベント (`approval.requested`・`approval.resolved`・`approval.rejected`) は `approval` を持ち、質問のイベント (`question.requested`・`question.resolved`・`question.rejected`) は `question` を持つ。どの会話のものかは `approval.conversation`・`question.conversation` で分かる。`conversation` はどのイベントでも、そのイベントを流した時点の会話の内容で、`config` も流した時点の現行の設定である。実行中に設定を置き換えても、その実行は元の設定のまま続く。このため、置き換えの後に流れるイベントには新しい設定が載り、その実行が使っている設定とは食い違うことがある。会話の最新の設定は `conversation.updated` で追う。client は `type` を確かめてから中身を読む。承認の要求と解決はここに流れる。`approval.requested` は `approval` を持つ。`approval.resolved` は許可されて、`approval.rejected` は許可されずに承認が消えたことを表し、どちらも消える直前の `approval` を持つ。`approval.rejected` は理由 `reason` と、拒否に付けた `comment` も持つ。答えは `POST /approvals/{id}/answer` で送り、取り直しは `GET /approvals` で行う。質問の要求と解決もここに流れる。`question.requested` は `question` を持つ。`question.resolved` は答えが出て、`question.rejected` は答えが出ずに質問が消えたことを表し、どちらも消える直前の `question` を持つ。`question.resolved` は確定した答え `answers` も持つ。`question.rejected` は理由 `reason` と、断るときに付けた `comment` も持つ。答えは `POST /questions/{id}/answer` で送り、取り直しは `GET /questions` で行う。定期実行の知らせ `scheduler.triggered` は `scheduler` を持ち、繋がっている全 client に、時刻が来たとき、または `POST /schedulers/{id}/trigger` が呼ばれたときに流れる。自分が登録した定期実行かどうかは、`scheduler.id` で見分ける。どちらの経路かは `trigger` で分かる。

イベントの種別は data の `type` で表す。SSE の `event` フィールドは使わない。`id` フィールドと `retry` フィールドも使わない。再接続のときに `Last-Event-ID` が届いても、server は無視する。

server は、イベントを流さない間も、15 秒ごとにコメント行 (`:` で始まる行) を流す。client はコメント行を無視する。何も届かない時間が続いたら、client は接続が切れたとみなして繋ぎ直してよい。

会話の実行の状態は、専用のイベントで伝える。実行を始めた、または再開すると `conversation.running`、利用者の答えを待つと `conversation.waiting`、実行を終えると `conversation.idle` が流れる。待っている入力があるかどうかは含まない。`conversation.updated` は会話の設定が変わったときだけ流れ、状態が変わっても流れない。会話が消えると `conversation.deleted` が流れる。

定期実行の登録・置き換え・削除はイベントで流れない。削除を表す別のイベントは無い。繋がっている client は、`trigger` が `schedule` の `scheduler.triggered` から `once` の定義が消えたことが分かる。切断中の分は `GET /schedulers` を取り直して分かる。ほかの client が操作した変更は、`GET /schedulers` を取り直して知る。

承認または質問を待つ間、会話は答えを待つ状態にある。`conversation.waiting` は、待っている承認と質問が 0 件から 1 件以上になったときに 1 回だけ流れる。待っている間に承認や質問が増えても、重ねては流れない。増えた分は `approval.requested` と `question.requested` で分かる。承認と質問は区別せず、合わせて数える。

許可 (`allow`・`allowAlways`)、`comment` 付きの拒否、質問への `reply` と `decline` では、実行が続く。ほかに待っている承認や質問が残っていれば、会話は答えを待つ状態のままで、`conversation.running` は流れない。実行が続く答えで待っているものが無くなった時点で、`conversation.running` が流れる。

承認への `comment` の無い拒否と、承認または質問の期限切れでは、その実行を終える。同じ会話でほかに待っている承認と質問は、理由 `cancelled` の `approval.rejected` と `question.rejected` で打ち切る。その後に `conversation.idle` が流れる。

打ち切りでも実行は続かない。停止 (`POST /conversations/{id}/stop`) と実行の失敗では `conversation.idle` が流れる。ただし、何も実行していない (idle の) 会話への停止では流れない。`conversation.idle` は、状態が idle に変わったときだけ流れる。削除 (`DELETE /conversations/{id}`) では `conversation.idle` が流れない。待っている承認と質問を理由 `cancelled` で打ち切るイベントの後に、`conversation.deleted` が流れる。`conversation.deleted` の後は、同じ ID で会話が作り直されるまで、その会話のイベントは流れない。作り直しはイベントを流さない。作り直した後に流れるイベントは、新しい会話のものである。client は `conversation.deleted` を受けたら、その会話を手元から消す。手元に無い ID のイベントが届いたら、新しい会話として扱う。設定はイベントの `conversation` に載っている。実行中の会話が消えても、区切りは `conversation.deleted` が担う。

1 つの出来事で承認や質問のイベントと会話の状態のイベントの両方が流れるときは、承認や質問のイベントが先に流れる。`approval.requested` と `question.requested` の後に `conversation.waiting` が流れる。`approval.resolved`・`approval.rejected`・`question.resolved`・`question.rejected` の後に `conversation.running`・`conversation.idle` または `conversation.deleted` が流れる。このため、`conversation.idle` または `conversation.deleted` が届いた時点で、その会話に待っている承認と質問は無い。接続した直後の再現には、この順序は当てはまらない。

実行中と、承認や質問を待つ間に届いた入力は、待たせておく。待たせた入力は、実行が終わった後に動かす。実行が続く答えの直後には動かさない。実行が終わるたびに `conversation.idle` が流れ、待っている入力があれば、続けて `conversation.running` が流れる。`conversation.idle` が流れた時点が応答の区切りである。

AI の応答は、まとまり 1 件ごとに `message.created` で届く。断片では届かない。

実行が失敗すると `failure` が流れる。失敗の後も会話は続き、`conversation.idle` が流れる。承認または質問を待っている間に失敗した場合、待っている承認は理由 `cancelled` の `approval.rejected` で、待っている質問は理由 `cancelled` の `question.rejected` で消える。このとき、`failure`、`approval.rejected` と `question.rejected`、`conversation.idle` の順に流れる。

切断中のイベントは再送しない。接続した直後に、その時点の状態を流す。実行中の会話には `conversation.running`、承認や質問を待つ会話には `conversation.waiting`、待っている承認には `approval.requested`、待っている質問には `question.requested` を流す。流れなかった会話は idle とみなす。切断中に流れた `conversation.deleted` は送り直されず、削除された会話は再現に載らないので、繋ぎ直しでは削除が分からない。削除された会話は client の手元に残る。その会話への操作 (入力・停止・削除) は 404 を返すので、client はそこで削除を知る。`scheduler.triggered` はこの再現に含まれない。

この再現は、接続した時点の状態である。その時点より後に起きたイベントは、再現の後に流れる。再現の終わりを示す印は無く、再現の中の順序に意味は無い。client は、接続した時点で手元の状態を捨てる。全会話を idle、待っている承認と質問を無しとしてから、届いたイベントを順に当てる。再現の `approval.requested`・`question.requested` は、新しい要求と区別できない。同じ承認や質問を二重に扱わないよう、client は ID で見分ける。

server が止まると、実行中の実行、待たせた入力、待っている承認と質問は消える。起動し直した server に繋いだ時点では、どの会話も idle で、待っている承認と質問は無い。定期実行の定義と会話は残る。

イベントは追加のみで増える。client は未知の `type` を無視する。
