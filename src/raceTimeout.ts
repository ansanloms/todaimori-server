// start が返す promise を上限 ms と競わせる。上限が先に来たら "timeout" を返す。
// timer は先に張り、その後に start を呼ぶ。競いが終わったら (reject を含めて) 必ず timer を外す。
// start には、上限が既に来たかを返す関数を渡す。上限を超えた後の失敗は race に拾われないので、呼び出し側が出力するために使う。
// unref を指定すると、timer だけではプロセスを生かし続けない。
export async function raceTimeout<T>(
  ms: number,
  start: (isExpired: () => boolean) => Promise<T>,
  options: { unref?: boolean } = {},
): Promise<T | "timeout"> {
  let expired = false;
  let timer!: ReturnType<typeof setTimeout>;
  const timedOut = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => {
      expired = true;
      resolve("timeout");
    }, ms);
  });
  if (options.unref) {
    timer.unref();
  }
  try {
    return await Promise.race([start(() => expired), timedOut]);
  } finally {
    clearTimeout(timer);
  }
}
