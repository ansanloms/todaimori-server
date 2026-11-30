// docs/api の会話の状態遷移とイベントの順序の模型 (issue #39・#40)。
// 会話 1 つを模型にする。承認と質問は区別せず「要求」として扱う。
// 区別しないので、模型は定義より広い挙動を許す。たとえば定義では質問の decline は実行が続くが、
// 模型は質問に当たる要求が Declined で実行を終える並びも検査する。不変条件は、この広い挙動の全部で成り立つ。
//
// 範囲: 承認・質問は 3 件まで、待たせる入力は 2 件まで。
// 同じ ID での作り直しは、この模型の対象外である。Deleted の後は stutter だけで、作り直しの遷移は持たない。
// 削除を表すイベントは無い。client は削除を知らず、会話が running か waiting だったときの conversation.idle で idle になる。
// proposed が docs/api に書いた決めのとおりの模型で、不変条件を守る。
// keepSiblings・convFirst・runningPerAnswer は対照で、決めの 1 つを外すと不変条件が破れることを確かめる。
//
// 検査の方法:
//   npm test は乱択のシミュレーションで、proposed の違反なしと、対照 3 つの違反を確かめる。
//   全探索は quint verify conversation.qnt --main proposed --invariant inv --backend tlc で行う。
//   JDK が要る。nixpkgs の quint は同梱する。
//   proposed は乱択で、seed を固定しない。対照 3 つは、違反が出ることを毎回同じ並びで確かめるために、
//   固定の seed (package.json の scripts.test を参照) を使う。
//   quint の版や模型を変えて対照が違反を出さなくなったら、まず TLC の全探索 (quint verify ... --backend tlc) で
//   違反が残っていることを確かめ、残っていれば seed を選び直す。
//
// 版の制約: quint 0.33.1 は invariant 定義を持たないので、不変条件は val で書く。
module conversation {
  // 発行できる要求の数の上限。
  const N: int
  // 待たせられる入力の数の上限。
  const MAXQ: int
  // 決め 2: 実行を終える答えで、残りの要求を cancelled で打ち切るか。
  const CANCEL_SIBLINGS: bool
  // 決め 3 (順序): 資源のイベントを会話のイベントより先に流すか。
  const RESOURCE_FIRST: bool
  // 決め 1 の対案: 残りがあっても、続く答えのたびに conversation.running を流すか。
  const RUNNING_PER_ANSWER: bool

  type St = Idle | Running | Waiting | Deleted
  type Reason = Declined | Expired | Cancelled
  type Ev =
    | EvRunning
    | EvWaiting
    | EvIdle
    | EvFailure
    | EvRequested(int)
    | EvResolved(int)
    | EvRejected({ id: int, reason: Reason })

  // イベントの列から client が組み立てる状態。ok は I5・I6 が破れていないこと。
  type Client = { st: St, pending: Set[int], ok: bool }

  var conv: St
  var pending: Set[int]
  var nextId: int
  var queue: int
  // 要求ごとの、消えた回数。
  var closed: int -> int
  var client: Client
  // 直前の出来事で流れたイベント。trace を読むために持つ。
  var last: List[Ev]

  // I5: どのイベントの直後でも、idle なら待っている要求は無い。
  pure def i5(c: Client): bool = c.st == Idle implies c.pending == Set()
  // I6: 会話のイベントの直後では、waiting と「待っている要求がある」が同値。
  pure def i6(c: Client): bool = (c.st == Waiting) iff (c.pending != Set())

  pure def afterConv(c: Client): Client = { ...c, ok: c.ok and i5(c) and i6(c) }
  pure def afterRes(c: Client): Client = { ...c, ok: c.ok and i5(c) }

  pure def applyEv(c: Client, e: Ev): Client = match e {
    | EvRunning => afterConv({ ...c, st: Running })
    | EvWaiting => afterConv({ ...c, st: Waiting })
    | EvIdle => afterConv({ ...c, st: Idle })
    | EvFailure => afterRes(c)
    | EvRequested(i) => afterRes({ ...c, pending: c.pending.union(Set(i)) })
    | EvResolved(i) => afterRes({ ...c, pending: c.pending.exclude(Set(i)) })
    | EvRejected(r) => afterRes({ ...c, pending: c.pending.exclude(Set(r.id)) })
  }

  pure def bump(m: int -> int, evs: List[Ev]): int -> int =
    evs.foldl(m, (acc, e) => match e {
      | EvResolved(i) => acc.setBy(i, x => x + 1)
      | EvRejected(r) => acc.setBy(r.id, x => x + 1)
      | _ => acc
    })

  pure def cancels(ids: Set[int]): List[Ev] =
    ids.fold(List(), (acc, i) => acc.append(EvRejected({ id: i, reason: Cancelled })))

  pure def emit(res: List[Ev], cv: List[Ev]): List[Ev] =
    if (RESOURCE_FIRST) res.concat(cv) else cv.concat(res)

  action commit(c: St, p: Set[int], q: int, n: int, evs: List[Ev]): bool = all {
    conv' = c,
    pending' = p,
    queue' = q,
    nextId' = n,
    closed' = bump(closed, evs),
    client' = evs.foldl(client, (acc, e) => applyEv(acc, e)),
    last' = evs,
  }

  // 実行が終わる。待っている入力があれば、idle の直後に次の実行が始まる。
  action endRun(p: Set[int], res: List[Ev]): bool =
    if (queue > 0) {
      // 待たせた入力は 1 件ずつ動かす (docs/api の決め)。まとめて動かさない。
      commit(Running, p, queue - 1, nextId, emit(res, List(EvIdle, EvRunning)))
    } else
      commit(Idle, p, 0, nextId, emit(res, List(EvIdle)))

  action init = all {
    conv' = Idle,
    pending' = Set(),
    queue' = 0,
    nextId' = 0,
    closed' = 0.to(N - 1).mapBy(_ => 0),
    client' = { st: Idle, pending: Set(), ok: true },
    last' = List(),
  }

  // POST /conversations/{id}/inputs
  action input = any {
    all { conv == Idle, commit(Running, pending, queue, nextId, List(EvRunning)) },
    all {
      or { conv == Running, conv == Waiting },
      queue < MAXQ,
      commit(conv, pending, queue + 1, nextId, List()),
    },
  }

  // 実行が承認・質問を発行する。待っている間にも増える。
  action issue = all {
    or { conv == Running, conv == Waiting },
    nextId < N,
    commit(
      Waiting,
      pending.union(Set(nextId)),
      queue,
      nextId + 1,
      emit(List(EvRequested(nextId)), if (conv == Running) List(EvWaiting) else List())
    ),
  }

  // 実行が自分で終わる。
  action finish = all { conv == Running, endRun(pending, List()) }

  // 実行の失敗。待っている要求は cancelled で消える。
  action failure = all {
    or { conv == Running, conv == Waiting },
    endRun(Set(), List(EvFailure).concat(cancels(pending))),
  }

  // 続く答え: allow・allowAlways・comment 付きの deny・reply・decline。
  action answerContinue = all {
    conv == Waiting,
    pending != Set(),
    nondet id = pending.oneOf()
    nondet ev = Set(EvResolved(id), EvRejected({ id: id, reason: Declined })).oneOf()
    val rest = pending.exclude(Set(id))
    if (rest == Set() or RUNNING_PER_ANSWER)
      commit(Running, rest, queue, nextId, emit(List(ev), List(EvRunning)))
    else
      commit(Waiting, rest, queue, nextId, List(ev)),
  }

  // 終わる答え: comment の無い deny と期限切れ。
  // 要求が承認か質問かを区別しないので、Declined での終了は承認の comment の無い deny に当たる。
  action answerTerminate = all {
    conv == Waiting,
    pending != Set(),
    nondet id = pending.oneOf()
    nondet reason = Set(Declined, Expired).oneOf()
    val rest = pending.exclude(Set(id))
    val own = List(EvRejected({ id: id, reason: reason }))
    if (CANCEL_SIBLINGS)
      endRun(Set(), own.concat(cancels(rest)))
    else
      endRun(rest, own),
  }

  // POST /conversations/{id}/stop
  action stop = all {
    or { conv == Running, conv == Waiting },
    commit(Idle, Set(), 0, nextId, emit(cancels(pending), List(EvIdle))),
  }

  // DELETE /conversations/{id}。待っている要求を cancelled で打ち切った後、running か waiting だった場合だけ
  // conversation.idle を流す。idle だった場合は何も流さない (状態が変わったときだけ流す。stop と同じ)。
  // 削除そのもののイベントは無いので、client の st は idle になる (または idle のまま)。
  // 削除の順序 (打ち切り → idle) は RESOURCE_FIRST に依らず固定で、RESOURCE_FIRST の対照は削除の順序を試さない。
  action delete = all {
    conv != Deleted,
    commit(
      Deleted, Set(), 0, nextId,
      cancels(pending).concat(if (conv == Idle) List() else List(EvIdle))
    ),
  }

  // 何も起きない。消した後と、idle での停止が当たる。idle での停止は conversation.idle を流さない。
  action stutter = all {
    or { conv == Deleted, conv == Idle },
    commit(conv, pending, queue, nextId, List()),
  }

  action step = any {
    input, issue, finish, failure, answerContinue, answerTerminate, stop, delete, stutter,
  }

  // 変数の取りうる範囲。
  val typeOk = and {
    nextId >= 0, nextId <= N,
    queue >= 0, queue <= MAXQ,
    pending.subseteq(0.to(nextId - 1)),
    closed.keys() == 0.to(N - 1),
    conv == Deleted implies pending == Set(),
  }

  // client から見た server の状態。削除は伝わらないので、Deleted は Idle と区別できない。
  pure def seenByClient(s: St): St = match s {
    | Deleted => Idle
    | _ => s
  }

  // I1: waiting と「待っている要求がある」が同値。
  val i1 = (conv == Waiting) iff (pending != Set())
  // I2: idle なら待っている要求は無い。
  val i2 = conv == Idle implies pending == Set()
  // I3: 要求はちょうど 1 回だけ消える。
  val i3 = 0.to(N - 1).forall(i =>
    if (i >= nextId or pending.contains(i)) closed.get(i) == 0 else closed.get(i) == 1
  )
  // I4: 待っている入力があれば、会話は idle に留まらない。
  val i4 = conv == Idle implies queue == 0
  // I5・I6: client がイベントを 1 つ受けるたびに成り立つ。
  val i56 = client.ok
  // I7: 出来事の区切りで、client の状態は server の状態と一致する。
  //     削除を表すイベントは無いので、client は会話が在るか無いかを知らず、Deleted を持てない。
  //     client が知れるのは「その ID で今何かが動いているか」だけで、server の Deleted は client から見て Idle と同じである。
  //     そこで比較の前に server の状態を Deleted から Idle へ写す。
  //     このため、この模型は削除された会話と idle の会話を区別せず、削除や作り直しの後に client が持つ古い状態 (古い会話の履歴等) を検査しない。
  val i7 = client.st == seenByClient(conv) and client.pending == pending

  val inv = and { typeOk, i1, i2, i3, i4, i56, i7 }
}

// 案のとおりの決め。
module proposed {
  import conversation(N = 3, MAXQ = 2, CANCEL_SIBLINGS = true, RESOURCE_FIRST = true, RUNNING_PER_ANSWER = false).*
}

// 対照 1: 実行を終える答えで、残りの要求を待たせ続ける。
module keepSiblings {
  import conversation(N = 3, MAXQ = 2, CANCEL_SIBLINGS = false, RESOURCE_FIRST = true, RUNNING_PER_ANSWER = false).*
}

// 対照 2: 会話のイベントを資源のイベントより先に流す。
module convFirst {
  import conversation(N = 3, MAXQ = 2, CANCEL_SIBLINGS = true, RESOURCE_FIRST = false, RUNNING_PER_ANSWER = false).*
}

// 対照 3: 残りがあっても、続く答えのたびに conversation.running を流す。
module runningPerAnswer {
  import conversation(N = 3, MAXQ = 2, CANCEL_SIBLINGS = true, RESOURCE_FIRST = true, RUNNING_PER_ANSWER = true).*
}
