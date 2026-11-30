# todaimori API

todaimori の server が提供する API (REST + SSE) の定義である。

## 失敗

失敗の応答は、どれも `Failure` の形で、Content-Type は `application/problem+json` である。

定義に無い path への要求は 404 を返す。path は在るがメソッドが違う要求も 404 を返す。

body を取る操作は、body が JSON として読めない要求に 400 を返す。body を取る操作は、Content-Type が `application/json` でない要求にも 400 を返す。

入力の上限は定めない。inputs の `text`、config の `systemPrompt`、body 全体の大きさのいずれにも、上限の数値を定めていない。
