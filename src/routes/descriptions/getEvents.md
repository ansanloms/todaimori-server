全会話のイベントと、定期実行の知らせが 1 本に流れる。

### イベントの一覧

流れるイベントは次の表のとおりである。それぞれのイベントがいつ流れ、何を表すかは、各 schema の説明に書く。イベントの増え方と、未知の種別の扱いは [ServerEvent](#/schemas/serverevent) の説明に従う。

| 種別                   | schema                                                                     | 持つ資源                  |
| ---------------------- | -------------------------------------------------------------------------- | ------------------------- |
| `conversation.running` | [ServerEventConversationRunning](#/schemas/servereventconversationrunning) | `conversation`            |
| `conversation.idle`    | [ServerEventConversationIdle](#/schemas/servereventconversationidle)       | `conversation`            |
| `conversation.updated` | [ServerEventConversationUpdated](#/schemas/servereventconversationupdated) | `conversation`            |
| `message.delta`        | [ServerEventMessageDelta](#/schemas/servereventmessagedelta)               | `conversation`・`message` |
| `message.created`      | [ServerEventMessageCreated](#/schemas/servereventmessagecreated)           | `conversation`・`message` |
| `message.posted`       | [ServerEventMessagePosted](#/schemas/servereventmessageposted)             | `conversation`・`message` |
| `failure`              | [ServerEventFailure](#/schemas/servereventfailure)                         | `conversation`・`failure` |
| `approval.requested`   | [ServerEventApprovalRequested](#/schemas/servereventapprovalrequested)     | `approval`                |
| `approval.resolved`    | [ServerEventApprovalResolved](#/schemas/servereventapprovalresolved)       | `approval`                |
| `approval.rejected`    | [ServerEventApprovalRejected](#/schemas/servereventapprovalrejected)       | `approval`                |
| `question.requested`   | [ServerEventQuestionRequested](#/schemas/servereventquestionrequested)     | `question`                |
| `question.resolved`    | [ServerEventQuestionResolved](#/schemas/servereventquestionresolved)       | `question`                |
| `question.rejected`    | [ServerEventQuestionRejected](#/schemas/servereventquestionrejected)       | `question`                |
| `scheduler.triggered`  | [ServerEventSchedulerTriggered](#/schemas/servereventschedulertriggered)   | `scheduler`               |

承認と質問のイベントがどの会話のものかは `approval.conversation`・`question.conversation` で分かる。

会話の実行の状態は専用のイベント (`conversation.running`・`conversation.idle`) で伝える。答えを待っているかどうかは、イベントで伝えない。待っている承認か質問が 1 件以上ある会話は、答えを待っている。無ければ、最後に届いた `conversation.running`・`conversation.idle` に従う。待たせた入力があるかどうかも、イベントで伝えない。

### イベントが持つ会話の内容

`conversation` はどのイベントでも、そのイベントを流した時点の会話の内容で、`config` も流した時点の現行の設定である。実行中に設定を置き換えても、その実行は元の設定のまま続く。このため、置き換えの後に流れるイベントには新しい設定が載り、その実行が使っている設定とは食い違うことがある。会話の最新の設定は `conversation.updated` で追う。

### イベントで伝えない変更

会話の作成はイベントを流さないので、client が知らない ID のイベントが届くことがある。ほかの client が作った会話や、削除の後に作り直された会話がそれに当たる。その会話の設定はイベントの `conversation` に載っている。会話の削除を表すイベントも無く、削除では `conversation.idle` も流れない。実行中の会話をほかの client が消しても、見ている client には実行が終わったことが伝わらない。繋ぎ直すと、再現に現れないことで idle と分かる。消した後は、同じ ID で作り直されるまで、その会話のイベントは流れない。作り直しはイベントを流さない。

定期実行の登録・置き換え・削除はイベントで流れない。削除を表す別のイベントは無い。繋がっている client は、`trigger` が `schedule` の `scheduler.triggered` から `once` の定義が消えたことが分かる。切断中の分は `GET /schedulers` を取り直して分かる。ほかの client が操作した変更は、`GET /schedulers` を取り直して知る。

### SSE の形式

イベントの種別は data の `type` で表す。client は `type` を確かめてから中身を読む。SSE の `event` フィールドは使わない。`id` フィールドと `retry` フィールドも使わない。再接続のときに `Last-Event-ID` が届いても、server は無視する。

### 接続の維持と切断

server は、イベントを流さない間も、15 秒ごとにコメント行 (`:` で始まる行) を流す。client はコメント行を無視する。何も届かない時間が続いたら、client は接続が切れたとみなして繋ぎ直してよい。

client が読まないまま、送れていないイベントが溜まり続けると、server は接続を切る。送れていなかったイベントは届かない。client は繋ぎ直す。

stream を開始した後の失敗は、切断だけで伝える。client は繋ぎ直す。500 の response は stream を開始する前の失敗に限る。

### イベントの順序

`conversation.running`・`message.delta`・`message.created`・`failure`・`conversation.idle` は、その実行を起こした入力に `correlationId` があれば、同じ値を載せる。承認と質問のイベントには載せない。承認や質問からの再開で流れる `conversation.running` も、元の実行の入力の値を載せる。

AI の応答の Message 1 つについて、`message.delta` が 0 件以上流れた後に、同じ `message.id` の `message.created` が流れる。`message.created` は全文を持つ。実行の失敗や中断では、`message.delta` だけが流れて `message.created` が流れない Message がありうる。`message.posted` の Message には、`message.delta` も `message.created` も流れない。

1 つの出来事で承認や質問のイベントと会話の状態のイベントの両方が流れるときは、承認や質問のイベントが先に流れる。`approval.resolved`・`approval.rejected`・`question.resolved`・`question.rejected` の後に `conversation.running` または `conversation.idle` が流れる。このため、`conversation.idle` が届いた時点で、その会話に待っている承認と質問は無い。接続した直後の再現には、この順序は当てはまらない。

承認への `comment` の無い拒否と、承認または質問の期限切れでは、その実行を終える。同じ会話でほかに待っている承認と質問は、理由 `cancelled` の `approval.rejected` と `question.rejected` で打ち切る。その後に `conversation.idle` が流れる。打ち切りでも実行は続かない。削除 (`DELETE /conversations/{id}`) では、待っている承認と質問を理由 `cancelled` で打ち切るイベントが流れる。`conversation.idle` は流れない。

承認または質問を待っている間に実行が失敗した場合、待っている承認は理由 `cancelled` の `approval.rejected` で、待っている質問は理由 `cancelled` の `question.rejected` で消える。このとき、`failure`、`approval.rejected` と `question.rejected`、`conversation.idle` の順に流れる。

### 待たせた入力

実行が終わるたびに `conversation.idle` が流れ、待っている入力があれば、その先頭 1 件で次の実行を始め、続けて `conversation.running` が流れる。入力を待たせる決めは [`POST /conversations/{id}/inputs`](#/conversations/postconversationsidinputs) の説明に従う。

### 接続した直後の再現

切断中のイベントは再送しない。接続した直後に、その時点の状態を流す。答えを待っていない実行中の会話には `conversation.running`、待っている承認には `approval.requested`、待っている質問には `question.requested` を流す。再現の `conversation.running` は、実行中の入力の `correlationId` を載せる。答えを待つ会話には `conversation.running` を流さず、`approval.requested`・`question.requested` で分かる。この会話の待っている承認と質問が、実行が続く答えで無くなると、その答えのイベントに続けて `conversation.running` が流れる。この 2 つの間だけ、client の手元では待っているものも会話のイベントも無く、会話は idle に見える。会話のイベントも承認・質問のイベントも流れなかった会話は idle とみなす。`scheduler.triggered` と `message.posted` はこの再現に含まれない。

この再現は接続した時点の状態である。その時点より後に起きたイベントは、再現の後に流れる。再現の終わりを示す印は無く、再現の中の順序に意味は無い。client は接続した時点で手元の状態を捨てる。全会話を idle、待っている承認と質問を無しとしてから、届いたイベントを順に当てる。再現の `approval.requested`・`question.requested` は新しい要求と区別できない。同じ承認や質問を二重に扱わないよう、client は ID で見分ける。

### server の停止

止める合図を受けた server は、実行中の実行が終わるのを待ってから止まる。その間、新しい入力は 503 で断り、待たせた入力は捨てる。待っている承認と質問には答えられる。実行が終わると、そのイベントを流し終えてから接続を切る。1 回目の合図から 1 秒以内の合図は無視する。それより後にもう一度合図を受けると、実行を中断し、接続を切って止まる。どちらも、client には切断だけで伝わる。

server が止まった後に残るのは、定期実行の定義と会話である。止まった時点で実行中だった実行、待たせた入力、待っている承認と質問は残らない。起動し直した server に繋いだ時点では、どの会話も idle で、待っている承認と質問は無い。
