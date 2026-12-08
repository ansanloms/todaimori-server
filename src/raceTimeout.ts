// timer は start を呼ぶより先に張る。start が同期に走る分も上限に数えるためである。
// isExpired は、上限を超えた後に失敗した処理を呼び出し側が出力するために渡す。race は上限を超えた後の失敗を拾わない。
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
