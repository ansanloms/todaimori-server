# todaimori API

todaimori の server が提供する API (REST + SSE) の定義である。

## イベントの流れ

client は操作を HTTP の要求で送り、その結果を [`GET /events`](#/events/getevents) の stream で受け取る。操作の応答が伝えるのは受理だけで、実行の経過と結果は stream に流れる。

この節はイベントが流れる順を図で示す。個々の決めは `GET /events` の説明と、各イベントの schema の説明に書く。

### 会話の状態

会話は idle・running・waiting のいずれかの状態にある。running と idle に変わるときは、その状態を表すイベントが流れる。waiting に変わるときは、承認や質問が求められたことを表すイベントが流れる。

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> running: conversation.running
  running --> waiting: approval.requested / question.requested
  waiting --> running: conversation.running
  running --> idle: conversation.idle
  waiting --> idle: conversation.idle
```

それぞれの遷移のきっかけは次の表のとおりである。

| 遷移                 | きっかけ                                                               | 流れるイベント                                                                                                                 |
| -------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| idle から running    | 入力が届いて実行が始まる。または、待たせた入力で次の実行が始まる       | [`conversation.running`](#/schemas/servereventconversationrunning)                                                             |
| running から waiting | 待っている承認と質問が、0 件から 1 件以上になる                        | [`approval.requested`](#/schemas/servereventapprovalrequested)・[`question.requested`](#/schemas/servereventquestionrequested) |
| waiting から running | 実行が続く答えが届き、待っている承認と質問が無くなる                   | [`conversation.running`](#/schemas/servereventconversationrunning)                                                             |
| running から idle    | 実行が終わる、または失敗する。会話が停止される                         | [`conversation.idle`](#/schemas/servereventconversationidle)                                                                   |
| waiting から idle    | 実行を終える答えが届く、期限が切れる、実行が失敗する。会話が停止される | [`conversation.idle`](#/schemas/servereventconversationidle)                                                                   |

waiting は、待っている承認か質問が 1 件以上あることから導く。イベントでは伝えない。

実行が続く答えは承認への許可と `comment` 付きの拒否、質問への答えと断りである。実行を終える答えは承認への `comment` の無い拒否である。

`message.delta`、`message.created`、`message.posted`、`conversation.updated`、承認と質問のイベントは、会話の状態を変えない。

### 入力から応答まで

次の図は入力を 1 件送り、途中で承認を 1 件求められて許可した場合の順である。server から client への矢印はどれも `GET /events` の stream に流れるイベントである。操作の応答は図に載せていない。

```mermaid
sequenceDiagram
  participant C as client
  participant S as server
  C->>S: POST /conversations/{id}/inputs
  S-->>C: conversation.running
  S-->>C: message.delta (0 件以上)
  S-->>C: message.created
  S-->>C: approval.requested
  C->>S: POST /approvals/{id}/answer
  S-->>C: approval.resolved
  S-->>C: conversation.running
  S-->>C: message.delta (0 件以上)
  S-->>C: message.created
  S-->>C: conversation.idle
```

`message.delta` は応答の断片で、同じ `message.id` の `message.created` が全文を持つ。実行の失敗や中断では、`message.created` が流れない Message がありうる。

承認や質問のイベントは、同じ出来事で流れる `conversation.running`・`conversation.idle` より先に流れる。このため、`conversation.idle` が届いた時点で、その会話に待っている承認と質問は無い。

待たせた入力があれば、`conversation.idle` に続けて、次の実行の `conversation.running` が流れる。

実行が途中で終わる場合に流れるイベントは、次の表のとおりである。どの場合も最後に `conversation.idle` が流れる。

| 出来事                        | `conversation.idle` の前に流れるイベント                                                                                                   |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 承認への `comment` の無い拒否 | その承認の `approval.rejected` (理由 `declined`)。ほかに待っている承認と質問の `approval.rejected`・`question.rejected` (理由 `cancelled`) |
| 承認または質問の期限切れ      | その承認または質問の `approval.rejected`・`question.rejected` (理由 `expired`)。ほかに待っているものは理由 `cancelled`                     |
| 実行の失敗                    | `failure`。続けて、待っている承認と質問の `approval.rejected`・`question.rejected` (理由 `cancelled`)                                      |
| 会話の停止                    | 待っている承認と質問の `approval.rejected`・`question.rejected` (理由 `cancelled`)                                                         |

停止では、会話が既に idle なら `conversation.idle` は流れない。削除では、待っている承認と質問を打ち切るイベントだけが流れ、`conversation.idle` は流れない。

### 接続と再現

server は切断中のイベントを再送しない。代わりに、接続した直後に、その時点の状態をイベントで流す。

```mermaid
sequenceDiagram
  participant C as client
  participant S as server
  C->>S: GET /events
  Note over C: 手元の状態を捨てる
  S-->>C: その時点の状態の再現
  S-->>C: その後に起きたイベント
  S-->>C: コメント行 (15 秒ごと)
  Note over C,S: 切断
  C->>S: GET /events
  Note over C: 手元の状態を捨てる
  S-->>C: その時点の状態の再現
```

再現で流れるイベントは次の表のとおりである。

| 対象                           | 流れるイベント         |
| ------------------------------ | ---------------------- |
| 答えを待っていない実行中の会話 | `conversation.running` |
| 待っている承認                 | `approval.requested`   |
| 待っている質問                 | `question.requested`   |

client は接続した時点で、全会話を idle、待っている承認と質問を無しとする。その上で、届いたイベントを順に当てる。再現の終わりを示す印は無い。再現の `approval.requested`・`question.requested` は新しい要求と区別できないので、client は ID で見分ける。

### 定期実行

定期実行の時刻が来るか、`POST /schedulers/{id}/trigger` が呼ばれると、[`scheduler.triggered`](#/schemas/servereventschedulertriggered) が、繋がっている全 client に流れる。このイベントは接続した直後の再現に含まれない。

## 失敗

失敗の応答は、どれも `Failure` の形で、Content-Type は `application/problem+json` である。

定義に無い path への要求は 404 を返す。path は在るがメソッドが違う要求も 404 を返す。

body を取る操作は、body が JSON として読めない要求に 400 を返す。body を取る操作は、Content-Type が `application/json` でない要求にも 400 を返す。

入力の上限は定めない。inputs の `text`、config の `systemPrompt`、body 全体の大きさのいずれにも、上限の数値を定めていない。
