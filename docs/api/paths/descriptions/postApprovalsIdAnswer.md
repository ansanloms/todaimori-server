承認に答える。答えは 3 種類ある。`allow` は今回だけ許可する。`allowAlways` は許可し、同じ規則に当たる使用を、以後に作られる承認では聞かない。`deny` は拒否する。

`comment` は拒否の理由で、`deny` のときだけ付けられる。付けると理由として AI に渡り、AI は作業を続ける。付けなければ、その実行を終える。同じ会話でほかに待っている承認と質問は、理由 `cancelled` で打ち切る。待っている入力は捨てず、続けて動かす。ここが `POST /conversations/{id}/stop` と違う。`allow` や `allowAlways` に `comment` を付けると、400 を返す。

答えはどの client からでも送れる。先に届いた答えで確定する。確定すると承認は消え、許可なら `approval.resolved`、`deny` なら理由 `declined` の `approval.rejected` が流れる。`comment` を付けていれば `approval.rejected` にも載る。後から届いた答えには、承認が既に無いので 404 を返す。期限が過ぎた承認と打ち切られた承認も消えているので、404 を返す。

期限が過ぎた承認は `comment` の無い拒否と同じく実行を終える。理由 `expired` の `approval.rejected` が流れる。同じ会話でほかに待っている承認と質問は、理由 `cancelled` で打ち切る。

`allowAlways` で覚える規則は server 全体で 1 つの許可として残る。会話ごとや作業ディレクトリごとの単位ではない。覚えた規則を取り消す操作は API に無い。規則は保存する。server が止まっても残る。

規則は以後に作られる承認にだけ効く。同じ規則に当たる承認が既に待っていても、それは消えず、待ちのまま残る。同じ会話の承認も別の会話の承認も同じ扱いで、残った承認には client が 1 件ずつ答える。残った承認にも `allowAlways` で答えられる。既に覚えている規則と同じ規則なら、答えは成功し、規則は増えない。許可の種類 (`allow` か `allowAlways` か) は他の client に伝わらない。`approval.resolved` は、承認が許可されて消えたことだけを表す。

`rules` を持たない承認に `allowAlways` で答えると、400 を返す。

1 つの会話が複数の承認や質問を同時に待つことがある。許可と `comment` 付きの拒否では、ほかに待っているものが残っていれば会話は答えを待つ状態のままで、`conversation.running` は流れない。残りも実行が続く答えで片付いた時点で、`conversation.running` が流れる。

承認を待つ間に `POST /conversations/{id}/inputs` で送った入力は、待たせておき、実行が終わった後に動かす。許可や `comment` 付きの拒否の直後には動かさない。停止 (`POST /conversations/{id}/stop`) と削除では、承認と一緒に破棄する。

検査は次の順で進める。

1. body の形を検査する。不正なら 400 を返す。body が JSON として読めない場合と、Content-Type が `application/json` でない場合も、資源を引く前に 400 を返す。body の形は schema で決まる範囲を指し、`answer` の値と `comment` の組み合わせを含む。
2. 承認を引く。無ければ 404 を返す。
3. 承認の中身に依る検査をする。不正なら 400 を返す。`rules` を持たない承認への `allowAlways` がこれに当たる。

存在しない承認に形の不正な body や JSON として読めない body を送ると、404 ではなく 400 を返す。
