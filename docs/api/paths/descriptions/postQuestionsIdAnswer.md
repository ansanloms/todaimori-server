質問に答える。答えは 2 種類ある。`reply` は質問に答える。`decline` は答えるのを断る。

### 答えの内容

`reply` では `answers` を付ける。`answers` は質問の `questions` と同じ順序・同じ個数で並べ、各項目に選んだ `labels` か自由入力の `text` を入れる。`multiSelect` が `true` の質問は複数の `labels` と、`labels` と `text` の併用を受け付ける。`false` の質問は `labels` を 1 つだけか `text` だけを受け付ける。`reply` に `comment` を付けると、400 を返す。

`decline` は回答の拒否として AI に渡り、AI は作業を続ける。`comment` を付けると理由として AI に渡る。`decline` に `answers` を付けると、400 を返す。

### 答えの確定

答えはどの client からでも送れる。先に届いた答えで確定する。確定すると質問は消え、`reply` なら `answers` を持つ `question.resolved`、`decline` なら理由 `declined` の `question.rejected` が流れる。`comment` を付けていれば `question.rejected` にも載る。後から届いた答えには、質問が既に無いので 404 を返す。期限が過ぎた質問と打ち切られた質問も消えているので、404 を返す。

### 期限切れ

期限が過ぎるまで答えが無いと、実行を終える。理由 `expired` の `question.rejected` が流れる。同じ会話でほかに待っている承認と質問は、理由 `cancelled` で打ち切る。

### 複数の承認や質問を待つ会話

1 つの会話が複数の承認や質問を同時に待つことがある。`reply` と `decline` では、ほかに待っているものが残っていれば会話は答えを待つ状態のままで、`conversation.running` は流れない。残りも実行が続く答えで片付いた時点で、`conversation.running` が流れる。

### 待たせた入力

質問を待つ間に `POST /conversations/{id}/inputs` で送った入力は、待たせておき、実行が終わった後に動かす。`reply` や `decline` の直後には動かさない。停止 (`POST /conversations/{id}/stop`) と削除では、質問と一緒に破棄する。

### 検査の順序

検査は次の順で進める。

1. body の形を検査する。不正なら 400 を返す。body が JSON として読めない場合と、Content-Type が `application/json` でない場合も、資源を引く前に 400 を返す。body の形は schema で決まる範囲を指し、`answer` の値と `answers`・`comment` の組み合わせを含む。
2. 質問を引く。無ければ 404 を返す。
3. 質問の中身に依る検査をする。不正なら 400 を返す。`answers` の個数、`options` に無い `label`、`multiSelect` と `labels`・`text` の組み合わせがこれに当たる。

存在しない質問に形の不正な body や JSON として読めない body を送ると、404 ではなく 400 を返す。
